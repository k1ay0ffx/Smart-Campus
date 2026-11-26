import { describe, expect, it } from 'vitest';
import { rooms } from './data';
import { checkAvailability } from './logic';
import { REFERENCE_TIME, validateInput } from './validation';

const NOW = REFERENCE_TIME;
const cleanRoom = rooms.find((room) => room.name === 'C-001')!;
const roomA101 = rooms.find((room) => room.name === 'A-101')!;
const blockedRoom = rooms.find((room) => room.name === 'A-205')!;

describe('validateInput', () => {
  it('requires a future start and a duration from 1 through 120 minutes', () => {
    expect(validateInput(600, 60, NOW).reasonCode).toBe('PAST_START');
    expect(validateInput(610, 0, NOW).reasonCode).toBe('INVALID_DURATION');
    expect(validateInput(610, 121, NOW).reasonCode).toBe('INVALID_DURATION');
    expect(validateInput(610, 120, NOW).valid).toBe(true);
  });

  it('rejects an interval that leaves the same day', () => {
    const result = validateInput(1380, 120, NOW);
    expect(result).toMatchObject({ valid: false, reasonCode: 'INVALID_DURATION' });
  });
});

describe('checkAvailability', () => {
  it('returns an available result for a free interval', () => {
    expect(checkAvailability({ startTime: 610, durationMinutes: 60 }, cleanRoom.bookings, false, NOW)).toMatchObject({
      available: true,
      reasonCode: 'OK',
    });
  });

  it('checks blocked rooms before overlaps', () => {
    expect(checkAvailability({ startTime: 610, durationMinutes: 60 }, blockedRoom.bookings, true, NOW)).toMatchObject({
      available: false,
      reasonCode: 'ROOM_BLOCKED',
    });
  });

  it('rejects overlaps but allows adjacent intervals', () => {
    expect(checkAvailability({ startTime: 800, durationMinutes: 40 }, roomA101.bookings, false, NOW).reasonCode).toBe('OVERLAP');
    expect(checkAvailability({ startTime: 720, durationMinutes: 60 }, roomA101.bookings, false, NOW).reasonCode).toBe('OK');
  });

  it('does not mutate the bookings array', () => {
    const before = JSON.stringify(roomA101.bookings);
    checkAvailability({ startTime: 800, durationMinutes: 40 }, roomA101.bookings, false, NOW);
    expect(JSON.stringify(roomA101.bookings)).toBe(before);
  });

  it('uses the supplied now value', () => {
    expect(checkAvailability({ startTime: 700, durationMinutes: 30 }, [], false, 699).available).toBe(true);
    expect(checkAvailability({ startTime: 700, durationMinutes: 30 }, [], false, 700).reasonCode).toBe('PAST_START');
  });
});
