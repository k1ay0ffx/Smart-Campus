import { useState, useEffect } from 'react';
import type { Room } from './data';
import type { CheckResult } from './availability';
import { checkAvailability, timeToMinutes, minutesToLabel } from './availability';
import { ExplainAvailability } from './ExplainAvailability';

interface AvailabilityCheckerProps {
  room: Room;
  currentTime: number;
}

export function AvailabilityChecker({ room, currentTime }: AvailabilityCheckerProps) {
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [result, setResult] = useState<CheckResult | null>(null);

  useEffect(() => {
    setResult(null);
  }, [room.id]);

  const handleCheck = () => {
    const start = timeToMinutes(startTime);
    const end = timeToMinutes(endTime);
    const res = checkAvailability(room, start, end, currentTime);
    setResult(res);
  };

  const handleReset = () => {
    setStartTime('');
    setEndTime('');
    setResult(null);
  };

  const minTime = minutesToLabel(currentTime + 1);
  const maxDuration = 120;

  return (
    <div className="checker-panel">
      <h3 className="checker-title">Check Availability</h3>
      <p className="checker-hint">
        Current time: <strong>{minutesToLabel(currentTime)}</strong>. Max booking: {maxDuration} min.
      </p>

      <div className="checker-form">
        <div className="form-field">
          <label htmlFor="start-time">Start time</label>
          <input
            id="start-time"
            type="time"
            value={startTime}
            onChange={(e) => { setStartTime(e.target.value); setResult(null); }}
            aria-describedby="time-hint"
          />
        </div>
        <div className="form-field">
          <label htmlFor="end-time">End time</label>
          <input
            id="end-time"
            type="time"
            value={endTime}
            onChange={(e) => { setEndTime(e.target.value); setResult(null); }}
            aria-describedby="time-hint"
          />
        </div>
      </div>

      <p className="time-hint" id="time-hint">Times must be after {minTime} and within the same day.</p>

      <div className="checker-actions">
        <button className="btn-check" onClick={handleCheck} disabled={!startTime || !endTime}>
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
          </div>
        </div>
      )}

      {result && <ExplainAvailability room={room} startTime={startTime} endTime={endTime} result={result} />}

      {room.bookings.length > 0 && (
        <div className="existing-bookings">
          <h4>Existing Bookings</h4>
          {room.bookings.map((b) => (
            <div key={b.id} className="booking-row">
              <span className="booking-time">{minutesToLabel(b.start)} – {minutesToLabel(b.end)}</span>
              <span className="booking-by">{b.bookedBy}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
