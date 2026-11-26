import { describe, expect, it } from 'vitest';
import { rooms } from './data';
import { checkAvailability } from './logic';
import { dateTimeToMinutes, REFERENCE_TIME, validateInput } from './validation';

const NOW = REFERENCE_TIME;
const roomA101 = rooms.find((room) => room.name === 'A-101')!;
const blockedRoom = rooms.find((room) => room.name === 'A-205')!;
const cleanRoom = rooms.find((room) => room.name === 'C-001')!;

function check(
  room: typeof cleanRoom,
  startTime: number,
  durationMinutes: number,
) {
  return checkAvailability(
    { startTime, durationMinutes },
    room.bookings,
    room.blocked,
    NOW,
  );
}

describe('SPEC.md T1-T8 pure logic cases', () => {
  it('T1: valid free interval is Available', () => {
    const result = check(cleanRoom, 610, 60);
    expect(result).toMatchObject({ available: true, reasonCode: 'OK' });
  });

  it('T2: overlapping existing booking is Unavailable', () => {
    const result = check(roomA101, 800, 40);
    expect(result).toMatchObject({ available: false, reasonCode: 'OVERLAP' });
  });

  it('T3: blocked room is Unavailable', () => {
    const result = check(blockedRoom, 610, 60);
    expect(result).toMatchObject({ available: false, reasonCode: 'ROOM_BLOCKED' });
  });

  it('T4: zero duration is a validation error', () => {
    const validation = validateInput(610, 0, NOW);
    expect(validation).toMatchObject({ valid: false, reasonCode: 'INVALID_DURATION' });
    const result = check(cleanRoom, 610, 0);
    expect(result).toMatchObject({ available: false, reasonCode: 'INVALID_DURATION' });
  });

  it('T5: 121-minute duration is a validation error', () => {
    const validation = validateInput(610, 121, NOW);
    expect(validation).toMatchObject({ valid: false, reasonCode: 'INVALID_DURATION' });
    const result = check(cleanRoom, 610, 121);
    expect(result).toMatchObject({ available: false, reasonCode: 'INVALID_DURATION' });
  });

  it('T6: past start time is a validation error', () => {
    const validation = validateInput(580, 60, NOW);
    expect(validation).toMatchObject({ valid: false, reasonCode: 'PAST_START' });
    const result = check(cleanRoom, 580, 60);
    expect(result).toMatchObject({ available: false, reasonCode: 'PAST_START' });
  });

  it('T6b: a past date with a later clock time is PAST_START', () => {
    const startTime = dateTimeToMinutes('2026-11-25T11:00');
    const result = checkAvailability({ startTime, durationMinutes: 60 }, cleanRoom.bookings, false, REFERENCE_TIME);
    expect(result).toMatchObject({ available: false, reasonCode: 'PAST_START' });
  });

  it('T6c: a future date with an early clock time is not PAST_START', () => {
    const startTime = dateTimeToMinutes('2026-11-27T09:00');
    const result = checkAvailability({ startTime, durationMinutes: 60 }, cleanRoom.bookings, false, REFERENCE_TIME);
    expect(result.reasonCode).not.toBe('PAST_START');
    expect(result.available).toBe(true);
  });

  it('T7: adjacent interval is Available', () => {
    const result = check(roomA101, 720, 60);
    expect(result).toMatchObject({ available: true, reasonCode: 'OK' });
  });

  it('T8: checks do not change booking data', () => {
    const before = structuredClone(rooms);

    check(roomA101, 800, 40);
    check(blockedRoom, 610, 60);
    check(cleanRoom, 610, 60);
    check(roomA101, 720, 60);

    expect(rooms).toEqual(before);
  });
});
