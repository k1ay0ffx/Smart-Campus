import { useState, useMemo } from 'react';
import { rooms } from './data';
import { minutesToLabel } from './availability';
import { REFERENCE_TIME } from './validation';
import { RoomCard } from './RoomCard';
import { AvailabilityChecker } from './AvailabilityChecker';

export function App() {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [building, setBuilding] = useState('All');

  const currentTime = REFERENCE_TIME; // Fixed fictional reference time for the demo

  const buildings = useMemo(() => {
    const set = new Set(rooms.map((r) => r.building));
    return ['All', ...Array.from(set)];
  }, []);

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (search && !r.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (building !== 'All' && r.building !== building) return false;
      return true;
    });
  }, [search, building]);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? null;

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <h1>Smart Campus</h1>
          <p>Room Availability Checker</p>
        </div>
        <div className="header-clock">
          <span className="live-dot" />
          {minutesToLabel(currentTime)}
        </div>
      </header>

      <main className="layout">
        <section className="room-list-section">
          <div className="list-controls">
            <input
              className="search-input"
              type="text"
              placeholder="Search room name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search rooms"
            />
            <select
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              aria-label="Filter by building"
            >
              {buildings.map((b) => <option key={b} value={b}>{b === 'All' ? 'All Buildings' : b}</option>)}
            </select>
          </div>

          <div className="room-grid">
            {filteredRooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                selected={selectedRoomId === room.id}
                onSelect={() => setSelectedRoomId(room.id)}
              />
            ))}
          </div>

          {filteredRooms.length === 0 && (
            <div className="empty-state">
              <p>No rooms match your search.</p>
              <button className="reset-btn" onClick={() => { setSearch(''); setBuilding('All'); }}>
                Clear filters
              </button>
            </div>
          )}
        </section>

        <aside className={`checker-section ${selectedRoom ? 'visible' : ''}`}>
          {selectedRoom ? (
            <AvailabilityChecker key={selectedRoom.id} room={selectedRoom} currentTime={currentTime} />
          ) : (
            <div className="checker-placeholder">
              <div className="placeholder-icon">←</div>
              <h3>Select a room</h3>
              <p>Choose a room from the list to check if a time interval is available for booking.</p>
            </div>
          )}
        </aside>
      </main>

      <footer className="app-footer">
        {rooms.length} rooms · Sample data for demonstration · No actual bookings are created
      </footer>
    </div>
  );
}
