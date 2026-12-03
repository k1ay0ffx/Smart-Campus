import { describe, it, expect } from 'vitest';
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