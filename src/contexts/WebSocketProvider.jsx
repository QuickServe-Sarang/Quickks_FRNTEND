
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";

import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
import { useAuth } from "./AuthContext";
import tokenManager from "../utils/tokenManager";

export const CONNECTION_STATUS = {
  CONNECTING: "connecting",
  CONNECTED: "connected",
  DISCONNECTED: "disconnected",
  RECONNECTING: "reconnecting",
  ERROR: "error",
  FAILED: "failed",
  AUTH_ERROR: "auth_error",
};

const MAX_ATTEMPTS = 5;
const IS_DEV = import.meta.env.DEV;
const CONTEXT_PATH = "/quickks";

const log = (...args) => {
  if (IS_DEV) console.log(...args);
};

const WebSocketContext = createContext(null);

// Safely get the latest access token
const getAccessToken = () => {
  try {
    return (
      tokenManager.getAccessToken() ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token")
    );
  } catch (error) {
    console.error("[WS] Unable to read access token:", error);
    return null;
  }
};

// Parse WebSocket response
const parseBody = (body) => {
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
};

// WebSocket URL
const getSockJsUrl = () => {
  const raw =
    import.meta.env.VITE_API_BASE_URL ||
    "https://api.quickks.in";

  try {
    const origin = new URL(raw).origin;
    return `${origin}${CONTEXT_PATH}/ws`;
  } catch (error) {
    console.error("[WS] Invalid API URL:", error);
    return `https://api.quickks.in${CONTEXT_PATH}/ws`;
  }
};

// WebSocket hook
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
      subscribe: () => null,
    };
  }

  return ctx;
};

// WebSocket subscription hook
export const useWebSocketSubscription = (topic, handler) => {
  const { stompClient, isConnected } = useWebSocket();

  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!topic || !isConnected || !stompClient?.connected) {
      return undefined;
    }

    let subscription;

    try {
      subscription = stompClient.subscribe(topic, (message) => {
        const payload = parseBody(message.body);

        try {
          handlerRef.current?.(payload);
        } catch (error) {
          console.error(
            `[WS] Handler error for ${topic}:`,
            error
          );
        }
      });
    } catch (error) {
      console.error(
        `[WS] Subscription failed for ${topic}:`,
        error
      );
      return undefined;
    }

    return () => {
      try {
        subscription?.unsubscribe();
      } catch {
        // Subscription may already be closed
      }
    };
  }, [topic, isConnected, stompClient]);
};

// WebSocket Provider
export const WebSocketProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();

  const clientRef = useRef(null);
  const reconnectTimer = useRef(null);
  const attemptsRef = useRef(0);
  const mountedRef = useRef(false);
  const authenticatedRef = useRef(isAuthenticated);
  const authErrorRef = useRef(false);
  const connectRef = useRef(null);
  const subsRef = useRef(new Set());

  const [status, setStatus] = useState(
    CONNECTION_STATUS.DISCONNECTED
  );

  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [stompClient, setStompClient] = useState(null);

  // Keep latest authentication state
  useEffect(() => {
    authenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  // Clear reconnect timer
  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimer.current !== null) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
  }, []);

  // Clear subscriptions
  const clearSubs = useCallback(() => {
    subsRef.current.forEach((subscription) => {
      try {
        subscription.unsubscribe();
      } catch {
        // Ignore already closed subscriptions
      }
    });

    subsRef.current.clear();
  }, []);

  // Release current WebSocket client
  const releaseClient = useCallback(() => {
    const client = clientRef.current;

    clientRef.current = null;

    clearSubs();

    if (client) {
      try {
        const result = client.deactivate();

        if (result && typeof result.catch === "function") {
          result.catch((error) => {
            log("[WS] Client deactivation error:", error);
          });
        }
      } catch (error) {
        console.error("[WS] Client release error:", error);
      }
    }
  }, [clearSubs]);

  // Disconnect WebSocket
  const disconnect = useCallback(() => {
    clearReconnectTimer();
    releaseClient();

    attemptsRef.current = 0;
    authErrorRef.current = false;

    if (mountedRef.current) {
      setIsConnected(false);
      setIsConnecting(false);
      setStompClient(null);
      setStatus(CONNECTION_STATUS.DISCONNECTED);
    }
  }, [clearReconnectTimer, releaseClient]);

  // Schedule reconnect
  const scheduleReconnect = useCallback(() => {
    if (
      !mountedRef.current ||
      !authenticatedRef.current ||
      authErrorRef.current
    ) {
      return;
    }

    if (reconnectTimer.current !== null) {
      return;
    }

    if (attemptsRef.current >= MAX_ATTEMPTS) {
      setStatus(CONNECTION_STATUS.FAILED);
      setIsConnecting(false);

      log("[WS] Maximum reconnect attempts reached.");
      return;
    }

    const delay = Math.min(
      1000 * Math.pow(1.5, attemptsRef.current),
      10000
    );

    attemptsRef.current += 1;

    setStatus(CONNECTION_STATUS.RECONNECTING);
    setIsConnecting(true);

    log(
      `[WS] Reconnecting in ${Math.round(delay)}ms ` +
        `(${attemptsRef.current}/${MAX_ATTEMPTS})`
    );

    reconnectTimer.current = setTimeout(() => {
      reconnectTimer.current = null;
      connectRef.current?.();
    }, delay);
  }, []);

  // Main WebSocket connection
  const connectInternal = useCallback(() => {
    if (!mountedRef.current) return;

    if (!authenticatedRef.current) {
      setStatus(CONNECTION_STATUS.AUTH_ERROR);
      setIsConnecting(false);
      return;
    }

    // Prevent duplicate connections
    if (clientRef.current) {
      return;
    }

    const token = getAccessToken();

    if (!token) {
      setStatus(CONNECTION_STATUS.AUTH_ERROR);
      setIsConnecting(false);

      console.warn("[WS] Access token not available.");
      return;
    }

    setIsConnecting(true);

    setStatus(
      attemptsRef.current > 0
        ? CONNECTION_STATUS.RECONNECTING
        : CONNECTION_STATUS.CONNECTING
    );

    const sockUrl = getSockJsUrl();

    log("[WS] Connecting:", sockUrl);

    let client;

    try {
      client = new Client({
        webSocketFactory: () =>
          new SockJS(sockUrl, null, {
            transports: ["websocket", "xhr-streaming"],
          }),

        // JWT is sent in the STOMP CONNECT headers.
        connectHeaders: {
          Authorization: `Bearer ${token}`,
        },

        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,

        // Reconnection is managed manually below.
        reconnectDelay: 0,

        debug: () => {},

        onConnect: () => {
          if (
            !mountedRef.current ||
            clientRef.current !== client
          ) {
            return;
          }

          attemptsRef.current = 0;
          authErrorRef.current = false;

          setStompClient(client);
          setIsConnected(true);
          setIsConnecting(false);
          setStatus(CONNECTION_STATUS.CONNECTED);

          log("[WS] Connected successfully.");
        },

        onStompError: (frame) => {
          if (
            !mountedRef.current ||
            clientRef.current !== client
          ) {
            return;
          }

          const message = (
            frame.headers?.message || frame.body || ""
          ).toLowerCase();

          console.error("[WS] STOMP Error:", message);

          releaseClient();

          setIsConnected(false);
          setIsConnecting(false);
          setStompClient(null);

          if (
            message.includes("auth") ||
            message.includes("jwt") ||
            message.includes("unauthorized") ||
            message.includes("expired") ||
            message.includes("forbidden")
          ) {
            authErrorRef.current = true;
            setStatus(CONNECTION_STATUS.AUTH_ERROR);

            console.error(
              "[WS] Authentication failed. Please login again."
            );
          } else {
            setStatus(CONNECTION_STATUS.ERROR);
            scheduleReconnect();
          }
        },

        onWebSocketClose: () => {
          if (
            !mountedRef.current ||
            clientRef.current !== client
          ) {
            return;
          }

          log("[WS] WebSocket connection closed.");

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
        },

        onWebSocketError: (error) => {
          if (
            !mountedRef.current ||
            clientRef.current !== client
          ) {
            return;
          }

          console.error("[WS] WebSocket error:", error);
          setStatus(CONNECTION_STATUS.ERROR);
        },
      });

      clientRef.current = client;

      const activation = client.activate();

      if (activation && typeof activation.catch === "function") {
        activation.catch((error) => {
          if (
            !mountedRef.current ||
            clientRef.current !== client
          ) {
            return;
          }

          console.error("[WS] Activation failed:", error);

          releaseClient();

          setIsConnected(false);
          setIsConnecting(false);
          setStompClient(null);

          scheduleReconnect();
        });
      }
    } catch (error) {
      console.error("[WS] Connection setup failed:", error);

      clientRef.current = null;

      setIsConnected(false);
      setIsConnecting(false);
      setStompClient(null);
      setStatus(CONNECTION_STATUS.ERROR);

      scheduleReconnect();
    }
  }, [releaseClient, scheduleReconnect]);

  // Keep latest connect function
  useEffect(() => {
    connectRef.current = connectInternal;

    return () => {
      if (connectRef.current === connectInternal) {
        connectRef.current = null;
      }
    };
  }, [connectInternal]);

  // Manual connect
  const connect = useCallback(() => {
    clearReconnectTimer();

    attemptsRef.current = 0;
    authErrorRef.current = false;

    if (!authenticatedRef.current) {
      setStatus(CONNECTION_STATUS.AUTH_ERROR);
      return;
    }

    connectInternal();
  }, [clearReconnectTimer, connectInternal]);

  // Manual reconnect
  const reconnect = useCallback(() => {
    clearReconnectTimer();
    releaseClient();

    attemptsRef.current = 0;
    authErrorRef.current = false;

    setIsConnected(false);
    setIsConnecting(false);
    setStompClient(null);
    setStatus(CONNECTION_STATUS.RECONNECTING);

    reconnectTimer.current = setTimeout(() => {
      reconnectTimer.current = null;

      if (mountedRef.current && authenticatedRef.current) {
        connectInternal();
      }
    }, 500);
  }, [clearReconnectTimer, releaseClient, connectInternal]);

  // Mount and unmount
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      clearReconnectTimer();
      releaseClient();
    };
  }, [clearReconnectTimer, releaseClient]);

  // Handle authentication changes
  useEffect(() => {
    authErrorRef.current = false;
    attemptsRef.current = 0;

    if (!isAuthenticated) {
      disconnect();
      return undefined;
    }

    const timer = setTimeout(() => {
      if (mountedRef.current) {
        connectInternal();
      }
    }, 1500);

    return () => {
      clearTimeout(timer);
    };
  }, [isAuthenticated, connectInternal, disconnect]);

  // Send message
  const sendMessage = useCallback((destination, body) => {
    const client = clientRef.current;

    if (
      !client?.connected ||
      typeof destination !== "string" ||
      !destination.trim()
    ) {
      return false;
    }

    try {
      const path = destination.startsWith("/")
        ? destination
        : `/${destination}`;

      const finalDestination = path.startsWith("/app/")
        ? path
        : `/app${path}`;

      client.publish({
        destination: finalDestination,
        body: JSON.stringify(body ?? {}),
      });

      return true;
    } catch (error) {
      console.error("[WS] Send message failed:", error);
      return false;
    }
  }, []);

  // Subscribe
  const subscribe = useCallback((topic, callback) => {
    const client = clientRef.current;

    if (
      !client?.connected ||
      typeof topic !== "string" ||
      typeof callback !== "function"
    ) {
      return null;
    }

    try {
      const subscription = client.subscribe(topic, (message) => {
        try {
          callback(parseBody(message.body), message);
        } catch (error) {
          console.error(
            `[WS] Handler error for ${topic}:`,
            error
          );
        }
      });

      subsRef.current.add(subscription);

      return {
        id: subscription.id,

        unsubscribe: () => {
          subsRef.current.delete(subscription);

          try {
            subscription.unsubscribe();
          } catch {
            // Already unsubscribed
          }
        },
      };
    } catch (error) {
      console.error(
        `[WS] Subscribe failed for ${topic}:`,
        error
      );

      return null;
    }
  }, []);

  // Context value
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
      subscribe,
    }),
    [
      isConnected,
      isConnecting,
      status,
      stompClient,
      connect,
      disconnect,
      reconnect,
      sendMessage,
      subscribe,
    ]
  );

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
};

export default WebSocketProvider;
