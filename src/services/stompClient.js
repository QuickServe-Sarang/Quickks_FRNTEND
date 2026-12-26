<<<<<<< HEAD

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";

=======
// v56 HYBRID PROD - Native WS + SockJS Fallback - High IQ Fix
import React, { createContext, useContext, useEffect, useRef, useState, useCallback, useMemo } from "react";
import SockJS from "sockjs-client";
>>>>>>> b4b4bf8 (fix(admin): show approve and reject actions for pending providers)
import { Client } from "@stomp/stompjs";
import { useAuth } from "./AuthContext";
import tokenManager from "../utils/tokenManager";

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

<<<<<<< HEAD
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
=======
const getToken = () => tokenManager.getAccessToken() || localStorage.getItem("accessToken") || localStorage.getItem("token") || localStorage.getItem("quickks_token") || null;

// ✅ FIX 1: https:// -> wss://, http:// -> ws://, /ws nehmi add
const cleanBase = () => {
  const raw = import.meta.env.VITE_WS_URL || import.meta.env.VITE_API_WS_URL || import.meta.env.VITE_API_BASE_URL || "https://api.quickks.in";
  return raw.replace(/\/+$/, "").replace(/\/quickks\/ws$/, "").replace(/\/ws$/, "").replace(/\/api\/v1$/, "").replace(/\/api$/, "");
>>>>>>> b4b4bf8 (fix(admin): show approve and reject actions for pending providers)
};
const getNativeUrl = () => cleanBase().replace(/^https:/, "wss:").replace(/^http:/, "ws:") + "/ws";
const getSockUrl = () => cleanBase() + "/ws";

// ==========================================
// WEBSOCKET PROVIDER
// ==========================================

export const WebSocketProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [status, setStatus] = useState("disconnected");
  const [isConnected, setIsConnected] = useState(false);
<<<<<<< HEAD

=======
  const [stompClient, setStompClient] = useState(null); // ✅ FIX 2: useState, useRef nahi
>>>>>>> b4b4bf8 (fix(admin): show approve and reject actions for pending providers)
  const clientRef = useRef(null);
  const subsRef = useRef([]);

  const reconnectRef = useRef(0);
  const timerRef = useRef(null);

  const manualCloseRef = useRef(false);
<<<<<<< HEAD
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
=======
  const statusRef = useRef("disconnected");
  const authRef = useRef(isAuthenticated);
  authRef.current = isAuthenticated;

  const setStatusBoth = (s) => { statusRef.current = s; setStatus(s); };

  const clearSubs = useCallback(() => {
    subsRef.current.forEach((s) => { try { s.unsubscribe(); } catch {} });
    subsRef.current = [];
  }, []);

  const disconnect = useCallback(() => {
    manualCloseRef.current = true;
    if (timerRef.current) clearTimeout(timerRef.current);
    clearSubs();
    try { clientRef.current?.deactivate(); } catch {}
    clientRef.current = null;
    setStompClient(null);
    setIsConnected(false);
    setStatusBoth("disconnected");
  }, [clearSubs]);
>>>>>>> b4b4bf8 (fix(admin): show approve and reject actions for pending providers)

  // ========================================
  // INTERNAL CONNECTION
  // ========================================

  const connectInternal = useCallback(() => {
<<<<<<< HEAD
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
=======
    if (clientRef.current?.active) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!authRef.current) { setStatusBoth("auth_error"); return; }

    const token = getToken();
    if (!token) { setStatusBoth("auth_error"); return; }

    manualCloseRef.current = false;
    setStatusBoth(reconnectRef.current > 0 ? "reconnecting" : "connecting");
    const sockUrl = getSockUrl();
    console.log(`[WS] Connecting ${sockUrl}`);

    const client = new Client({
     
      webSocketFactory: () => new SockJS(sockUrl, null, { transports: ["websocket", "xhr-streaming", "xhr-polling"] }),
     ]
      brokerURL: getNativeUrl(),
      connectHeaders: { Authorization: `Bearer ${token}`, token },
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      reconnectDelay: 0,
      debug: () => {},
      onConnect: () => {
        reconnectRef.current = 0;
        setIsConnected(true);
        setStatusBoth("connected");
        setStompClient(client);
        console.log("✅ WS CONNECTED");
      },
      onStompError: (frame) => {
        const msg = (frame.headers?.message || frame.body || "").toLowerCase();
        setIsConnected(false);
        if (msg.includes("auth") || msg.includes("jwt") || msg.includes("unauthorized") || msg.includes("expired")) {
          setStatusBoth("auth_error");
          manualCloseRef.current = true;
          return;
>>>>>>> b4b4bf8 (fix(admin): show approve and reject actions for pending providers)
        }
        // ✅ FIX: Fakt ithech reconnect - onWebSocketClose madhe nahi, double timer nako
        if (reconnectRef.current < 10) {
          const delay = Math.min(1000 * Math.pow(1.5, reconnectRef.current), 30000);
          reconnectRef.current += 1;
          setStatusBoth("reconnecting");
          timerRef.current = setTimeout(() => connectInternal(), delay);
        } else setStatusBoth("failed");
      },
<<<<<<< HEAD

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
=======
      onWebSocketClose: () => {
        if (manualCloseRef.current) return;
>>>>>>> b4b4bf8 (fix(admin): show approve and reject actions for pending providers)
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
<<<<<<< HEAD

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
=======
        setStompClient(null);
        if (statusRef.current === "auth_error") return;
        if (!authRef.current) { setStatusBoth("disconnected"); return; }
        if (reconnectRef.current < 10) {
          const delay = Math.min(1000 * Math.pow(1.5, reconnectRef.current), 30000);
          reconnectRef.current += 1;
          setStatusBoth("reconnecting");
          timerRef.current = setTimeout(() => connectInternal(), delay);
        } else setStatusBoth("failed");
      },
    });

    clientRef.current = client;
    client.activate();
  }, [clearSubs]);

  const connect = useCallback(() => { manualCloseRef.current = false; reconnectRef.current = 0; connectInternal(); }, [connectInternal]);
  const reconnect = useCallback(() => { disconnect(); setTimeout(() => { manualCloseRef.current = false; reconnectRef.current = 0; connectInternal(); }, 500); }, [disconnect, connectInternal]);

  // ✅ FIX 3: isAuthenticated badalla ki connect/disconnect honar - fakt 1 da nahi
  useEffect(() => {
    if (import.meta.env.VITE_ENABLE_WEBSOCKET === "false") return;
    if (isAuthenticated) {
      const t = setTimeout(() => connectInternal(), 1000);
      return () => clearTimeout(t);
    } else {
      disconnect();
    }
  }, [isAuthenticated, connectInternal, disconnect]);

  // ✅ FIX: unload nako, pagehide vapr - Permissions Violation janar
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") { /* WS thevaycha, disconnect nako */ } };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const sendMessage = useCallback((dest, body) => {
    if (!clientRef.current?.connected) return false;
    try { clientRef.current.publish({ destination: dest.startsWith("/app") ? dest : `/app${dest.startsWith("/") ? dest : `/${dest}`}`, body: JSON.stringify(body) }); return true; } catch { return false; }
  }, []);

  const subscribe = useCallback((topic, callback) => {
    if (!clientRef.current?.connected) return null;
    try {
      const sub = clientRef.current.subscribe(topic, (msg) => { try { callback(JSON.parse(msg.body), msg); } catch { callback(msg.body, msg); } });
      subsRef.current.push(sub);
      return sub;
    } catch { return null; }
  }, []);

  const value = useMemo(() => ({
    isConnected, connectionStatus: status, isReady: isConnected && status === "connected",
    connect, disconnect, reconnect, sendMessage, subscribe, stompClient,
  }), [isConnected, status, connect, disconnect, reconnect, sendMessage, subscribe, stompClient]);
>>>>>>> b4b4bf8 (fix(admin): show approve and reject actions for pending providers)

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
