import { useState, useEffect, useRef } from 'react';
import type { Room } from './data';
import type { CheckResult } from './availability';
import type { ExplainResult } from './explain';
import { buildExplainInput, explainAvailability } from './explain';

interface ExplainAvailabilityProps {
  room: Room;
  startTime: string;
  endTime: string;
  result: CheckResult;
}

export function ExplainAvailability({ room, startTime, endTime, result }: ExplainAvailabilityProps) {
  const [loading, setLoading] = useState(false);
  const [explained, setExplained] = useState<ExplainResult | null>(null);
  const requestId = useRef(0);

  // A new deterministic result invalidates any previous or in-flight explanation.
  useEffect(() => {
    requestId.current += 1;
    setLoading(false);
    setExplained(null);
  }, [result]);

  const handleExplain = async () => {
    const id = ++requestId.current;
    setLoading(true);
    const res = await explainAvailability(buildExplainInput(room, startTime, endTime, result));
    if (id !== requestId.current) return;
    setExplained(res);
    setLoading(false);
  };

  return (
    <div className="explain-section">
      {!explained && (
        <button className="btn-explain" onClick={handleExplain} disabled={loading}>
          {loading ? 'Explaining…' : 'Explain availability'}
        </button>
      )}
      {explained && (
        <div className="explain-panel" role="note">
          <p className="explain-label">
            {explained.source === 'adapter' ? 'AI-generated explanation' : 'Standard explanation'} — not a confirmed booking status
          </p>
          <p className="explain-text">{explained.explanation}</p>
        </div>
      )}
    </div>
  );
}
