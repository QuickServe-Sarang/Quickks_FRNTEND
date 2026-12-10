
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";

import { Client } from "@stomp/stompjs";

// ==========================================
// WEBSOCKET CONTEXT
// ==========================================

const WebSocketContext = createContext(null);

export const useWebSocket = () => {
  const context = useContext(WebSocketContext);

  if (!context) {
    throw new Error(
      "useWebSocket must be inside WebSocketProvider"
    );
  }

  return context;
};

// ==========================================
// TOKEN MANAGEMENT
// ==========================================

const getToken = () => {
  try {
    return (
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token") ||
      localStorage.getItem("quickks_token") ||
      null
    );
  } catch (error) {
    console.error("[STOMP] Token error:", error);
    return null;
  }
};

// ==========================================
// WEBSOCKET URL
// ==========================================

const getWsUrl = () => {
  const envUrl =
    import.meta.env.VITE_WS_URL ||
    import.meta.env.VITE_API_WS_URL;

  if (envUrl) {
    return envUrl
      .trim()
      .replace(/^http/i, "ws")
      .replace(/\/+$/, "")
      .replace(/\/quickks\/ws$/, "/ws");
  }

  const apiUrl =
    import.meta.env.VITE_API_BASE_URL ||
    "https://api.quickks.in";

  const base = apiUrl
    .replace(/^http/i, "ws")
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/, "")
    .replace(/\/api$/, "")
    .replace(/\/quickks$/, "");

  return `${base}/ws`;
};

// ==========================================
// WEBSOCKET PROVIDER
// ==========================================

export const WebSocketProvider = ({ children }) => {
  const [status, setStatus] = useState("disconnected");
  const [isConnected, setIsConnected] = useState(false);

  const clientRef = useRef(null);
  const subsRef = useRef([]);

  const reconnectRef = useRef(0);
  const timerRef = useRef(null);

  const manualCloseRef = useRef(false);
  const enabledRef = useRef(true);

  const connectInternalRef = useRef(null);

  // ========================================
  // CLEAR RECONNECT TIMER
  // ========================================

  const clearReconnectTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // ========================================
  // CLEAR SUBSCRIPTIONS
  // ========================================

  const clearSubs = useCallback(() => {
    subsRef.current.forEach((subscription) => {
      try {
        subscription.unsubscribe();
      } catch (error) {
        console.warn(
          "[STOMP] Unsubscribe error:",
          error
        );
      }
    });

    subsRef.current = [];
  }, []);

  // ========================================
  // RECONNECT HANDLER
  // ========================================

  const scheduleReconnect = useCallback(() => {
    if (
      manualCloseRef.current ||
      !enabledRef.current
    ) {
      return;
    }

    // Avoid duplicate timers
    if (timerRef.current !== null) {
      return;
    }

    if (reconnectRef.current >= 10) {
      setStatus("failed");
      setIsConnected(false);

      console.error(
        "[STOMP] Maximum reconnect attempts reached"
      );

      return;
    }

    const delay = Math.min(
      1000 * Math.pow(1.5, reconnectRef.current),
      30000
    );

    reconnectRef.current += 1;

    setStatus(
      `reconnecting_${reconnectRef.current}`
    );

    console.log(
      `[STOMP] Next reconnect in ${Math.round(delay)}ms`
    );

    timerRef.current = setTimeout(() => {
      timerRef.current = null;

      if (!manualCloseRef.current) {
        connectInternalRef.current?.();
      }
    }, delay);
  }, []);

  // ========================================
  // INTERNAL CONNECTION
  // ========================================

  const connectInternal = useCallback(() => {
    if (
      manualCloseRef.current ||
      !enabledRef.current
    ) {
      return;
    }

    // Prevent duplicate clients
    if (clientRef.current?.active) {
      return;
    }

    const token = getToken();

    if (!token) {
      setIsConnected(false);
      setStatus("auth_error");

      console.warn(
        "[STOMP] Authentication token missing"
      );

      return;
    }

    const brokerURL = getWsUrl();

    if (!/^wss?:\/\//i.test(brokerURL)) {
      setStatus("error");
      setIsConnected(false);

      console.error(
        "[STOMP] Invalid WebSocket URL:",
        brokerURL
      );

      return;
    }

    console.log(
      "[STOMP] Connecting to:",
      brokerURL
    );

    setStatus("connecting");

    const client = new Client({
      brokerURL,

      connectHeaders: {
        Authorization: `Bearer ${token}`,

        "X-Client-Id":
          `web_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 7)}`,
      },

      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      // Manual reconnect management
      reconnectDelay: 0,

      connectionTimeout: 15000,

      debug: (message) => {
        if (
          import.meta.env.VITE_ENABLE_DEBUG_LOGS === "true"
        ) {
          console.log("[STOMP DEBUG]", message);
        }
      },

      // ====================================
      // CONNECT SUCCESS
      // ====================================

      onConnect: () => {
        if (clientRef.current !== client) {
          return;
        }

        console.log(
          "[STOMP] Connection established"
        );

        setIsConnected(true);
        setStatus("connected");

        reconnectRef.current = 0;

        clearReconnectTimer();
        clearSubs();

        const topics = [
          "/topic/admin/dashboard",
          "/topic/admin/stats",
          "/topic/admin/alerts",
          `/topic/user/${token.slice(-8)}`,
        ];

        topics.forEach((topic) => {
          try {
            const subscription = client.subscribe(
              topic,
              (message) => {
                if (clientRef.current !== client) {
                  return;
                }

                try {
                  const data = JSON.parse(
                    message.body
                  );

                  console.log(
                    `[STOMP ${topic}]`,
                    data
                  );
                } catch {
                  console.log(
                    `[STOMP ${topic}]`,
                    message.body
                  );
                }
              }
            );

            subsRef.current.push(subscription);
          } catch (error) {
            console.error(
              `[STOMP] Subscription failed: ${topic}`,
              error
            );
          }
        });
      },

      // ====================================
      // STOMP SERVER ERROR
      // ====================================

      onStompError: (frame) => {
        if (clientRef.current !== client) {
          return;
        }

        console.error(
          "[STOMP SERVER ERROR]",
          frame.headers,
          frame.body
        );

        const message = (
          frame.headers?.message ||
          frame.body ||
          ""
        ).toLowerCase();

        setIsConnected(false);

        const authError =
          message.includes("auth") ||
          message.includes("jwt") ||
          message.includes("unauthorized") ||
          message.includes("expired");

        if (authError) {
          console.error(
            "[STOMP] Authentication failed"
          );

          manualCloseRef.current = true;

          setStatus("auth_error");

          clearReconnectTimer();
          clearSubs();

          client.deactivate().catch((error) => {
            console.warn(
              "[STOMP] Deactivation error:",
              error
            );
          });
        } else {
          setStatus("error");

          // Close failed client; close handler
          // will schedule the next connection.
          client.deactivate().catch((error) => {
            console.warn(
              "[STOMP] Error cleanup:",
              error
            );
          });
        }
      },

      // ====================================
      // WEBSOCKET CLOSED
      // ====================================

      onWebSocketClose: (event) => {
        if (clientRef.current !== client) {
          return;
        }

        console.warn(
          "[STOMP] WebSocket closed:",
          event?.code,
          event?.reason
        );

        clientRef.current = null;

        clearSubs();

        setIsConnected(false);

        if (manualCloseRef.current) {
          setStatus("disconnected");
          return;
        }

        setStatus("disconnected");

        scheduleReconnect();
      },

      // ====================================
      // WEBSOCKET ERROR
      // ====================================

      onWebSocketError: (event) => {
        if (clientRef.current !== client) {
          return;
        }

        console.error(
          "[STOMP] WebSocket error:",
          event
        );

        setIsConnected(false);
        setStatus("error");
      },
    });

    // Assign client before activation
    clientRef.current = client;

    try {
      client.activate();
    } catch (error) {
      console.error(
        "[STOMP] Activation failed:",
        error
      );

      if (clientRef.current === client) {
        clientRef.current = null;
      }

      setIsConnected(false);
      setStatus("error");

      scheduleReconnect();
    }
  }, [
    clearSubs,
    clearReconnectTimer,
    scheduleReconnect,
  ]);

  // Latest connection callback
  connectInternalRef.current = connectInternal;

  // ========================================
  // CONNECT
  // ========================================

  const connect = useCallback(() => {
    if (!enabledRef.current) {
      return;
    }

    manualCloseRef.current = false;

    reconnectRef.current = 0;

    clearReconnectTimer();

    connectInternalRef.current?.();
  }, [clearReconnectTimer]);

  // ========================================
  // DISCONNECT
  // ========================================

  const disconnect = useCallback(() => {
    manualCloseRef.current = true;

    clearReconnectTimer();

    clearSubs();

    const client = clientRef.current;

    clientRef.current = null;

    if (client) {
      client.deactivate().catch((error) => {
        console.warn(
          "[STOMP] Disconnect error:",
          error
        );
      });
    }

    setIsConnected(false);
    setStatus("disconnected");
  }, [clearSubs, clearReconnectTimer]);

  // ========================================
  // MANUAL RECONNECT
  // ========================================

  const reconnect = useCallback(() => {
    disconnect();

    if (!enabledRef.current) {
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;

      manualCloseRef.current = false;

      reconnectRef.current = 0;

      connectInternalRef.current?.();
    }, 500);
  }, [disconnect]);

  // ========================================
  // SEND MESSAGE
  // ========================================

  const sendMessage = useCallback(
    (destination, body) => {
      const client = clientRef.current;

      if (!client?.connected) {
        console.warn(
          "[STOMP] Cannot send message: disconnected"
        );

        return false;
      }

      if (
        !destination ||
        typeof destination !== "string" ||
        body === undefined
      ) {
        console.error(
          "[STOMP] Invalid message parameters"
        );

        return false;
      }

      try {
        const finalDestination =
          destination.startsWith("/app")
            ? destination
            : `/app${
                destination.startsWith("/")
                  ? destination
                  : `/${destination}`
              }`;

        client.publish({
          destination: finalDestination,
          body: JSON.stringify(body),
        });

        return true;
      } catch (error) {
        console.error(
          "[STOMP] Publish error:",
          error
        );

        return false;
      }
    },
    []
  );

  // ========================================
  // SUBSCRIBE
  // ========================================

  const subscribe = useCallback(
    (topic, callback) => {
      const client = clientRef.current;

      if (!client?.connected) {
        console.warn(
          "[STOMP] Cannot subscribe: disconnected"
        );

        return null;
      }

      if (
        !topic ||
        typeof callback !== "function"
      ) {
        console.error(
          "[STOMP] Invalid subscription parameters"
        );

        return null;
      }

      try {
        const subscription = client.subscribe(
          topic,
          (message) => {
            if (clientRef.current !== client) {
              return;
            }

            try {
              callback(
                JSON.parse(message.body),
                message
              );
            } catch {
              callback(
                message.body,
                message
              );
            }
          }
        );

        subsRef.current.push(subscription);

        return subscription;
      } catch (error) {
        console.error(
          "[STOMP] Subscribe error:",
          error
        );

        return null;
      }
    },
    []
  );

  // ========================================
  // INITIAL CONNECTION + CLEANUP
  // ========================================

  useEffect(() => {
    const enabled =
      import.meta.env.VITE_ENABLE_WEBSOCKET !== "false";

    enabledRef.current = enabled;

    if (!enabled) {
      setStatus("disconnected");

      console.log(
        "[STOMP] WebSocket disabled"
      );

      return;
    }

    manualCloseRef.current = false;

    if (getToken()) {
      connect();
    } else {
      setStatus("auth_error");

      console.log(
        "[STOMP] Waiting for login"
      );
    }

    return () => {
      manualCloseRef.current = true;

      clearReconnectTimer();

      clearSubs();

      const client = clientRef.current;

      clientRef.current = null;

      if (client) {
        client.deactivate().catch((error) => {
          console.warn(
            "[STOMP] Cleanup error:",
            error
          );
        });
      }

      setIsConnected(false);
    };
  }, [
    connect,
    clearSubs,
    clearReconnectTimer,
  ]);

  // ========================================
  // TOKEN CHANGE LISTENER
  // ========================================

  useEffect(() => {
    const handleAuthChange = () => {
      if (!enabledRef.current) {
        return;
      }

      const token = getToken();

      if (token) {
        console.log(
          "[STOMP] Authentication updated"
        );

        reconnect();
      } else {
        console.log(
          "[STOMP] Authentication removed"
        );

        disconnect();

        setStatus("auth_error");
      }
    };

    const handleStorage = (event) => {
      if (
        event.key === "token" ||
        event.key === "accessToken" ||
        event.key === "quickks_token" ||
        event.key === null
      ) {
        handleAuthChange();
      }
    };

    window.addEventListener(
      "storage",
      handleStorage
    );

    window.addEventListener(
      "quickks:auth-changed",
      handleAuthChange
    );

    return () => {
      window.removeEventListener(
        "storage",
        handleStorage
      );

      window.removeEventListener(
        "quickks:auth-changed",
        handleAuthChange
      );
    };
  }, [reconnect, disconnect]);

  // ========================================
  // CONTEXT VALUE
  // ========================================

  const value = useMemo(
    () => ({
      isConnected,

      connectionStatus: status,

      isReady:
        isConnected && status === "connected",

      connect,
      disconnect,
      reconnect,

      sendMessage,
      subscribe,

      stompClient: clientRef.current,
    }),
    [
      isConnected,
      status,
      connect,
      disconnect,
      reconnect,
      sendMessage,
      subscribe,
    ]
  );

  // ========================================
  // PROVIDER
  // ========================================

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
};

export default WebSocketProvider;
