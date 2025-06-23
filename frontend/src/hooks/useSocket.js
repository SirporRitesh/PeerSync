import { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { useAuth } from '../contexts/AuthContext';

const SOCKET_URL = 'http://localhost:5000';
const socketOptions = {
    withCredentials: true,
    transports: ['websocket'],
};

export const useSocket = () => {
    const { isAuthenticated, token } = useAuth();
    const socketRef = useRef(null);
    const [isConnected, setIsConnected] = useState(false);

    const connectSocket = useCallback(() => {
        if (socketRef.current) return; // Already connected or trying

        if (isAuthenticated && token) {
            console.log('useSocket: Attempting to connect with token...');
            const currentOptions = { ...socketOptions, auth: { token } };
            socketRef.current = io(SOCKET_URL, currentOptions);

            socketRef.current.on('connect', () => {
                console.log('useSocket: Connected successfully! Socket ID:', socketRef.current.id);
                setIsConnected(true);
            });

            socketRef.current.on('disconnect', (reason) => {
                console.log('useSocket: Disconnected. Reason:', reason);
                setIsConnected(false);
                socketRef.current = null; // Allow re-connection attempt
            });

            socketRef.current.on('connect_error', (err) => {
                console.error('useSocket: Connection Error:', err.message);
                setIsConnected(false);
                socketRef.current?.disconnect();
                socketRef.current = null;
            });

            socketRef.current.on('error', (error) => {
                console.error('useSocket: General Socket Error:', error);
            });

        } else if (!isAuthenticated && socketRef.current) {
            console.log('useSocket: User not authenticated or token missing, disconnecting.');
            socketRef.current.disconnect();
            socketRef.current = null;
            setIsConnected(false);
        }
    }, [isAuthenticated, token]);

    useEffect(() => {
        if (isAuthenticated) {
            connectSocket();
        } else {
            if (socketRef.current) {
                console.log('useSocket: useEffect - User logged out, ensuring socket is disconnected.');
                socketRef.current.disconnect();
                socketRef.current = null;
                setIsConnected(false);
            }
        }

        return () => {
            if (socketRef.current) {
                console.log('useSocket: useEffect cleanup - Disconnecting socket.');
                socketRef.current.disconnect();
                socketRef.current = null;
                setIsConnected(false);
            }
        };
    }, [isAuthenticated, connectSocket]);

    const emit = useCallback((eventName, data) => {
        if (socketRef.current && socketRef.current.connected) {
            socketRef.current.emit(eventName, data);
        } else {
            console.warn(`useSocket: Cannot emit "${eventName}". Socket not connected.`);
        }
    }, []);

    const on = useCallback((eventName, callback) => {
        if (socketRef.current) {
            socketRef.current.on(eventName, callback);
            return () => {
                if (socketRef.current) {
                    socketRef.current.off(eventName, callback);
                }
            };
        }
        console.warn(`useSocket: Socket not available to register listener for "${eventName}".`);
        return () => {};
    }, []);

    return { socket: socketRef.current, emit, on, isConnected };
};