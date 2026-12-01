import { useState, useEffect } from 'react';
import { roomService } from '../services/roomService';
import { asArray } from '../utils/apiNormalize';

export const useRooms = () => {
  const [rooms, setRooms] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    try {
      setIsLoading(true);
      const data = await roomService.getAllRooms();
      setRooms(asArray(data, 'rooms'));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return { rooms, isLoading, error, refetch: fetchRooms };
};