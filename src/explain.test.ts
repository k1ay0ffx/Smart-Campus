import { describe, it, expect } from 'vitest';
import { rooms } from './data';
import type { Room } from './data';
import { checkAvailability } from './availability';
import type { ExplainInput } from './explain';
import {
  buildExplainInput,
  explainAvailability,
  fallbackExplanation,
  mockAdapter,
  validateExplainInput,
  validateExplainOutput,
  MAX_EXPLANATION_LENGTH,
} from './explain';

const CURRENT_TIME = 600;
const roomA101 = rooms.find((r) => r.id === '1')!; // bookings [540,600], [780,870]
const blockedRoom = rooms.find((r) => r.id === '3')!;
const cleanRoom = rooms.find((r) => r.id === '7')!;

const validInput: ExplainInput = {
  roomLabel: 'C-001',
  start: '10:30',
  end: '11:30',
  isAvailable: true,
  reasonCode: 'AVAILABLE',
};

function explainFor(room: Room, start: number, end: number, startStr: string, endStr: string) {
  const result = checkAvailability(room, start, end, CURRENT_TIME);
  return { result, input: buildExplainInput(room, startStr, endStr, result) };
}

describe('explain — reason codes come from the deterministic checker', () => {
  it('available', async () => {
    const { result, input } = explainFor(cleanRoom, 630, 690, '10:30', '11:30');
    expect(result.available).toBe(true);
    expect(input).toMatchObject({ isAvailable: true, reasonCode: 'AVAILABLE' });
    const out = await explainAvailability(input);
    expect(out.source).toBe('adapter');
    expect(out.explanation).toContain('C-001');
    expect(out.explanation).toMatch(/free/i);
  });

  it('overlap', async () => {
    const { result, input } = explainFor(roomA101, 800, 840, '13:20', '14:00');
    expect(result.available).toBe(false);
    expect(input).toMatchObject({ isAvailable: false, reasonCode: 'OVERLAP' });
    const out = await explainAvailability(input);
    expect(out.explanation).toMatch(/overlaps an existing booking/i);
  });

  it('blocked room', async () => {
    const { input } = explainFor(blockedRoom, 610, 670, '10:10', '11:10');
    expect(input).toMatchObject({ isAvailable: false, reasonCode: 'BLOCKED' });
    const out = await explainAvailability(input);
    expect(out.explanation).toMatch(/blocked/i);
  });

  it('invalid time (NaN)', async () => {
    const { input } = explainFor(cleanRoom, NaN, NaN, '10:30', '11:30');
    expect(input.reasonCode).toBe('INVALID_INPUT');
    const out = await explainAvailability(input);
    expect(out.explanation).toMatch(/could not be understood/i);
  });

  it('past time', async () => {
    const { input } = explainFor(roomA101, 580, 620, '09:40', '10:20');
    expect(input).toMatchObject({ isAvailable: false, reasonCode: 'PAST_TIME' });
    const out = await explainAvailability(input);
    expect(out.explanation).toMatch(/current time/i);
  });

  it('does not change the deterministic decision', async () => {
    const before = checkAvailability(roomA101, 800, 840, CURRENT_TIME);
    const { input } = explainFor(roomA101, 800, 840, '13:20', '14:00');
    await explainAvailability(input, { adapter: async () => ({ explanation: 'Yes, it is available.' }) });
    expect(checkAvailability(roomA101, 800, 840, CURRENT_TIME)).toEqual(before);
    expect(input.isAvailable).toBe(false);
  });
});

describe('explain — input validation', () => {
  it('accepts well-formed input', () => {
    expect(validateExplainInput(validInput)).toBeNull();
  });

  it('empty input falls back to the deterministic text without calling the adapter', async () => {
    let called = false;
    const adapter = async () => { called = true; return { explanation: 'x' }; };
    for (const bad of [null, undefined, {}, { ...validInput, roomLabel: '   ' }, { ...validInput, start: '' }]) {
      expect(validateExplainInput(bad)).not.toBeNull();
      const out = await explainAvailability(bad, { adapter });
      expect(out.source).toBe('fallback');
      expect(out.explanation.length).toBeGreaterThan(0);
    }
    expect(called).toBe(false);
  });

  it('long input is rejected and falls back by reasonCode', async () => {
    const long = { ...validInput, reasonCode: 'BLOCKED' as const, isAvailable: false, roomLabel: 'A'.repeat(500) };
    expect(validateExplainInput(long)).toMatch(/too long/);
    const out = await explainAvailability(long);
    expect(out).toEqual({ explanation: fallbackExplanation('BLOCKED'), source: 'fallback' });
  });

  it('rejects malformed times, unknown codes and inconsistent isAvailable', () => {
    expect(validateExplainInput({ ...validInput, start: '25:99' })).toMatch(/malformed/);
    expect(validateExplainInput({ ...validInput, roomLabel: '<script>' })).toMatch(/malformed/);
    expect(validateExplainInput({ ...validInput, reasonCode: 'NOPE' })).toMatch(/unknown/);
    expect(validateExplainInput({ ...validInput, isAvailable: false })).toMatch(/does not match/);
  });
});

describe('explain — output validation', () => {
  it('accepts a short explanation of up to 2 sentences', () => {
    expect(validateExplainOutput({ explanation: ' One. Two. ' })).toBe('One. Two.');
  });

  it('rejects non-string, empty, >2 sentences and over-long output', () => {
    expect(validateExplainOutput({ explanation: 42 })).toBeNull();
    expect(validateExplainOutput({ explanation: '  ' })).toBeNull();
    expect(validateExplainOutput('plain string')).toBeNull();
    expect(validateExplainOutput({ explanation: 'One. Two. Three.' })).toBeNull();
    expect(validateExplainOutput({ explanation: 'a'.repeat(MAX_EXPLANATION_LENGTH + 1) })).toBeNull();
  });

  it('invalid adapter output falls back', async () => {
    const out = await explainAvailability(validInput, { adapter: async () => ({ explanation: 'One. Two. Three.' }) });
    expect(out).toEqual({ explanation: fallbackExplanation('AVAILABLE'), source: 'fallback' });
  });

  it('every mock explanation passes output validation', async () => {
    const codes = ['AVAILABLE', 'INVALID_INPUT', 'OUT_OF_DAY', 'START_NOT_BEFORE_END', 'PAST_TIME', 'TOO_LONG', 'BLOCKED', 'OVERLAP'] as const;
    for (const reasonCode of codes) {
      const input = { ...validInput, reasonCode, isAvailable: reasonCode === 'AVAILABLE', roomLabel: 'A'.repeat(40) };
      expect(validateExplainOutput(await mockAdapter(input))).not.toBeNull();
      expect(validateExplainOutput({ explanation: fallbackExplanation(reasonCode) })).not.toBeNull();
    }
  });
});

describe('explain — adapter failure and timeout', () => {
  const overlapInput: ExplainInput = { ...validInput, isAvailable: false, reasonCode: 'OVERLAP' };

  it('falls back when the adapter rejects', async () => {
    const out = await explainAvailability(overlapInput, { adapter: async () => { throw new Error('boom'); } });
    expect(out).toEqual({ explanation: fallbackExplanation('OVERLAP'), source: 'fallback' });
  });

  it('falls back when the adapter throws synchronously', async () => {
    const adapter = (() => { throw new Error('sync boom'); }) as never;
    const out = await explainAvailability(overlapInput, { adapter });
    expect(out.source).toBe('fallback');
  });

  it('falls back when the adapter times out', async () => {
    const never = () => new Promise<never>(() => {});
    const started = Date.now();
    const out = await explainAvailability(overlapInput, { adapter: never, timeoutMs: 20 });
    expect(out).toEqual({ explanation: fallbackExplanation('OVERLAP'), source: 'fallback' });
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
