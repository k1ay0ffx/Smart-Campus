export const REFERENCE_DATE = '2026-11-26';
export const REFERENCE_TIME = 600; // 10:00 AM, in minutes after midnight
export const REFERENCE_MOMENT = `${REFERENCE_DATE}T10:00`;
export const MAX_DURATION_MINUTES = 120;

export type SpecReasonCode = 'OK' | 'PAST_START' | 'INVALID_DURATION' | 'ROOM_BLOCKED' | 'OVERLAP';

export interface ValidationResult {
  valid: boolean;
  reasonCode: SpecReasonCode;
  message: string;
}

/** Converts a datetime-local value to minutes relative to REFERENCE_DATE. */
export function dateTimeToMinutes(value: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return NaN;

  const [, year, month, day, hours, minutes] = match;
  const dateValue = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const parsedDate = new Date(dateValue);
  if (
    parsedDate.getUTCFullYear() !== Number(year)
    || parsedDate.getUTCMonth() !== Number(month) - 1
    || parsedDate.getUTCDate() !== Number(day)
  ) return NaN;

  const referenceDateValue = Date.parse(`${REFERENCE_DATE}T00:00:00Z`);
  const daysFromReference = Math.round((dateValue - referenceDateValue) / 86_400_000);
  const clockMinutes = Number(hours) * 60 + Number(minutes);
  if (Number(hours) > 23 || Number(minutes) > 59) return NaN;
  return daysFromReference * 1440 + clockMinutes;
}

export function validateInput(
  startTime: number,
  durationMinutes: number,
  now: number,
): ValidationResult {
  if (!Number.isFinite(startTime) || startTime <= now) {
    return {
      valid: false,
      reasonCode: 'PAST_START',
      message: 'Please enter a valid start time after the current time.',
    };
  }

  if (
    !Number.isFinite(durationMinutes)
    || durationMinutes <= 0
    || durationMinutes > MAX_DURATION_MINUTES
  ) {
    return {
      valid: false,
      reasonCode: 'INVALID_DURATION',
      message:
        durationMinutes > MAX_DURATION_MINUTES
          ? `Duration must be between 1 and ${MAX_DURATION_MINUTES} minutes. You entered ${durationMinutes} minutes.`
          : `Duration must be greater than 0 and no more than ${MAX_DURATION_MINUTES} minutes.`,
    };
  }

  const startOfDay = Math.floor(startTime / 1440) * 1440;
  if (startTime + durationMinutes > startOfDay + 1440) {
    return {
      valid: false,
      reasonCode: 'INVALID_DURATION',
      message: 'The requested interval must remain within the same day.',
    };
  }

  return { valid: true, reasonCode: 'OK', message: 'Input is valid.' };
}