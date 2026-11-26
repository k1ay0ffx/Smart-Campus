import { useState, useEffect } from 'react';
import type { Room } from './data';
import type { CheckResult, ReasonCode } from './availability';
import { timeToMinutes, minutesToLabel } from './availability';
import { checkAvailability } from './logic';
import { REFERENCE_DATE, REFERENCE_MOMENT, dateTimeToMinutes, validateInput, type SpecReasonCode } from './validation';
import { ExplainAvailability } from './ExplainAvailability';

interface AvailabilityCheckerProps {
  room: Room;
  currentTime: number;
}

function minutesToInput(minutes: number): string {
  const minutesInDay = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(minutesInDay / 60).toString().padStart(2, '0');
  const remainder = Math.round(minutesInDay % 60).toString().padStart(2, '0');
  return `${hours}:${remainder}`;
}

export function AvailabilityChecker({ room, currentTime }: AvailabilityCheckerProps) {
  const [startTime, setStartTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [checkedStartTime, setCheckedStartTime] = useState('');
  const [checkedEndTime, setCheckedEndTime] = useState('');
  const [result, setResult] = useState<CheckResult | null>(null);
  const [resultReasonCode, setResultReasonCode] = useState<SpecReasonCode | null>(null);

  useEffect(() => {
    setResult(null);
    setResultReasonCode(null);
    setCheckedStartTime('');
    setCheckedEndTime('');
  }, [room.id]);

  const handleCheck = () => {
    const timePart = startTime.includes('T') ? startTime.split('T')[1] : startTime;
    const start = startTime.includes('T') ? dateTimeToMinutes(startTime) : timeToMinutes(timePart);
    const duration = Number(durationMinutes);
    const validation = validateInput(start, duration, currentTime);
    const res = validation.valid
      ? checkAvailability({ startTime: start, durationMinutes: duration }, room.bookings, room.blocked, currentTime)
      : { available: false, reasonCode: validation.reasonCode, message: validation.message };
    const legacyCode: ReasonCode = res.reasonCode === 'OK'
      ? 'AVAILABLE'
      : res.reasonCode === 'PAST_START'
        ? 'PAST_TIME'
        : res.reasonCode === 'ROOM_BLOCKED'
          ? 'BLOCKED'
          : res.reasonCode === 'OVERLAP'
            ? 'OVERLAP'
            : duration <= 0
              ? 'START_NOT_BEFORE_END'
              : duration > 120
                ? 'TOO_LONG'
                : 'OUT_OF_DAY';
    const end = start + duration;
    setCheckedStartTime(timePart);
    setCheckedEndTime(Number.isFinite(end) ? minutesToInput(end) : '');
    setResult({ available: res.available, reason: res.message, code: legacyCode });
    setResultReasonCode(res.reasonCode);
  };

  const handleReset = () => {
    setStartTime('');
    setDurationMinutes('');
    setCheckedStartTime('');
    setCheckedEndTime('');
    setResult(null);
    setResultReasonCode(null);
  };

  const minTime = minutesToLabel(currentTime + 1);
  const maxDuration = 120;
  const inputErrorCodes: ReasonCode[] = ['INVALID_INPUT', 'OUT_OF_DAY', 'START_NOT_BEFORE_END', 'PAST_TIME', 'TOO_LONG'];
  const hasInputError = result !== null && inputErrorCodes.includes(result.code);

  return (
    <div className="checker-panel">
      <h3 className="checker-title">Check Availability</h3>
      <p className="checker-hint">
        Current time: <strong>{minutesToLabel(currentTime)}</strong>. Max booking: {maxDuration} min.
      </p>

      <div className="checker-form">
        <div className="form-field">
          <label htmlFor="start-time">Start date and time</label>
          <input
            id="start-time"
            type="datetime-local"
            value={startTime}
            min={REFERENCE_MOMENT}
            onChange={(e) => { setStartTime(e.target.value); setResult(null); }}
            aria-describedby="time-hint"
          />
        </div>
        <div className="form-field">
          <label htmlFor="duration-minutes">Duration (minutes)</label>
          <input
            id="duration-minutes"
            type="number"
            min="1"
            max="120"
            step="1"
            value={durationMinutes}
            onChange={(e) => { setDurationMinutes(e.target.value); setResult(null); }}
            aria-describedby="time-hint"
          />
        </div>
        <div className="form-field room-status-field">
          <label htmlFor="room-status">Room status</label>
          <input id="room-status" value={room.blocked ? 'Blocked' : 'Open'} readOnly aria-readonly="true" />
        </div>
      </div>

      <p className="time-hint" id="time-hint">On {REFERENCE_DATE}, start after {minTime}; later dates may use earlier times. Duration: 1–120 minutes.</p>

      {hasInputError && result && (
        <p className="form-error" role="alert">{result.reason}</p>
      )}

      <div className="checker-actions">
        <button className="btn-check" onClick={handleCheck} disabled={!startTime || !durationMinutes}>
          Check Availability
        </button>
        <button className="btn-reset" onClick={handleReset}>Reset</button>
      </div>

      {result && (
        <div className={`result-banner ${result.available ? 'result-ok' : 'result-no'}`} role="status" aria-live="polite">
          <span className={`result-icon ${result.available ? 'icon-ok' : 'icon-no'}`}>
            {result.available ? '✓' : '✕'}
          </span>
          <div>
            <p className="result-status">{result.available ? 'Available' : 'Unavailable'}</p>
            <p className="result-reason">{result.reason}</p>
            <p className="result-code">Reason code: {resultReasonCode}</p>
          </div>
        </div>
      )}

      {result && (
        <ExplainAvailability
          room={room}
          startTime={checkedStartTime}
          endTime={checkedEndTime}
          result={result}
        />
      )}

      <div className="existing-bookings" aria-label="Existing bookings">
        <h4>Existing Bookings (read-only)</h4>
        {room.bookings.length > 0 ? room.bookings.map((b) => (
          <div key={b.id} className="booking-row">
            <span className="booking-time">{minutesToLabel(b.start)} – {minutesToLabel(b.end)}</span>
            <span className="booking-by">{b.bookedBy}</span>
          </div>
        )) : <p className="no-bookings">No existing bookings.</p>}
      </div>
    </div>
  );
}
