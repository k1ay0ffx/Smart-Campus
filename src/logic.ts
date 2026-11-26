import type { Booking } from './data';
import { validateInput, type ValidationResult } from './validation';
import type { SpecReasonCode } from './validation';

export interface AvailabilityInput {
  startTime: number;
  durationMinutes: number;
}

export interface AvailabilityResult {
  available: boolean;
  reasonCode: SpecReasonCode;
  message: string;
}

export function checkAvailability(
  input: AvailabilityInput,
  bookings: readonly Booking[],
  roomBlocked: boolean,
  now: number,
): AvailabilityResult {
  const readOnlyBookings = Object.freeze(
    bookings.map((booking) => Object.freeze({ ...booking })),
  );
  const validation: ValidationResult = validateInput(input.startTime, input.durationMinutes, now);
  if (!validation.valid) {
    return {
      available: false,
      reasonCode: validation.reasonCode,
      message: validation.message,
    };
  }

  if (roomBlocked) {
    return {
      available: false,
      reasonCode: 'ROOM_BLOCKED',
      message: 'This room is currently blocked and unavailable.',
    };
  }

  const startOfDay = Math.floor(input.startTime / 1440) * 1440;
  const newStart = input.startTime - startOfDay;
  const newEnd = newStart + input.durationMinutes;
  const overlaps = readOnlyBookings.some(
    (booking) => newStart < booking.end && newEnd > booking.start,
  );

  if (overlaps) {
    return {
      available: false,
      reasonCode: 'OVERLAP',
      message: 'The requested interval overlaps an existing booking.',
    };
  }

  return {
    available: true,
    reasonCode: 'OK',
    message: 'The room is available for the requested interval.',
  };
}
