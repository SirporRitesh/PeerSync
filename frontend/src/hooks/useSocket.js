import { useState, useEffect } from 'react';
import io from 'socket.io-client';
import { useAuth } from '../contexts/AuthContext';
import { SOCKET_URL } from '../config';

// One socket per signed-in session. `socket` is available before it connects, so listeners can be
// attached early enough to catch the first events. Socket.IO reconnects by itself after a drop.
export const useSocket = () => {
  const { isAuthenticated, token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;

    const newSocket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket'],
      auth: { token },
    });
    newSocket.on('connect', () => setIsConnected(true));
    newSocket.on('disconnect', () => setIsConnected(false));
    newSocket.on('connect_error', (err) => console.error('Socket connection error:', err.message));
    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
      setSocket(null);
      setIsConnected(false);
    };
  }, [isAuthenticated, token]);

  return { socket, isConnected };
};
