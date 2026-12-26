// src/contexts/WebSocketProvider.js - v55 FIXED - SockJS + STOMP
import React, { createContext, useContext, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import SockJS from 'sockjs-client';
import { Client } from '@stomp/stompjs';
import { useAuth } from './AuthContext';
import tokenManager from '../utils/tokenManager';

export const CONNECTION_STATUS = {
  CONNECTING: 'connecting', CONNECTED: 'connected', DISCONNECTED: 'disconnected',
  RECONNECTING: 'reconnecting', ERROR: 'error', FAILED: 'failed', AUTH_ERROR: 'auth_error'
};

const WebSocketContext = createContext(null);

export const useWebSocket = () => {
  const ctx = useContext(WebSocketContext);
  if (!ctx) {
    return {
      isConnected: false,
      connectionStatus: CONNECTION_STATUS.DISCONNECTED,
      isConnecting: false,
      sendMessage: () => false,
      isReady: false,
      stompClient: null,
      connect: () => {}, disconnect: () => {}, reconnect: () => {},
      subscribe: () => null,
    };
  }
  return ctx;
};

export const useWebSocketSubscription = (topic, handler) => {
  const { stompClient, isConnected } = useWebSocket();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!topic || !isConnected || !stompClient?.connected) return;
    try {
      const sub = stompClient.subscribe(topic, (msg) => {
        try { handlerRef.current(JSON.parse(msg.body)); }
        catch { handlerRef.current(msg.body); }
      });
      return () => { try { sub.unsubscribe(); } catch {} };
    } catch (e) {
      console.warn(`[WS] Subscribe failed ${topic}`, e);
    }
  }, [topic, isConnected, stompClient]);
};

// ✅ FIX 3: Donhi function ata VITE_WS_URL la priority detat
const cleanBase = () => {
  const raw = import.meta.env.VITE_WS_URL || import.meta.env.VITE_API_WS_URL || import.meta.env.VITE_API_BASE_URL || "https://api.quickks.in";
  return raw.replace(/\/+$/, "").replace(/\/quickks\/ws$/, "").replace(/\/ws$/, "").replace(/\/api\/v1$/, "").replace(/\/api$/, "");
};

const getSockBaseUrl = () => `${cleanBase()}/ws`;

const getNativeWsUrl = () => {
  const base = cleanBase();
  // https:// -> wss:// , http:// -> ws://
  return base.replace(/^https:/, "wss:").replace(/^http:/, "ws:") + "/ws";
};

export const WebSocketProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const clientRef = useRef(null);
  const reconnectTimer = useRef(null);
  const attemptsRef = useRef(0);
  const mountedRef = useRef(true);
  const subsRef = useRef([]);
  const statusRef = useRef(CONNECTION_STATUS.DISCONNECTED);
  const authRef = useRef(isAuthenticated);
  authRef.current = isAuthenticated;

  const [status, setStatus] = useState(CONNECTION_STATUS.DISCONNECTED);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  const setStatusBoth = useCallback((s) => {
    statusRef.current = s;
    if (mountedRef.current) setStatus(s);
  }, []);

  const clearSubs = useCallback(() => {
    subsRef.current.forEach(s => { try { s.unsubscribe(); } catch {} });
    subsRef.current = [];
  }, []);

  const disconnect = useCallback(() => {
    if (reconnectTimer.current) { clearTimeout(reconnectTimer.current); reconnectTimer.current = null; }
    clearSubs();
    if (clientRef.current) {
      try { clientRef.current.deactivate(); } catch {}
      clientRef.current = null;
    }
    attemptsRef.current = 0;
    if (mountedRef.current) {
      setIsConnected(false);
      setIsConnecting(false);
    }
    setStatusBoth(CONNECTION_STATUS.DISCONNECTED);
  }, [clearSubs, setStatusBoth]);

  const connectInternal = useCallback(() => {
    if (!mountedRef.current) return;
    if (clientRef.current?.active) return;
    if (reconnectTimer.current) { clearTimeout(reconnectTimer.current); reconnectTimer.current = null; }

    const token = tokenManager.getAccessToken() || localStorage.getItem('accessToken') || localStorage.getItem('token');
    if (!token || !authRef.current) {
      setStatusBoth(CONNECTION_STATUS.AUTH_ERROR);
      if (mountedRef.current) setIsConnecting(false);
      return;
    }

    if (mountedRef.current) setIsConnecting(true);
    setStatusBoth(attemptsRef.current > 0 ? CONNECTION_STATUS.RECONNECTING : CONNECTION_STATUS.CONNECTING);

    const sockUrl = getSockBaseUrl();
    const nativeUrl = getNativeWsUrl();
    console.log('🌐 WS Connecting:', sockUrl);

    const client = new Client({
      // ✅ SockJS ch vapr - brokerURL kadhla, donhi ekach veli nako
      webSocketFactory: () => new SockJS(sockUrl, null, {
        // ✅ Railway proxy sathi xhr-polling fallback ADD kela
        transports: ['websocket', 'xhr-streaming', 'xhr-polling'],
      }),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
        token: token,
      },
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      reconnectDelay: 0,
      debug: () => {},

      onConnect: () => {
        if (!mountedRef.current) return;
        attemptsRef.current = 0;
        setIsConnected(true);
        setIsConnecting(false);
        setStatusBoth(CONNECTION_STATUS.CONNECTED);
        console.log('✅ WS CONNECTED', sockUrl);
      },

      onStompError: (frame) => {
        if (!mountedRef.current) return;
        const msg = (frame.headers?.message || '').toLowerCase();
        console.error('❌ STOMP Error:', msg, frame.body);
        setIsConnected(false);
        setIsConnecting(false);
        if (msg.includes('auth') || msg.includes('jwt') || msg.includes('unauthorized') || msg.includes('expired')) {
          setStatusBoth(CONNECTION_STATUS.AUTH_ERROR);
          return;
        }
        if (attemptsRef.current < 5) {
          const delay = Math.min(1000 * Math.pow(1.5, attemptsRef.current), 10000);
          attemptsRef.current += 1;
          setStatusBoth(CONNECTION_STATUS.RECONNECTING);
          reconnectTimer.current = setTimeout(() => connectInternal(), delay);
        } else {
          setStatusBoth(CONNECTION_STATUS.FAILED);
        }
      },

      onWebSocketClose: () => {
        if (!mountedRef.current) return;
        clearSubs();
        setIsConnected(false);
        setIsConnecting(false);
        // ✅ FIX 1: stale status vaprat nahi, statusRef vaprtoy
        if (statusRef.current === CONNECTION_STATUS.AUTH_ERROR) return;
        if (!authRef.current) {
          setStatusBoth(CONNECTION_STATUS.DISCONNECTED);
          return;
        }
        if (attemptsRef.current < 5) {
          const delay = Math.min(1000 * Math.pow(1.5, attemptsRef.current), 10000);
          attemptsRef.current += 1;
          setStatusBoth(CONNECTION_STATUS.RECONNECTING);
          reconnectTimer.current = setTimeout(() => connectInternal(), delay);
        } else {
          setStatusBoth(CONNECTION_STATUS.FAILED);
        }
      },
    });

    clientRef.current = client;
    client.activate();
  }, [clearSubs, setStatusBoth]); // ✅ FIX 1: status dependency kadhli - loop sampala

  const connect = useCallback(() => {
    attemptsRef.current = 0;
    connectInternal();
  }, [connectInternal]);

  const reconnect = useCallback(() => {
    disconnect();
    setTimeout(() => {
      attemptsRef.current = 0;
      connectInternal();
    }, 500);
  }, [disconnect, connectInternal]);

  // ✅ FIX 1: useEffect fakt isAuthenticated var chalto, status var nahi
  useEffect(() => {
    mountedRef.current = true;
    if (isAuthenticated) {
      const t = setTimeout(() => connectInternal(), 1500);
      return () => { clearTimeout(t); };
    } else {
      disconnect();
    }
    return () => { mountedRef.current = false; };
  }, [isAuthenticated, connectInternal, disconnect]);

  // Unmount var cleanup
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (clientRef.current) { try { clientRef.current.deactivate(); } catch {} }
    };
  }, []);

  const sendMessage = useCallback((dest, body) => {
    if (!clientRef.current?.connected) return false;
    try {
      clientRef.current.publish({
        destination: dest.startsWith('/app') ? dest : `/app${dest.startsWith('/') ? dest : `/${dest}`}`,
        body: JSON.stringify(body || {}),
      });
      return true;
    } catch { return false; }
  }, []);

  const subscribe = useCallback((topic, cb) => {
    if (!clientRef.current?.connected) return null;
    try {
      const sub = clientRef.current.subscribe(topic, (msg) => {
        try { cb(JSON.parse(msg.body), msg); }
        catch { cb(msg.body, msg); }
      });
      subsRef.current.push(sub);
      return sub;
    } catch { return null; }
  }, []);

  const value = useMemo(() => ({
    isConnected,
    isConnecting,
    connectionStatus: status,
    stompClient: clientRef.current,
    isReady: isConnected && status === CONNECTION_STATUS.CONNECTED,
    connect,
    disconnect,
    reconnect,
    sendMessage,
    subscribe,
  }), [isConnected, isConnecting, status, connect, disconnect, reconnect, sendMessage, subscribe]);

  return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
};

export default WebSocketProvider;