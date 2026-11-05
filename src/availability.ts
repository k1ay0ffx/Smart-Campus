import type { Room } from './data';

export interface CheckResult {
  available: boolean;
  reason: string;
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
    return { available: false, reason: 'Please enter a valid start and end time.' };
  }

  if (start < 0 || end > 1440) {
    return { available: false, reason: 'Times must be within the same day (00:00–11:59 PM).' };
  }

  if (start >= end) {
    return { available: false, reason: 'Start time must be before end time.' };
  }

  if (start <= currentTime) {
    return { available: false, reason: `Start time must be after the current time (${minutesToLabel(currentTime)}).` };
  }

  if (end - start > 120) {
    return { available: false, reason: 'Bookings cannot be longer than 120 minutes.' };
  }

  if (room.blocked) {
    return { available: false, reason: 'This room is currently blocked and unavailable for booking.' };
  }

  for (const b of room.bookings) {
    const overlaps = start < b.end && b.start < end;
    if (overlaps) {
      return {
        available: false,
        reason: `Overlaps an existing booking (${minutesToLabel(b.start)}–${minutesToLabel(b.end)}). Touching endpoints are allowed.`,
      };
    }
  }

  return { available: true, reason: `Available from ${minutesToLabel(start)} to ${minutesToLabel(end)} (${end - start} min).` };
}
