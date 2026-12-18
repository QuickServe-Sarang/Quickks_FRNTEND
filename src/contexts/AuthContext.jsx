
// src/contexts/AuthContext.jsx
// v14.0 - Provider Verification + Login Compatibility + Auth Refresh

import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";

import api, { TokenManager, checkHealth } from "../api/api";

export const AUTH_EVENTS = {
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
  REGISTER: "REGISTER",
  TOKEN_REFRESH: "TOKEN_REFRESH",
  TOKEN_EXPIRED: "TOKEN_EXPIRED",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  PROFILE_UPDATE: "PROFILE_UPDATE",
};

const SESSION_TIMEOUT = 30 * 60 * 1000;
const INACTIVITY_WARNING = 5 * 60 * 1000;
const TOKEN_REFRESH_BUFFER = 5 * 60 * 1000;
const HEALTH_CHECK_INTERVAL = 60000;

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return ctx;
};

// ---------------- SAFE HELPERS ----------------

const safeParseJSON = (str) => {
  try {
    if (
      !str ||
      str === "undefined" ||
      str === "null" ||
      str === ""
    ) {
      return null;
    }

    return JSON.parse(str);
  } catch {
    return null;
  }
};

const safeDecodeToken = (token) => {
  try {
    if (
      !token ||
      typeof token !== "string" ||
      token.split(".").length !== 3
    ) {
      return null;
    }

    const base64Url = token.split(".")[1];

    let base64 = base64Url
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    while (base64.length % 4) {
      base64 += "=";
    }

    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map(
          (c) =>
            "%" +
            ("00" + c.charCodeAt(0).toString(16)).slice(-2)
        )
        .join("")
    );

    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

const isTokenValid = (token) => {
  if (!token) return false;

  const decoded = safeDecodeToken(token);

  return decoded?.exp
    ? Date.now() < decoded.exp * 1000 - 60000
    : false;
};

const getTokenExpiryTime = (token) => {
  const decoded = safeDecodeToken(token);

  return decoded?.exp ? decoded.exp * 1000 : null;
};

const unwrapApiData = (response) => {
  const body = response?.data ?? {};

  if (body.data && typeof body.data === "object") {
    return body.data;
  }

  if (body.auth && typeof body.auth === "object") {
    return body.auth;
  }

  return body;
};

const safeGetStorage = (fn, fallback = null) => {
  try {
    const value = fn();

    if (value === "undefined" || value === "") {
      return fallback;
    }

    return value ?? fallback;
  } catch {
    return fallback;
  }
};

// Normalize role names
const normalizeRole = (role) => {
  return String(role || "CUSTOMER")
    .toUpperCase()
    .replace(/^ROLE_/, "");
};

// Build a consistent user object.
// Supports both flat backend responses and nested user objects.
const buildAuthUser = (payload, fallback = {}) => {
  const profile = payload?.user || payload || {};

  const decoded = safeDecodeToken(
    payload?.accessToken || payload?.token
  );

  const verified =
    profile.verified ??
    profile.isVerified ??
    payload?.verified ??
    payload?.isVerified ??
    fallback.verified ??
    fallback.isVerified ??
    decoded?.verified ??
    decoded?.isVerified;

  return {
    ...fallback,
    ...profile,

    id:
      profile.userId ??
      profile.id ??
      payload?.userId ??
      payload?.id ??
      fallback.id ??
      decoded?.userId,

    name:
      profile.fullName ||
      profile.name ||
      fallback.name ||
      "User",

    email:
      profile.email ||
      payload?.email ||
      fallback.email ||
      decoded?.sub ||
      "",

    phone:
      profile.phone ||
      profile.phoneNumber ||
      fallback.phone ||
      "",

    role: normalizeRole(
      profile.role ||
      payload?.role ||
      fallback.role ||
      decoded?.role
    ),

    verified,

    isVerified:
      profile.isVerified ??
      profile.verified ??
      payload?.isVerified ??
      payload?.verified ??
      fallback.isVerified ??
      fallback.verified ??
      decoded?.isVerified ??
      decoded?.verified,

    avatar:
      profile.avatar ||
      profile.profileImageUrl ||
      fallback.avatar ||
      null,

    permissions:
      profile.permissions ||
      payload?.permissions ||
      fallback.permissions ||
      [],
  };
};

// ---------------- AUTH PROVIDER ----------------

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [refreshToken, setRefreshToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [error, setError] = useState(null);
  const [sessionExpiry, setSessionExpiry] = useState(null);
  const [connectionStatus, setConnectionStatus] =
    useState("checking");
  const [permissions, setPermissions] = useState([]);
  const [twoFactorRequired, setTwoFactorRequired] =
    useState(false);
  const [twoFactorToken, setTwoFactorToken] = useState(null);
  const [initialized, setInitialized] = useState(false);

  const sessionTimerRef = useRef(null);
  const inactivityTimerRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const healthCheckTimerRef = useRef(null);
  const mountedRef = useRef(true);

  // ---------------- MOUNT ----------------

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // ---------------- TIMERS ----------------

  const clearAllTimers = useCallback(() => {
    if (sessionTimerRef.current) {
      clearTimeout(sessionTimerRef.current);
    }

    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }

    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }

    if (healthCheckTimerRef.current) {
      clearInterval(healthCheckTimerRef.current);
    }
  }, []);

  // ---------------- TOKEN MANAGEMENT ----------------

  const clearTokens = useCallback(() => {
    if (!mountedRef.current) return;

    safeGetStorage(() => TokenManager.removeTokens());

    setToken(null);
    setRefreshToken(null);
  }, []);

  const updateTokens = useCallback(
    (newToken, newRefreshToken) => {
      if (!mountedRef.current) return;

      safeGetStorage(() =>
        TokenManager.setTokens(newToken, newRefreshToken)
      );

      if (newToken) {
        setToken(newToken);
      }

      if (newRefreshToken) {
        setRefreshToken(newRefreshToken);
      }
    },
    []
  );

  // ---------------- LOGOUT ----------------

  const logout = useCallback(
    async (silent = false) => {
      try {
        if (
          !silent &&
          token &&
          typeof window !== "undefined"
        ) {
          await api.post("/auth/logout").catch(() => {});
        }
      } finally {
        if (!mountedRef.current) return;

        clearAllTimers();
        clearTokens();

        safeGetStorage(() => TokenManager.removeTokens());

        if (typeof window !== "undefined") {
          localStorage.removeItem("user");
          localStorage.removeItem("quickks_user");
        }

        setUser(null);
        setIsAuthenticated(false);
        setPermissions([]);
        setSessionExpiry(null);
        setTwoFactorRequired(false);
        setTwoFactorToken(null);
        setError(null);

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent(AUTH_EVENTS.LOGOUT)
          );
        }
      }
    },
    [token, clearTokens, clearAllTimers]
  );

  // ---------------- SESSION TIMER ----------------

  const resetSessionTimer = useCallback(() => {
    if (!mountedRef.current || !isAuthenticated) return;

    if (typeof window === "undefined") return;

    if (sessionTimerRef.current) {
      clearTimeout(sessionTimerRef.current);
    }

    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }

    inactivityTimerRef.current = setTimeout(() => {
      if (mountedRef.current && isAuthenticated) {
        setError({
          type: "inactivity_warning",
          message: "Session will expire soon",
        });

        window.dispatchEvent(
          new CustomEvent(AUTH_EVENTS.SESSION_EXPIRED, {
            detail: { warning: true },
          })
        );
      }
    }, SESSION_TIMEOUT - INACTIVITY_WARNING);

    sessionTimerRef.current = setTimeout(async () => {
      if (mountedRef.current && isAuthenticated) {
        await logout(true);
      }
    }, SESSION_TIMEOUT);
  }, [isAuthenticated, logout]);

  // ---------------- REFRESH ACCESS TOKEN ----------------

  const refreshAccessToken = useCallback(async () => {
    const currRefresh =
      refreshToken ||
      safeGetStorage(() => TokenManager.getRefreshToken());

    if (!currRefresh) return false;

    try {
      const res = await api.post("/auth/refresh", {
        refreshToken: currRefresh,
      });

      const payload = unwrapApiData(res);

      const newAccess =
        payload.accessToken || payload.token;

      const newRefresh = payload.refreshToken;

      if (!newAccess) {
        throw new Error("No access token received");
      }

      const userData = buildAuthUser(payload, user || {});

      updateTokens(newAccess, newRefresh);

      safeGetStorage(() =>
        TokenManager.setUser(userData)
      );

      if (mountedRef.current) {
        setUser(userData);
        setIsAuthenticated(true);
        setPermissions(userData.permissions || []);
        setSessionExpiry(getTokenExpiryTime(newAccess));
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(AUTH_EVENTS.TOKEN_REFRESH, {
            detail: { token: newAccess },
          })
        );
      }

      return true;
    } catch (e) {
      if (e.response?.status === 401) {
        await logout(true);
      }

      return false;
    }
  }, [refreshToken, updateTokens, logout, user]);

  // ---------------- INITIALIZE AUTH ----------------

  const initializeAuth = useCallback(async () => {
    if (!mountedRef.current) return;

    setLoading(true);

    try {
      const storedToken = safeGetStorage(() =>
        TokenManager.getAccessToken()
      );

      const storedRefresh = safeGetStorage(() =>
        TokenManager.getRefreshToken()
      );

      const storedUserRaw = safeGetStorage(() =>
        TokenManager.getUserRaw
          ? TokenManager.getUserRaw()
          : typeof localStorage !== "undefined"
            ? localStorage.getItem("quickks_user") ||
              localStorage.getItem("user")
            : null
      );

      const storedUserFromRaw = safeParseJSON(storedUserRaw);

      const storedUser =
        storedUserFromRaw ||
        safeGetStorage(() => TokenManager.getUser());

      if (storedToken && storedUser) {
        if (!isTokenValid(storedToken)) {
          if (storedRefresh) {
            try {
              const res = await api.post("/auth/refresh", {
                refreshToken: storedRefresh,
              });

              const payload = unwrapApiData(res);

              const newAccess =
                payload.accessToken || payload.token;

              if (newAccess) {
                const userData = buildAuthUser(
                  payload,
                  storedUser
                );

                updateTokens(
                  newAccess,
                  payload.refreshToken
                );

                safeGetStorage(() =>
                  TokenManager.setUser(userData)
                );

                if (mountedRef.current) {
                  setUser(userData);
                  setIsAuthenticated(true);
                  setPermissions(userData.permissions || []);
                  setSessionExpiry(
                    getTokenExpiryTime(newAccess)
                  );
                }
              } else {
                clearTokens();
              }
            } catch {
              clearTokens();

              if (mountedRef.current) {
                setUser(null);
                setIsAuthenticated(false);
              }
            }
          } else {
            clearTokens();

            if (mountedRef.current) {
              setUser(null);
              setIsAuthenticated(false);
            }
          }
        } else {
          const userData = buildAuthUser(storedUser);

          updateTokens(storedToken, storedRefresh);

          if (mountedRef.current) {
            setUser(userData);
            setIsAuthenticated(true);
            setPermissions(userData.permissions || []);
            setSessionExpiry(
              getTokenExpiryTime(storedToken)
            );
          }
        }
      } else {
        if (mountedRef.current) {
          setUser(null);
          setIsAuthenticated(false);
        }
      }
    } catch {
      clearTokens();

      if (mountedRef.current) {
        setUser(null);
        setIsAuthenticated(false);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setInitialized(true);
      }
    }
  }, [updateTokens, clearTokens]);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // ---------------- AUTO TOKEN REFRESH ----------------

  useEffect(() => {
    if (!token || !isTokenValid(token)) return;

    const expiry = getTokenExpiryTime(token);

    if (!expiry) return;

    const refreshTime =
      expiry - Date.now() - TOKEN_REFRESH_BUFFER;

    if (refreshTime > 0) {
      refreshTimerRef.current = setTimeout(() => {
        refreshAccessToken();
      }, refreshTime);
    }

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, [token, refreshAccessToken]);

  // ---------------- BACKEND HEALTH CHECK ----------------

  useEffect(() => {
    const check = async () => {
      try {
        const result = await checkHealth();

        if (mountedRef.current) {
          setConnectionStatus(
            result.success ? "connected" : "disconnected"
          );
        }
      } catch {
        if (mountedRef.current) {
          setConnectionStatus("disconnected");
        }
      }
    };

    check();

    healthCheckTimerRef.current = setInterval(
      check,
      HEALTH_CHECK_INTERVAL
    );

    return () => {
      if (healthCheckTimerRef.current) {
        clearInterval(healthCheckTimerRef.current);
      }
    };
  }, []);

  // ---------------- USER ACTIVITY ----------------

  useEffect(() => {
    if (!isAuthenticated || typeof window === "undefined") {
      return;
    }

    const events = [
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    const onAct = () => resetSessionTimer();

    events.forEach((event) =>
      window.addEventListener(event, onAct, {
        passive: true,
      })
    );

    resetSessionTimer();

    return () => {
      events.forEach((event) =>
        window.removeEventListener(event, onAct)
      );
    };
  }, [isAuthenticated, resetSessionTimer]);

  // ---------------- LOGIN ----------------
  // Supports:
  // login({ email, password })
  // login(email, password)

  const login = useCallback(
    async (credentials, password) => {
      setError(null);
      setTwoFactorRequired(false);
      setTwoFactorToken(null);

      try {
        const requestData =
          typeof credentials === "object" && credentials !== null
            ? credentials
            : {
                email: credentials,
                password,
              };

        const res = await api.post(
          "/auth/login",
          requestData
        );

        const payload = unwrapApiData(res);

        // Handle two-factor before checking access token.
        if (payload.requiresTwoFactor) {
          setTwoFactorRequired(true);
          setTwoFactorToken(payload.twoFactorToken);

          return {
            success: true,
            requiresTwoFactor: true,
            twoFactorToken: payload.twoFactorToken,
          };
        }

        const accessToken =
          payload.accessToken || payload.token;

        const newRefresh = payload.refreshToken;

        if (!accessToken) {
          throw new Error("No access token received");
        }

        const decoded = safeDecodeToken(accessToken);

        const userObj = buildAuthUser(
          payload,
          {
            email:
              requestData.email ||
              requestData.phone ||
              decoded?.sub,
          }
        );

        updateTokens(accessToken, newRefresh);

        safeGetStorage(() =>
          TokenManager.setUser(userObj)
        );

        if (mountedRef.current) {
          setUser(userObj);
          setIsAuthenticated(true);
          setPermissions(userObj.permissions || []);
          setSessionExpiry(
            getTokenExpiryTime(accessToken)
          );
        }

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent(AUTH_EVENTS.LOGIN, {
              detail: { user: userObj },
            })
          );
        }

        return {
          success: true,
          user: userObj,
          data: userObj,
        };
      } catch (e) {
        let message = "Login failed";

        if (
          e.response?.data?.error === "INVALID_CREDENTIALS"
        ) {
          message = "Invalid email or password";
        } else if (e.response?.data?.message) {
          message = e.response.data.message;
        } else if (e.code === "ERR_NETWORK") {
          message =
            "Cannot connect to server. Check API connection and CORS.";
        } else if (e.message) {
          message = e.message;
        }

        setError({
          type: "login_failed",
          message,
        });

        return {
          success: false,
          error: message,
        };
      }
    },
    [updateTokens]
  );

  // ---------------- REFRESH USER PROFILE ----------------
  // Requires backend GET /auth/me endpoint.

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get("/auth/me");

      const payload = unwrapApiData(res);

      const updatedUser = buildAuthUser(
        payload,
        user || {}
      );

      if (!updatedUser.id && !updatedUser.email) {
        throw new Error("Invalid user profile response");
      }

      safeGetStorage(() =>
        TokenManager.setUser(updatedUser)
      );

      if (mountedRef.current) {
        setUser(updatedUser);
        setPermissions(updatedUser.permissions || []);
        setIsAuthenticated(true);
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(AUTH_EVENTS.PROFILE_UPDATE, {
            detail: { user: updatedUser },
          })
        );
      }

      return {
        success: true,
        user: updatedUser,
        data: updatedUser,
      };
    } catch (e) {
      return {
        success: false,
        error:
          e.response?.data?.message ||
          e.message ||
          "Unable to refresh user profile",
      };
    }
  }, [user]);

  // ---------------- REGISTER ----------------

  const register = useCallback(async (userData) => {
    setError(null);

    try {
      if (!userData.otp) {
        await api.post(
          "/auth/send-otp",
          null,
          {
            params: {
              email: userData.email,
            },
          }
        );

        return {
          success: true,
          requiresOtp: true,
          message: "OTP sent",
        };
      }

      const requestData = {
        name: userData.name,
        email: userData.email,
        password: userData.password,
        phoneNumber: userData.phoneNumber,
        role: userData.role || "CUSTOMER",
      };

      const res = await api.post(
        "/auth/register",
        requestData,
        {
          params: {
            otp: userData.otp,
          },
        }
      );

      const payload = unwrapApiData(res);

      return {
        success: true,
        message: res.data?.message || "Registered",
        data: payload,
      };
    } catch (e) {
      const message =
        e.response?.data?.message ||
        "Registration failed";

      setError({
        type: "registration_failed",
        message,
      });

      return {
        success: false,
        error: message,
      };
    }
  }, []);

  // ---------------- FORGOT PASSWORD ----------------

  const forgotPassword = useCallback(async (email) => {
    try {
      await api.post("/auth/forgot-password", {
        email,
      });

      return {
        success: true,
        message: "If account exists, email sent",
      };
    } catch {
      return {
        success: true,
        message: "If account exists, email sent",
      };
    }
  }, []);

  // ---------------- RESET PASSWORD ----------------

  const resetPassword = useCallback(
    async (email, otp, newPassword) => {
      try {
        const res = await api.post(
          "/auth/reset-password",
          {
            email,
            password: newPassword,
          },
          {
            params: { otp },
          }
        );

        return {
          success: true,
          message:
            res.data?.message || "Password updated",
        };
      } catch (e) {
        return {
          success: false,
          error:
            e.response?.data?.message ||
            "Reset failed",
        };
      }
    },
    []
  );

  // ---------------- TWO FACTOR VERIFICATION ----------------

  const verifyTwoFactor = useCallback(
    async (otp, tokenParam) => {
      const currentTwoFactorToken =
        tokenParam || twoFactorToken;

      if (!currentTwoFactorToken) {
        return {
          success: false,
          error: "Invalid session",
        };
      }

      try {
        const res = await api.post(
          "/auth/verify-otp",
          {
            otp,
            twoFactorToken: currentTwoFactorToken,
          }
        );

        const payload = unwrapApiData(res);

        const access =
          payload.accessToken || payload.token;

        const refresh = payload.refreshToken;

        if (!access) {
          throw new Error("No access token received");
        }

        const userObj = buildAuthUser(payload);

        updateTokens(access, refresh);

        safeGetStorage(() =>
          TokenManager.setUser(userObj)
        );

        if (mountedRef.current) {
          setUser(userObj);
          setIsAuthenticated(true);
          setPermissions(userObj.permissions || []);
          setSessionExpiry(getTokenExpiryTime(access));
          setTwoFactorRequired(false);
          setTwoFactorToken(null);
        }

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent(AUTH_EVENTS.LOGIN, {
              detail: { user: userObj },
            })
          );
        }

        return {
          success: true,
          user: userObj,
          data: userObj,
        };
      } catch (e) {
        return {
          success: false,
          error:
            e.response?.data?.message ||
            e.message ||
            "Invalid code",
        };
      }
    },
    [twoFactorToken, updateTokens]
  );

  // ---------------- ROLE AND PERMISSIONS ----------------

  const hasRole = useCallback(
    (role) => {
      if (!isAuthenticated || !user) return false;

      const currentRole = normalizeRole(user.role);
      const requestedRole = normalizeRole(role);

      if (currentRole === "SUPER_ADMIN") {
        return true;
      }

      return currentRole === requestedRole;
    },
    [isAuthenticated, user]
  );

  const hasPermission = useCallback(
    (permission) => {
      if (!isAuthenticated) return false;

      const currentRole = normalizeRole(user?.role);

      if (
        currentRole === "SUPER_ADMIN" ||
        currentRole === "ADMIN"
      ) {
        return true;
      }

      return permissions.includes(permission);
    },
    [isAuthenticated, user, permissions]
  );

  // ---------------- CONTEXT VALUE ----------------

  const value = useMemo(
    () => ({
      user,
      token,
      refreshToken,
      loading,
      isAuthenticated,
      error,
      connectionStatus,
      sessionExpiry,
      permissions,
      twoFactorRequired,
      twoFactorToken,
      initialized,

      login,
      logout,
      register,
      verifyTwoFactor,
      forgotPassword,
      resetPassword,
      refreshAccessToken,
      refreshUser,

      isTokenValid: () => isTokenValid(token),

      hasRole,
      hasPermission,

      isAdmin: () =>
        hasRole("ADMIN") || hasRole("SUPER_ADMIN"),

      isProvider: () =>
        hasRole("PROVIDER") ||
        hasRole("SERVICE_PROVIDER"),

      isCustomer: () => hasRole("CUSTOMER"),
    }),
    [
      user,
      token,
      refreshToken,
      loading,
      isAuthenticated,
      error,
      connectionStatus,
      sessionExpiry,
      permissions,
      twoFactorRequired,
      twoFactorToken,
      initialized,
      login,
      logout,
      register,
      verifyTwoFactor,
      forgotPassword,
      resetPassword,
      refreshAccessToken,
      refreshUser,
      hasRole,
      hasPermission,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
