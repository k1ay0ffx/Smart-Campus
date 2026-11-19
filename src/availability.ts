import type { Room } from './data';

export type ReasonCode =
  | 'AVAILABLE'
  | 'INVALID_INPUT'
  | 'OUT_OF_DAY'
  | 'START_NOT_BEFORE_END'
  | 'PAST_TIME'
  | 'TOO_LONG'
  | 'BLOCKED'
  | 'OVERLAP';

export interface CheckResult {
  available: boolean;
  reason: string;
  code: ReasonCode;
}

export function minutesToLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const period = h < 12 ? 'AM' : 'PM';
  const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${displayH}:${m.toString().padStart(2, '0')} ${period}`;
}

export function timeToMinutes(timeStr: string): number {
  if (!timeStr) return NaN;
  const [h, m] = timeStr.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return NaN;
  return h * 60 + m;
}

export function checkAvailability(
  room: Room,
  start: number,
  end: number,
  currentTime: number,
): CheckResult {
  if (isNaN(start) || isNaN(end)) {
    return { available: false, code: 'INVALID_INPUT', reason: 'Please enter a valid start and end time.' };
  }

  if (start < 0 || end > 1440) {
    return { available: false, code: 'OUT_OF_DAY', reason: 'Times must be within the same day (00:00–11:59 PM).' };
  }

  if (start >= end) {
    return { available: false, code: 'START_NOT_BEFORE_END', reason: 'Start time must be before end time.' };
  }

  if (start <= currentTime) {
    return { available: false, code: 'PAST_TIME', reason: `Start time must be after the current time (${minutesToLabel(currentTime)}).` };
  }

  if (end - start > 120) {
    return { available: false, code: 'TOO_LONG', reason: 'Bookings cannot be longer than 120 minutes.' };
  }

  if (room.blocked) {
    return { available: false, code: 'BLOCKED', reason: 'This room is currently blocked and unavailable for booking.' };
  }

  for (const b of room.bookings) {
    const overlaps = start < b.end && b.start < end;
    if (overlaps) {
      return {
        available: false,
        code: 'OVERLAP',
        reason: `Overlaps an existing booking (${minutesToLabel(b.start)}–${minutesToLabel(b.end)}). Touching endpoints are allowed.`,
      };
    }
  }

  return { available: true, code: 'AVAILABLE', reason: `Available from ${minutesToLabel(start)} to ${minutesToLabel(end)} (${end - start} min).` };
}
