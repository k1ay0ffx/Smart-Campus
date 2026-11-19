import type { Room } from './data';
import type { CheckResult, ReasonCode } from './availability';

/**
 * Optional "Explain availability" feature.
 *
 * The deterministic `checkAvailability` is the only source of truth for
 * availability. Everything here only produces a short human-readable text
 * for a decision that has ALREADY been made; no function in this module
 * can change `isAvailable` or `reasonCode`.
 *
 * A real LLM adapter must live on a server (the API key must never reach the
 * client bundle). Client code would plug in an adapter that calls that
 * server endpoint; it must satisfy `ExplainAdapter` and is still subject to
 * the same output validation, timeout and fallback below.
 */

export interface ExplainInput {
  roomLabel: string;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
  isAvailable: boolean;
  reasonCode: ReasonCode;
}

export interface ExplainOutput {
  explanation: string;
}

/** `signal` is aborted on timeout/error; a real adapter should pass it to `fetch` to cancel the request. */
export type ExplainAdapter = (input: ExplainInput, signal?: AbortSignal) => Promise<unknown>;

export interface ExplainResult {
  explanation: string;
  source: 'adapter' | 'fallback';
}

export const MAX_LABEL_LENGTH = 40;
export const MAX_TIME_LENGTH = 5;
export const MAX_EXPLANATION_LENGTH = 250;
export const MAX_SENTENCES = 2;
export const DEFAULT_TIMEOUT_MS = 3000;

const REASON_CODES: readonly ReasonCode[] = [
  'AVAILABLE',
  'INVALID_INPUT',
  'OUT_OF_DAY',
  'START_NOT_BEFORE_END',
  'PAST_TIME',
  'TOO_LONG',
  'BLOCKED',
  'OVERLAP',
];

const LABEL_RE = /^[A-Za-z0-9][A-Za-z0-9 -]*$/;
const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;

function isReasonCode(value: unknown): value is ReasonCode {
  return typeof value === 'string' && (REASON_CODES as readonly string[]).includes(value);
}

/** Returns an error message, or null when the input is acceptable. */
export function validateExplainInput(input: unknown): string | null {
  if (typeof input !== 'object' || input === null) return 'Input must be an object.';
  const { roomLabel, start, end, isAvailable, reasonCode } = input as Record<string, unknown>;

  if (typeof roomLabel !== 'string' || roomLabel.trim() === '') return 'roomLabel is required.';
  if (roomLabel.length > MAX_LABEL_LENGTH) return 'roomLabel is too long.';
  if (!LABEL_RE.test(roomLabel)) return 'roomLabel is malformed.';

  for (const [name, value] of [['start', start], ['end', end]] as const) {
    if (typeof value !== 'string' || value.trim() === '') return `${name} is required.`;
    if (value.length > MAX_TIME_LENGTH) return `${name} is too long.`;
    if (!TIME_RE.test(value)) return `${name} is malformed.`;
  }

  if (typeof isAvailable !== 'boolean') return 'isAvailable must be a boolean.';
  if (!isReasonCode(reasonCode)) return 'reasonCode is unknown.';
  if (isAvailable !== (reasonCode === 'AVAILABLE')) return 'isAvailable does not match reasonCode.';
  return null;
}

function countSentences(text: string): number {
  return text.split(/[.!?]+(?:\s+|$)/).filter((s) => s.trim() !== '').length;
}

// Heuristic (not NLP): catches text that plainly contradicts the deterministic decision.
const CONTRADICTS_AVAILABLE = /\b(blocked|overlaps?|unavailable|not available|cannot be booked)\b/i;
const CONTRADICTS_UNAVAILABLE = /\b(is (free|available|open)|can be booked)\b/i;

const MAX_BOOKING_MINUTES = 120;

function numbersIn(text: string): number[] {
  return (text.match(/\d+/g) ?? []).map(Number);
}

/**
 * Returns the trimmed explanation, or null when the adapter output is unacceptable.
 * When `facts` is given, any number in the text that is not in the label, start, end
 * or the booking limit is treated as invented and rejected.
 */
export function validateExplainOutput(
  output: unknown,
  reasonCode: ReasonCode,
  facts?: ExplainInput,
): string | null {
  if (typeof output !== 'object' || output === null) return null;
  const text = (output as Record<string, unknown>).explanation;
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (trimmed === '') return null;
  if (trimmed.length > MAX_EXPLANATION_LENGTH) return null;
  if (countSentences(trimmed) > MAX_SENTENCES) return null;
  const contradiction = reasonCode === 'AVAILABLE' ? CONTRADICTS_AVAILABLE : CONTRADICTS_UNAVAILABLE;
  if (contradiction.test(trimmed)) return null;
  if (facts) {
    const allowed = new Set([
      ...numbersIn(facts.roomLabel),
      ...numbersIn(facts.start),
      ...numbersIn(facts.end),
      MAX_BOOKING_MINUTES,
    ]);
    if (numbersIn(trimmed).some((n) => !allowed.has(n))) return null;
  }
  return trimmed;
}

const FALLBACK_TEXT: Record<ReasonCode, string> = {
  AVAILABLE: 'The room has no conflicting booking for the requested time.',
  INVALID_INPUT: 'The start or end time could not be read. Please enter both times again.',
  OUT_OF_DAY: 'The requested times must both fall within the same day.',
  START_NOT_BEFORE_END: 'The start time must be earlier than the end time.',
  PAST_TIME: 'The requested start time is not after the current time.',
  TOO_LONG: 'Bookings can be at most 120 minutes long.',
  BLOCKED: 'This room is currently blocked, so it cannot be booked.',
  OVERLAP: 'The requested time overlaps an existing booking for this room.',
};

const GENERIC_FALLBACK = 'No explanation is available for this result.';

/** Deterministic explanation; depends only on the reason code. */
export function fallbackExplanation(reasonCode: unknown): string {
  return isReasonCode(reasonCode) ? FALLBACK_TEXT[reasonCode] : GENERIC_FALLBACK;
}

/** Offline mock adapter: builds the text from `reasonCode` (no network, no key). */
export const mockAdapter: ExplainAdapter = async ({ roomLabel, start, end, reasonCode }) => {
  const slot = `${start}\u2013${end}`;
  const byCode: Record<ReasonCode, string> = {
    AVAILABLE: `${roomLabel} is free for ${slot}. No existing booking conflicts with that slot.`,
    INVALID_INPUT: `The times entered for ${roomLabel} could not be understood. Please re-enter the start and end time.`,
    OUT_OF_DAY: `The slot ${slot} for ${roomLabel} runs outside a single day. Choose times within the same day.`,
    START_NOT_BEFORE_END: `For ${roomLabel}, the start time must come before the end time. ${slot} does not.`,
    PAST_TIME: `${slot} for ${roomLabel} starts at or before the current time. Choose a later start.`,
    TOO_LONG: `${slot} for ${roomLabel} is longer than the 120-minute limit. Choose a shorter slot.`,
    BLOCKED: `${roomLabel} is currently blocked, so ${slot} cannot be booked there.`,
    OVERLAP: `${slot} for ${roomLabel} overlaps an existing booking. Back-to-back bookings are fine.`,
  };
  return { explanation: byCode[reasonCode] } satisfies ExplainOutput;
};

export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Explanation timed out.')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Never throws and never touches availability. Falls back to the
 * deterministic text on invalid input, adapter error, timeout or invalid output.
 */
export async function explainAvailability(
  input: unknown,
  options: { adapter?: ExplainAdapter; timeoutMs?: number } = {},
): Promise<ExplainResult> {
  const { adapter = mockAdapter, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const reasonCode = (input as { reasonCode?: unknown } | null)?.reasonCode;
  const fallback: ExplainResult = { explanation: fallbackExplanation(reasonCode), source: 'fallback' };

  if (validateExplainInput(input) !== null) return fallback;

  const controller = new AbortController();
  try {
    const output = await withTimeout(
      Promise.resolve().then(() => adapter({ ...(input as ExplainInput) }, controller.signal)),
      timeoutMs,
    );
    const explanation = validateExplainOutput(output, (input as ExplainInput).reasonCode, input as ExplainInput);
    return explanation === null ? fallback : { explanation, source: 'adapter' };
  } catch {
    // Timeout and adapter errors both land here: cancel any request still in flight.
    controller.abort();
    return fallback;
  }
}

/** Builds adapter input from an already-computed deterministic result. */
export function buildExplainInput(
  room: Room,
  start: string,
  end: string,
  result: CheckResult,
): ExplainInput {
  return {
    roomLabel: room.name,
    start,
    end,
    isAvailable: result.available,
    reasonCode: result.code,
  };
}
