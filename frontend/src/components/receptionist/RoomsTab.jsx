import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import ReportRoomIssue from '../ReportRoomIssue';
import RoomCard from '../RoomCard';
import { useRooms } from '../../hooks/useRooms';
import styles from '../../styles/Dashboard.module.css';
import buttonStyles from '../../styles/Button.module.css';

const RoomsTab = () => {
  const { rooms, isLoading, error, refetch } = useRooms();
  const [filteredRooms, setFilteredRooms] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (rooms) {
      if (statusFilter === 'all') {
        setFilteredRooms(rooms);
      } else {
        setFilteredRooms(rooms.filter(room => room.status === statusFilter));
      }
    }
  }, [rooms, statusFilter]);

  // Auto-refresh every 30s to stay in sync
  useEffect(() => {
    const interval = setInterval(() => {
      refetch();
    }, 30000);

    return () => clearInterval(interval);
  }, [refetch]);

  if (isLoading) {
    return <div>Loading rooms...</div>;
  }

  if (error) {
    return <div>Error: {error}</div>;
  }

  // Transform backend room data to match RoomCard component format
  const transformRoom = (room) => ({
    id: room._id,
    number: room.roomNumber,
    floor: room.floor,
    type: room.roomType?.typeName || 'N/A',
    imageUrl: room.roomType?.imageUrl,
    status: room.status === 'available' ? 'Available' :
            room.status === 'occupied' ? 'Occupied' :
            room.status === 'dirty' ? 'Dirty' :
            room.status === 'cleaning' ? 'Cleaning' :
            room.status === 'maintenance' ? 'Maintenance' : room.status,
    price: room.roomType?.basePrice || 0,
    roomData: room // Keep original data for reference
  });

  return (
    <div>
      <div className={styles.flexBetween}>
        <h2 className={styles.sectionTitle}>Room status</h2>
        <div className={styles.rowActions}>
          <select
            className={`${styles.formInputDark} ${styles.selectNarrow}`}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All</option>
            <option value="available">Vacant</option>
            <option value="occupied">Occupied</option>
            <option value="dirty">Needs cleaning</option>
            <option value="cleaning">Cleaning</option>
            <option value="maintenance">Maintenance</option>
          </select>
          <button
            className={`${buttonStyles.base} ${buttonStyles.secondary} ${buttonStyles.sm}`}
            onClick={refetch}
            title="Refresh data"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
      {filteredRooms.length === 0 ? (
        <div className={styles.tableEmptySubtle}>
          No rooms
        </div>
      ) : (
        <div className={`${styles.grid} ${styles.gridRooms}`}>
          {filteredRooms.map((room) => (
            <div key={room._id} className={styles.gridItem}>
              <RoomCard room={transformRoom(room)} />
              <ReportRoomIssue room={room} onReported={refetch} />
            </div>
          ))}
        </div>
      )}

    </div>
  );
};

export default RoomsTab;
