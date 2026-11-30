import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import api from '../services/api';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveTeamLocations, setLiveTeamLocations] = useState({});

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.data || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Silent fallback
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      setNotifications([]);
      setUnreadCount(0);
      setLiveTeamLocations({});
      return;
    }

    fetchNotifications();

    const token = localStorage.getItem('resq_token');
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 60));
      setUnreadCount((c) => c + 1);
      addToast(
        `${notif.title}: ${notif.message}`,
        notif.severity === 'critical'
          ? 'error'
          : notif.severity === 'warning'
          ? 'warning'
          : notif.severity === 'success'
          ? 'success'
          : 'info'
      );

      // Browser notification ONLY when user explicitly granted permission
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted' &&
        user?.notificationPreferences?.browserAlerts !== false
      ) {
        try {
          new window.Notification(`ResQ — ${notif.title}`, { body: notif.message });
        } catch {
          // Ignore browser restriction
        }
      }
    });

    socket.on('team:location:broadcast', (payload) => {
      if (!payload?.teamId) return;
      setLiveTeamLocations((prev) => ({
        ...prev,
        [payload.teamId]: payload,
      }));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, fetchNotifications, addToast]);

  const markNotificationRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const joinIncidentRoom = useCallback((incidentId) => {
    if (socketRef.current && incidentId) {
      socketRef.current.emit('incident:join', { incidentId });
    }
  }, []);

  const leaveIncidentRoom = useCallback((incidentId) => {
    if (socketRef.current && incidentId) {
      socketRef.current.emit('incident:leave', { incidentId });
    }
  }, []);

  const sendLocationUpdate = useCallback((lat, lng, isSimulated = false) => {
    return new Promise((resolve) => {
      if (!socketRef.current?.connected) {
        resolve({ ok: false, error: 'Socket not connected' });
        return;
      }
      socketRef.current.emit('team:location:update', { lat, lng, isSimulated }, (ack) => {
        resolve(ack || { ok: true });
      });
    });
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        connected,
        notifications,
        unreadCount,
        liveTeamLocations,
        fetchNotifications,
        markNotificationRead,
        markAllRead,
        joinIncidentRoom,
        leaveIncidentRoom,
        sendLocationUpdate,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
