// src/contexts/WebSocketProvider.jsx - FIXED (SockJS + STOMP, context-path /quickks)
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo
} from 'react';
import SockJS from 'sockjs-client';
import { Client } from '@stomp/stompjs';
import { useAuth } from './AuthContext';
import tokenManager from '../utils/tokenManager';

export const CONNECTION_STATUS = {
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  RECONNECTING: 'reconnecting',
  ERROR: 'error',
  FAILED: 'failed',
  AUTH_ERROR: 'auth_error'
};

const MAX_ATTEMPTS = 5;
const IS_DEV = import.meta.env.DEV;
const log = (...args) => {
  if (IS_DEV) console.log(...args);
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
      connect: () => {},
      disconnect: () => {},
      reconnect: () => {},
      subscribe: () => null
    };
  }
  return ctx;
};

const parseBody = (body) => {
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
};

export const useWebSocketSubscription = (topic, handler) => {
  const { stompClient, isConnected } = useWebSocket();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!topic || !isConnected || !stompClient?.connected) return undefined;

    let sub;
    try {
      sub = stompClient.subscribe(topic, (msg) => {
        const payload = parseBody(msg.body);
        try {
          handlerRef.current?.(payload);
        } catch (err) {
          console.error(`[WS] Handler error for ${topic}`, err);
        }
      });
    } catch (e) {
      console.warn(`[WS] Subscribe failed ${topic}`, e);
      return undefined;
    }

    return () => {
      try {
        sub.unsubscribe();
      } catch {
        /* connection may already be closed */
      }
    };
  }, [topic, isConnected, stompClient]);
};

// Backend context-path
const CONTEXT_PATH = '/quickks';

// SockJS needs http/https (not ws/wss).
// Only scheme + host is taken from the env URL, so /api, /api/v1 or /quickks
// in VITE_API_BASE_URL is ignored. Final URL: https://api.quickks.in/quickks/ws
const getSockJsUrl = () => {
  const raw = import.meta.env.VITE_API_BASE_URL || 'https://api.quickks.in';
  let origin;
  try {
    origin = new URL(raw).origin;
  } catch {
    origin = 'https://api.quickks.in';
  }
  return `${origin}${CONTEXT_PATH}/ws`;
};

export const WebSocketProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();

  const clientRef = useRef(null);
  const reconnectTimer = useRef(null);
  const attemptsRef = useRef(0);
  const mountedRef = useRef(true);
  const subsRef = useRef(new Set());
  const authErrorRef = useRef(false);
  const connectRef = useRef(null);

  // Always-fresh auth flag without making callbacks depend on it
  const authenticatedRef = useRef(isAuthenticated);
  authenticatedRef.current = isAuthenticated;

  const [status, setStatus] = useState(CONNECTION_STATUS.DISCONNECTED);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [stompClient, setStompClient] = useState(null);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
  }, []);

  const clearSubs = useCallback(() => {
    subsRef.current.forEach((s) => {
      try {
        s.unsubscribe();
      } catch {
        /* ignore */
      }
    });
    subsRef.current.clear();
  }, []);

  // Detach and deactivate the current client. Setting clientRef to null first
  // makes every late callback of the old client a no-op.
  const releaseClient = useCallback(() => {
    const client = clientRef.current;
    clientRef.current = null;
    clearSubs();
    if (client) {
      try {
        const p = client.deactivate();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        /* ignore */
      }
    }
  }, [clearSubs]);

  const disconnect = useCallback(() => {
    clearReconnectTimer();
    releaseClient();
    attemptsRef.current = 0;
    if (mountedRef.current) {
      setIsConnected(false);
      setIsConnecting(false);
      setStompClient(null);
      setStatus(CONNECTION_STATUS.DISCONNECTED);
    }
  }, [clearReconnectTimer, releaseClient]);

  // Single place that schedules reconnects (no duplicate timers)
  const scheduleReconnect = useCallback(() => {
    if (!mountedRef.current || !authenticatedRef.current || authErrorRef.current) return;
    if (reconnectTimer.current) return;

    if (attemptsRef.current >= MAX_ATTEMPTS) {
      setStatus(CONNECTION_STATUS.FAILED);
      setIsConnecting(false);
      return;
    }

    const delay = Math.min(1000 * Math.pow(1.5, attemptsRef.current), 10000);
    attemptsRef.current += 1;
    setStatus(CONNECTION_STATUS.RECONNECTING);
    log(`🔁 WS reconnect in ${Math.round(delay)}ms (attempt ${attemptsRef.current}/${MAX_ATTEMPTS})`);

    reconnectTimer.current = setTimeout(() => {
      reconnectTimer.current = null;
      connectRef.current?.();
    }, delay);
  }, []);

  const connectInternal = useCallback(() => {
    if (!mountedRef.current || clientRef.current) return;

    const token =
      tokenManager.getAccessToken() ||
      localStorage.getItem('accessToken') ||
      localStorage.getItem('token');

    if (!token || !authenticatedRef.current) {
      setStatus(CONNECTION_STATUS.AUTH_ERROR);
      setIsConnecting(false);
      return;
    }

    setIsConnecting(true);
    setStatus(
      attemptsRef.current > 0 ? CONNECTION_STATUS.RECONNECTING : CONNECTION_STATUS.CONNECTING
    );

    const sockUrl = getSockJsUrl();
    log('🌐 WS Connecting:', sockUrl);

    const client = new Client({
      // SockJS factory - token goes in STOMP headers, never in the URL
      webSocketFactory: () =>
        new SockJS(sockUrl, null, { transports: ['websocket', 'xhr-streaming'] }),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
        token
      },
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      reconnectDelay: 0, // we handle reconnects ourselves
      debug: () => {},

      onConnect: () => {
        if (!mountedRef.current || clientRef.current !== client) return;
        attemptsRef.current = 0;
        setStompClient(client);
        setIsConnected(true);
        setIsConnecting(false);
        setStatus(CONNECTION_STATUS.CONNECTED);
        log('✅ WS CONNECTED', sockUrl);
      },

      onStompError: (frame) => {
        if (!mountedRef.current || clientRef.current !== client) return;

        const msg = (frame.headers?.message || '').toLowerCase();
        console.error('❌ STOMP Error:', msg, frame.body);

        releaseClient();
        setIsConnected(false);
        setIsConnecting(false);
        setStompClient(null);

        if (
          msg.includes('auth') ||
          msg.includes('jwt') ||
          msg.includes('unauthorized') ||
          msg.includes('expired')
        ) {
          authErrorRef.current = true;
          setStatus(CONNECTION_STATUS.AUTH_ERROR);
        } else {
          scheduleReconnect();
        }
      },

      onWebSocketClose: () => {
        if (!mountedRef.current || clientRef.current !== client) return;

        releaseClient();
        setIsConnected(false);
        setIsConnecting(false);
        setStompClient(null);

        if (authErrorRef.current) {
          setStatus(CONNECTION_STATUS.AUTH_ERROR);
        } else if (authenticatedRef.current) {
          scheduleReconnect();
        } else {
          setStatus(CONNECTION_STATUS.DISCONNECTED);
        }
      }
    });

    clientRef.current = client;
    client.activate();
  }, [releaseClient, scheduleReconnect]);

  connectRef.current = connectInternal;

  const connect = useCallback(() => {
    attemptsRef.current = 0;
    authErrorRef.current = false;
    clearReconnectTimer();
    connectInternal();
  }, [clearReconnectTimer, connectInternal]);

  const reconnect = useCallback(() => {
    disconnect();
    reconnectTimer.current = setTimeout(() => {
      reconnectTimer.current = null;
      if (mountedRef.current) connect();
    }, 500);
  }, [disconnect, connect]);

  // Mount / unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearReconnectTimer();
      releaseClient();
    };
  }, [clearReconnectTimer, releaseClient]);

  // Connect / disconnect when auth changes (all deps are stable)
  useEffect(() => {
    authErrorRef.current = false;
    attemptsRef.current = 0;

    if (!isAuthenticated) {
      disconnect();
      return undefined;
    }

    const t = setTimeout(() => connectInternal(), 1500);
    return () => clearTimeout(t);
  }, [isAuthenticated, connectInternal, disconnect]);

  const sendMessage = useCallback((dest, body) => {
    const client = clientRef.current;
    if (!client?.connected || typeof dest !== 'string') return false;
    try {
      const path = dest.startsWith('/') ? dest : `/${dest}`;
      client.publish({
        destination: path.startsWith('/app/') ? path : `/app${path}`,
        body: JSON.stringify(body || {})
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const subscribe = useCallback((topic, cb) => {
    const client = clientRef.current;
    if (!client?.connected || typeof cb !== 'function') return null;
    try {
      const sub = client.subscribe(topic, (msg) => {
        try {
          cb(parseBody(msg.body), msg);
        } catch (err) {
          console.error(`[WS] Handler error for ${topic}`, err);
        }
      });
      subsRef.current.add(sub);
      return {
        id: sub.id,
        unsubscribe: () => {
          subsRef.current.delete(sub);
          try {
            sub.unsubscribe();
          } catch {
            /* ignore */
          }
        }
      };
    } catch {
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({
      isConnected,
      isConnecting,
      connectionStatus: status,
      stompClient,
      isReady: isConnected,
      connect,
      disconnect,
      reconnect,
      sendMessage,
      subscribe
    }),
    [isConnected, isConnecting, status, stompClient, connect, disconnect, reconnect, sendMessage, subscribe]
  );

  return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
};

export default WebSocketProvider;