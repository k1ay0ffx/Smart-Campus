import { describe, it, expect } from 'vitest';
import { rooms } from './data';
import type { Room } from './data';
import { checkAvailability } from './availability';

// Fixed "current time" used by the app (10:00 AM = 600 minutes).
const CURRENT_TIME = 600;

// Room A-205 is the blocked room in the fixtures.
const blockedRoom = rooms.find((r) => r.id === '3')!;

// Room A-101 has bookings: b1 [540,600], b2 [780,870].
const roomA101 = rooms.find((r) => r.id === '1')!;

// Room C-001 has no bookings and is not blocked — clean room.
const cleanRoom = rooms.find((r) => r.id === '7')!;

describe('checkAvailability — regression tests (AC1–AC6)', () => {
  it('rejects a start time before the current time (past request)', () => {
    // Rule: reject requests in the past (start <= currentTime).
    const res = checkAvailability(roomA101, 580, 620, CURRENT_TIME);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/after the current time/i);
  });

  it('rejects a reversed interval (start > end)', () => {
    // Rule: reject start >= end.
    const res = checkAvailability(cleanRoom, 700, 650, CURRENT_TIME);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/start time must be before end time/i);
  });

  it('rejects an equal interval (start == end)', () => {
    // Rule: reject start >= end.
    const res = checkAvailability(cleanRoom, 650, 650, CURRENT_TIME);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/start time must be before end time/i);
  });

  it('rejects a 121-minute duration', () => {
    // Rule: reject duration > 120 minutes.
    const res = checkAvailability(cleanRoom, 610, 731, CURRENT_TIME);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/120 minutes/i);
  });

  it('accepts a 120-minute duration', () => {
    // Rule: duration <= 120 minutes is allowed.
    const res = checkAvailability(cleanRoom, 610, 730, CURRENT_TIME);
    expect(res.available).toBe(true);
  });

  it('rejects a blocked room (A-205)', () => {
    // Rule: reject blocked rooms.
    const res = checkAvailability(blockedRoom, 610, 670, CURRENT_TIME);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/blocked/i);
  });

  it('rejects an overlap with an existing booking', () => {
    // Rule: reject overlaps with existing bookings.
    // Room A-101 has booking b2 [780,870]; 800–840 sits inside it.
    const res = checkAvailability(roomA101, 800, 840, CURRENT_TIME);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/overlaps an existing booking/i);
  });

  it('allows a request ending exactly when a booking starts (touching endpoint)', () => {
    // Rule: touching only at endpoints is allowed.
    // Booking b2 starts at 780; a request ending at 780 should be allowed.
    const res = checkAvailability(roomA101, 720, 780, CURRENT_TIME);
    expect(res.available).toBe(true);
  });

  it('allows a request starting exactly when a booking ends (touching endpoint)', () => {
    // Rule: touching only at endpoints is allowed.
    // Booking b2 ends at 870; a request starting at 870 should be allowed.
    const res = checkAvailability(roomA101, 870, 930, CURRENT_TIME);
    expect(res.available).toBe(true);
  });

  it('rejects invalid/NaN input', () => {
    // Rule: reject invalid/NaN input.
    const res = checkAvailability(cleanRoom, NaN, NaN, CURRENT_TIME);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/valid start and end time/i);
  });

  it('does not mutate room fixtures after calls', () => {
    // Guard: booking fixtures must remain unchanged after checkAvailability runs.
    const snapshot = JSON.parse(JSON.stringify(rooms)) as Room[];
    checkAvailability(roomA101, 800, 840, CURRENT_TIME);
    checkAvailability(blockedRoom, 610, 670, CURRENT_TIME);
    checkAvailability(cleanRoom, NaN, NaN, CURRENT_TIME);
    expect(JSON.parse(JSON.stringify(rooms))).toEqual(snapshot);
  });

  it('rejects start == currentTime on cleanRoom (boundary: treated as past)', () => {
    // Rule: reject requests in the past. Current behavior uses start <= currentTime,
    // so start == currentTime (600) is rejected, not allowed.
    const res = checkAvailability(cleanRoom, 600, 660, CURRENT_TIME);
    expect(res.available).toBe(false);
    expect(res.reason).toMatch(/after the current time/i);
  });
});
