import type { Room } from './data';
import { minutesToLabel } from './availability';

interface RoomCardProps {
  room: Room;
  selected: boolean;
  onSelect: () => void;
}

export function RoomCard({ room, selected, onSelect }: RoomCardProps) {
  return (
    <button
      className={`room-card ${selected ? 'selected' : ''} ${room.blocked ? 'is-blocked' : ''}`}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <div className="room-card-header">
        <div>
          <h3 className="room-name">{room.name}</h3>
          <p className="room-meta">{room.building} · Floor {room.floor}</p>
        </div>
        {room.blocked ? (
          <span className="badge badge-blocked">Blocked</span>
        ) : room.bookings.length > 0 ? (
          <span className="badge badge-busy">{room.bookings.length} booking{room.bookings.length > 1 ? 's' : ''}</span>
        ) : (
          <span className="badge badge-free">Free</span>
        )}
      </div>

      <div className="room-stats">
        <div className="stat">
          <span className="stat-label">Capacity</span>
          <span className="stat-value">{room.capacity}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Type</span>
          <span className="stat-value">{room.type}</span>
        </div>
      </div>

      {room.bookings.length > 0 && (
        <div className="room-bookings-preview">
          {room.bookings.map((b) => (
            <span key={b.id} className="booking-chip">
              {minutesToLabel(b.start)}–{minutesToLabel(b.end)}
            </span>
          ))}
        </div>
      )}

      {selected && <span className="select-indicator">Selected ✓</span>}
    </button>
  );
}
