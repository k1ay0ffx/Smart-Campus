import { describe, it, expect } from 'vitest';
import { rooms } from './data';
import type { Room } from './data';
import { checkAvailability } from './availability';
import type { ReasonCode } from './availability';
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
    expect(validateExplainOutput({ explanation: ' One. Two. ' }, 'AVAILABLE')).toBe('One. Two.');
  });

  it('rejects non-string, empty, >2 sentences and over-long output', () => {
    expect(validateExplainOutput({ explanation: 42 }, 'AVAILABLE')).toBeNull();
    expect(validateExplainOutput({ explanation: '  ' }, 'AVAILABLE')).toBeNull();
    expect(validateExplainOutput('plain string', 'AVAILABLE')).toBeNull();
    expect(validateExplainOutput({ explanation: 'One. Two. Three.' }, 'AVAILABLE')).toBeNull();
    expect(validateExplainOutput({ explanation: 'a'.repeat(MAX_EXPLANATION_LENGTH + 1) }, 'AVAILABLE')).toBeNull();
  });

  it('invalid adapter output falls back', async () => {
    const out = await explainAvailability(validInput, { adapter: async () => ({ explanation: 'One. Two. Three.' }) });
    expect(out).toEqual({ explanation: fallbackExplanation('AVAILABLE'), source: 'fallback' });
  });

  it('every mock explanation passes output validation', async () => {
    const codes = ['AVAILABLE', 'INVALID_INPUT', 'OUT_OF_DAY', 'START_NOT_BEFORE_END', 'PAST_TIME', 'TOO_LONG', 'BLOCKED', 'OVERLAP'] as const;
    for (const reasonCode of codes) {
      const input = { ...validInput, reasonCode, isAvailable: reasonCode === 'AVAILABLE', roomLabel: 'A'.repeat(40) };
      expect(validateExplainOutput(await mockAdapter(input), reasonCode)).not.toBeNull();
      expect(validateExplainOutput({ explanation: fallbackExplanation(reasonCode) }, reasonCode)).not.toBeNull();
    }
  });
});

describe('explain — contradiction check', () => {
  it('rejects text that says unavailable/blocked/overlap for an AVAILABLE decision', () => {
    for (const text of [
      'The room is blocked.',
      'This slot overlaps another booking.',
      'The room is unavailable.',
      'The room is not available.',
      'The room cannot be booked.',
    ]) {
      expect(validateExplainOutput({ explanation: text }, 'AVAILABLE')).toBeNull();
    }
    expect(validateExplainOutput({ explanation: 'The room is free for that slot.' }, 'AVAILABLE')).not.toBeNull();
  });

  it('rejects text that says free/available/open/can be booked for every non-AVAILABLE code', () => {
    const codes = ['INVALID_INPUT', 'OUT_OF_DAY', 'START_NOT_BEFORE_END', 'PAST_TIME', 'TOO_LONG', 'BLOCKED', 'OVERLAP'] as const;
    for (const code of codes) {
      for (const text of ['The room is available.', 'The room is free.', 'The room is open.', 'It can be booked.']) {
        expect(validateExplainOutput({ explanation: text }, code)).toBeNull();
      }
      expect(validateExplainOutput({ explanation: 'The room is not available.' }, code)).not.toBeNull();
    }
  });

  it('a contradicting adapter output for BLOCKED falls back to the deterministic text', async () => {
    const blocked: ExplainInput = { ...validInput, isAvailable: false, reasonCode: 'BLOCKED' };
    const out = await explainAvailability(blocked, { adapter: async () => ({ explanation: 'The room is available.' }) });
    expect(out).toEqual({ explanation: fallbackExplanation('BLOCKED'), source: 'fallback' });
  });

  it('a contradicting adapter output for AVAILABLE falls back to the deterministic text', async () => {
    const out = await explainAvailability(validInput, { adapter: async () => ({ explanation: 'The room is blocked.' }) });
    expect(out).toEqual({ explanation: fallbackExplanation('AVAILABLE'), source: 'fallback' });
  });

  it('mockAdapter output is accepted (source === adapter) for every ReasonCode', async () => {
    const codes: ReasonCode[] = ['AVAILABLE', 'INVALID_INPUT', 'OUT_OF_DAY', 'START_NOT_BEFORE_END', 'PAST_TIME', 'TOO_LONG', 'BLOCKED', 'OVERLAP'];
    for (const reasonCode of codes) {
      const input: ExplainInput = { ...validInput, reasonCode, isAvailable: reasonCode === 'AVAILABLE' };
      const out = await explainAvailability(input);
      expect(out.source, reasonCode).toBe('adapter');
    }
  });
});

describe('explain — invented numbers', () => {
  const facts: ExplainInput = {
    roomLabel: 'A-101',
    start: '13:20',
    end: '14:00',
    isAvailable: false,
    reasonCode: 'OVERLAP',
  };

  it('rejects numbers the checker never supplied', () => {
    const text = 'Dr. Smith holds it from 3:00 PM to 5:00 PM.';
    expect(validateExplainOutput({ explanation: text }, 'OVERLAP', facts)).toBeNull();
  });

  it('accepts text that uses only the supplied label, times and 120', () => {
    const text = 'A-101 from 13:20 to 14:00 overlaps a booking; the limit is 120 minutes.';
    expect(validateExplainOutput({ explanation: text }, 'OVERLAP', facts)).toBe(text);
  });

  it('compares numbers numerically, so leading zeros are equal', () => {
    const f: ExplainInput = { ...facts, start: '09:30', end: '10:00' };
    expect(validateExplainOutput({ explanation: 'Starts at 9:30.' }, 'OVERLAP', f)).not.toBeNull();
    expect(validateExplainOutput({ explanation: 'Starts at 09:30.' }, 'OVERLAP', { ...f, start: '9:30' })).not.toBeNull();
  });

  it('skips the number check when facts are omitted', () => {
    expect(validateExplainOutput({ explanation: 'At 3:00 PM it is held.' }, 'OVERLAP')).not.toBeNull();
  });

  it('explainAvailability falls back when the adapter invents numbers', async () => {
    const out = await explainAvailability(facts, {
      adapter: async () => ({ explanation: 'Dr. Smith holds it from 3:00 PM to 5:00 PM.' }),
    });
    expect(out).toEqual({ explanation: fallbackExplanation('OVERLAP'), source: 'fallback' });
  });

  it('mockAdapter output passes for all 8 reason codes with A-101, 13:20, 14:00', async () => {
    const codes: ReasonCode[] = ['AVAILABLE', 'INVALID_INPUT', 'OUT_OF_DAY', 'START_NOT_BEFORE_END', 'PAST_TIME', 'TOO_LONG', 'BLOCKED', 'OVERLAP'];
    for (const reasonCode of codes) {
      const input: ExplainInput = { ...facts, reasonCode, isAvailable: reasonCode === 'AVAILABLE' };
      const out = await explainAvailability(input);
      expect(out.source, reasonCode).toBe('adapter');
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

  it('aborts the adapter signal on timeout and returns the fallback', async () => {
    let seen: AbortSignal | undefined;
    const adapter = (_input: ExplainInput, signal?: AbortSignal) => {
      seen = signal;
      return new Promise<never>(() => {});
    };
    const out = await explainAvailability(overlapInput, { adapter, timeoutMs: 20 });
    expect(seen).toBeDefined();
    expect(seen!.aborted).toBe(true);
    expect(out).toEqual({ explanation: fallbackExplanation('OVERLAP'), source: 'fallback' });
  });

  it('does not abort the signal on a fast success', async () => {
    let seen: AbortSignal | undefined;
    const adapter = async (input: ExplainInput, signal?: AbortSignal) => {
      seen = signal;
      return mockAdapter(input);
    };
    const out = await explainAvailability(overlapInput, { adapter, timeoutMs: 1000 });
    expect(seen).toBeDefined();
    expect(seen!.aborted).toBe(false);
    expect(out.source).toBe('adapter');
  });
});
