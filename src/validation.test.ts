import { describe, it, expect } from 'vitest';
import { rooms } from './data';
import { checkAvailability } from './logic';
import { validateInput, REFERENCE_TIME } from './validation';

const NOW = REFERENCE_TIME;
const START = REFERENCE_TIME + 30;

describe('duration validation boundaries (regression for #3, #4)', () => {
  it('rejects 0 minutes with the original message', () => {
    const result = validateInput(START, 0, NOW);
    expect(result.valid).toBe(false);
    expect(result.reasonCode).toBe('INVALID_DURATION');
    expect(result.message).toBe('Duration must be greater than 0 and no more than 120 minutes.');
  });

  it('accepts 1 minute (lower boundary)', () => {
    const result = validateInput(START, 1, NOW);
    expect(result.valid).toBe(true);
    expect(result.reasonCode).toBe('OK');
  });

  it('accepts 120 minutes (upper boundary)', () => {
    const result = validateInput(START, 120, NOW);
    expect(result.valid).toBe(true);
    expect(result.reasonCode).toBe('OK');
  });

  it('rejects 121 minutes with a clear message', () => {
    const result = validateInput(START, 121, NOW);
    expect(result.valid).toBe(false);
    expect(result.reasonCode).toBe('INVALID_DURATION');
    expect(result.message).toBe('Duration must be between 1 and 120 minutes. You entered 121 minutes.');
  });

  it('never shows NaN for an empty duration', () => {
    const result = validateInput(START, NaN, NOW);
    expect(result.reasonCode).toBe('INVALID_DURATION');
    expect(result.message).not.toContain('NaN');
  });
});

describe('checkAvailability with 121 minutes (AC2, AC5, AC6)', () => {
  it('is not available, shows the new message and leaves bookings unchanged', () => {
    const room = rooms.find((r) => r.name === 'A-101')!;
    const before = JSON.parse(JSON.stringify(room.bookings));

    const result = checkAvailability(
      { startTime: START, durationMinutes: 121 },
      room.bookings,
      false,
      NOW,
    );

    expect(result.available).toBe(false);
    expect(result.reasonCode).toBe('INVALID_DURATION');
    expect(result.message).toContain('between 1 and 120');
    expect(result.message).toContain('121');
    expect(room.bookings).toEqual(before);
  });
});
