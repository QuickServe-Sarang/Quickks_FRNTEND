
import axios from "axios";

/* =====================================================
   ENVIRONMENT & API URL CONFIGURATION
===================================================== */

const isBrowser = typeof window !== "undefined";
const env = import.meta.env || {};

const clean = (v) => {
  if (v === null || v === undefined) return "";

  return String(v)
    .trim()
    .replace(/^"+|"+$/g, "")
    .replace(/^'+|'+$/g, "")
    .replace(/\s+/g, "")
    .replace(/\/+$/, "");
};

const dedupApiV1 = (url) => {
  if (!url) return url;

  return url
    .replace(/(\/api\/v1)(\/api\/v1)+/gi, "/api/v1")
    .replace(/\/api\/v1\/api\/v1/gi, "/api/v1")
    .replace(/\/quickks\/api\/v1\/api\/v1/gi, "/api/v1")
    .replace(/\/quickks\/api\/v1/gi, "/api/v1");
};

const RAW_API_RAW = clean(
  env.VITE_API_BASE_URL || "https://api.quickks.in"
);

const RAW_API_DEDUPED = dedupApiV1(RAW_API_RAW);

const normalizeApiBase = (raw) => {
  if (!raw) {
    return "https://api.quickks.in/api/v1";
  }

  let url = raw.replace(/\/+$/, "");

  url = url
    .replace(/\/quickks$/i, "")
    .replace(/\/quickks\/api\/v1$/i, "/api/v1");

  if (!/\/api\/v1$/i.test(url)) {
    url = `${url}/api/v1`;
  }

  return dedupApiV1(url);
};

export const API_BASE_URL = normalizeApiBase(RAW_API_DEDUPED);

export const API_ORIGIN =
  API_BASE_URL
    .replace(/\/api\/v1\/?$/i, "")
    .replace(/\/+$/, "") || "https://api.quickks.in";

export const WS_URL =
  clean(env.VITE_WS_URL) || `${API_ORIGIN}/ws`;

export const SOCKJS_BASE = API_ORIGIN;


/* =====================================================
   LOCAL STORAGE KEYS
===================================================== */

const KEYS = {
  ACCESS: "accessToken",
  REFRESH: "refreshToken",
  USER: "user",

  LEGACY_A: "quickks_access",
  LEGACY_R: "quickks_refresh",
  LEGACY_U: "quickks_user",

  LEGACY_TOKEN: "quickks_token",
  LEGACY_TOKEN2: "token",
};


/* =====================================================
   SAFE LOCAL STORAGE HELPERS
===================================================== */

const safeGet = (key) => {
  try {
    return isBrowser ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
};

const safeSet = (key, value) => {
  try {
    if (!isBrowser) return;

    if (value) {
      localStorage.setItem(key, String(value));
    } else {
      localStorage.removeItem(key);
    }
  } catch {}
};

const safeRemove = (...keys) => {
  try {
    keys.forEach((key) => {
      if (isBrowser) {
        localStorage.removeItem(key);
      }
    });
  } catch {}
};


/* =====================================================
   USER SANITIZATION
===================================================== */

const sanitizeUser = (user) => {
  if (!user || typeof user !== "object") {
    return null;
  }

  const allowed = [
    "id",
    "email",
    "fullName",
    "name",
    "firstName",
    "lastName",
    "role",
    "authorities",
    "verified",
    "avatar",
    "phone",
    "enabled",
    "isVerified",

    // Admin user status fields
    "status",
    "isActive",
  ];

  const output = {};

  for (const key of allowed) {
    if (user[key] !== undefined) {
      output[key] = user[key];
    }
  }

  return Object.keys(output).length ? output : null;
};


/* =====================================================
   TOKEN MANAGER
===================================================== */

export const TokenManager = {
  getAccessToken: () => {
    const token =
      safeGet(KEYS.ACCESS) ||
      safeGet(KEYS.LEGACY_A) ||
      safeGet(KEYS.LEGACY_TOKEN) ||
      safeGet(KEYS.LEGACY_TOKEN2);

    if (!token || token.length < 20) {
      return null;
    }

    return token;
  },

  getRefreshToken: () => {
    const token =
      safeGet(KEYS.REFRESH) ||
      safeGet(KEYS.LEGACY_R);

    if (!token || token.length < 20) {
      return null;
    }

    return token;
  },

  getUser: () => {
    try {
      const raw =
        safeGet(KEYS.USER) ||
        safeGet(KEYS.LEGACY_U);

      if (
        !raw ||
        raw === "undefined" ||
        raw === "null"
      ) {
        return null;
      }

      const parsed = JSON.parse(raw);

      return sanitizeUser(parsed) || parsed;
    } catch {
      safeRemove(KEYS.USER, KEYS.LEGACY_U);
      return null;
    }
  },

  setTokens: (accessToken, refreshToken) => {
    if (
      accessToken &&
      typeof accessToken === "string" &&
      accessToken.length > 20
    ) {
      safeSet(KEYS.ACCESS, accessToken);
      safeSet(KEYS.LEGACY_A, accessToken);
      safeSet(KEYS.LEGACY_TOKEN, accessToken);
    }

    if (
      refreshToken &&
      typeof refreshToken === "string" &&
      refreshToken.length > 20
    ) {
      safeSet(KEYS.REFRESH, refreshToken);
      safeSet(KEYS.LEGACY_R, refreshToken);
    }
  },

  setUser: (user) => {
    const sanitized = sanitizeUser(user);

    if (!sanitized) return;

    try {
      const value = JSON.stringify(sanitized);

      safeSet(KEYS.USER, value);
      safeSet(KEYS.LEGACY_U, value);
    } catch {}
  },

  removeTokens: () =>
    safeRemove(
      KEYS.ACCESS,
      KEYS.REFRESH,
      KEYS.USER,
      KEYS.LEGACY_A,
      KEYS.LEGACY_R,
      KEYS.LEGACY_U,
      KEYS.LEGACY_TOKEN,
      KEYS.LEGACY_TOKEN2
    ),

  isAuthenticated: () =>
    !!TokenManager.getAccessToken(),

  hasRole: (role) => {
    const user = TokenManager.getUser();

    if (!user) return false;

    const userRole = String(user.role || "")
      .toUpperCase()
      .replace(/^ROLE_/, "");

    const expectedRole = String(role)
      .toUpperCase()
      .replace(/^ROLE_/, "");

    return userRole === expectedRole;
  },
};

export const tokenManager = TokenManager;


/* =====================================================
   JWT EXPIRY CHECK
===================================================== */

const isTokenExpired = (token) => {
  try {
    if (!token || typeof token !== "string") {
      return true;
    }

    const parts = token.split(".");

    if (parts.length !== 3) {
      return true;
    }

    const base64 = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "="
    );

    const payload = JSON.parse(atob(padded));

    if (!payload.exp) {
      return true;
    }

    return payload.exp * 1000 < Date.now() + 5000;
  } catch {
    return true;
  }
};


/* =====================================================
   AXIOS INSTANCE
===================================================== */

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,

  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },

  withCredentials: false,
});


/* =====================================================
   REQUEST INTERCEPTOR
===================================================== */

api.interceptors.request.use(
  (config) => {
    const token = TokenManager.getAccessToken();

    config.headers = config.headers || {};

    if (token && !isTokenExpired(token)) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      delete config.headers.Authorization;
    }

    config.headers["X-Request-ID"] =
      `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    config.headers["X-Client-Version"] = "v80-users-fixed";

    if (config.url) {
      config.url = config.url
        .replace(/^\/api\/v1\//i, "/")
        .replace(/^\/quickks\/api\/v1\//i, "/");

      config.url = dedupApiV1(config.url);
    }

    return config;
  },
  (error) => Promise.reject(error)
);


/* =====================================================
   SHARED TOKEN REFRESH
   Only ONE refresh request at a time.
===================================================== */

let refreshPromise = null;

/**
 * Actual refresh API call.
 * Uses plain axios so it does not trigger the api
 * response interceptor again.
 */
const performTokenRefresh = async () => {
  const refreshTokenValue = TokenManager.getRefreshToken();

  if (!refreshTokenValue) {
    throw new Error("No refresh token available");
  }

  const response = await axios.post(
    `${API_BASE_URL}/auth/refresh`,
    {
      refreshToken: refreshTokenValue,
    },
    {
      timeout: 8000,

      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  const body = response.data?.data || response.data || {};

  const newAccessToken =
    body.accessToken || body.token;

  const newRefreshToken =
    body.refreshToken || refreshTokenValue;

  if (!newAccessToken) {
    throw new Error("Refresh response does not contain access token");
  }

  TokenManager.setTokens(
    newAccessToken,
    newRefreshToken
  );

  if (body.user) {
    TokenManager.setUser(body.user);
  }

  return newAccessToken;
};


/**
 * Shared refresh promise.
 * Every request waits for the same refresh operation.
 */
const getSharedRefresh = () => {
  if (!refreshPromise) {
    refreshPromise = performTokenRefresh().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};


/**
 * Exported refresh function.
 * Used by WebSocket or other frontend components.
 *
 * Returns:
 * - access token when refresh succeeds
 * - null when refresh fails
 */
export const refreshAccessToken = async () => {
  try {
    return await getSharedRefresh();
  } catch {
    return null;
  }
};

export const refreshToken = refreshAccessToken;


/* =====================================================
   LOGIN REDIRECT CONFIGURATION
===================================================== */

const PROTECTED_PREFIXES = [
  "/admin",
  "/customer",
  "/provider",
  "/dashboard",
  "/profile",
  "/bookings",
  "/chat",
];

const shouldRedirectToLogin = () => {
  if (!isBrowser) {
    return false;
  }

  const path = window.location.pathname;

  if (
    path.includes("/login") ||
    path.includes("/register") ||
    path === "/"
  ) {
    return false;
  }

  return PROTECTED_PREFIXES.some((prefix) =>
    path.startsWith(prefix)
  );
};


/* =====================================================
   RESPONSE INTERCEPTOR
   Only ONE response interceptor.
===================================================== */

api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const url = original?.url || "";

    if (!original) {
      return Promise.reject(error);
    }

    const isAuthRequest =
      url.includes("/auth/login") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/register") ||
      url.includes("/auth/send-otp") ||
      url.includes("/auth/verify-otp") ||
      url.includes("/auth/logout") ||
      url.includes("/auth/forgot-password") ||
      url.includes("/auth/reset-password");

    if (
      status !== 401 ||
      original._retry ||
      isAuthRequest
    ) {
      return Promise.reject(error);
    }

    // Prevent the same request from retrying repeatedly.
    original._retry = true;

    try {
      // All simultaneous 401 requests share one refresh call.
      const newAccessToken = await getSharedRefresh();

      if (!newAccessToken) {
        throw new Error("Unable to refresh access token");
      }

      original.headers = original.headers || {};

      original.headers.Authorization =
        `Bearer ${newAccessToken}`;

      // Retry original request with new token.
      return api(original);

    } catch (refreshError) {
      TokenManager.removeTokens();

      if (shouldRedirectToLogin()) {
        window.location.href = "/login?expired=true";
      }

      return Promise.reject(refreshError);
    }
  }
);


/* =====================================================
   RESPONSE DATA HELPERS
===================================================== */

const extractPayload = (response) => {
  if (!response) return null;

  const root = response.data ?? response;

  if (!root) return null;

  if (root.data !== undefined) {
    const inner = root.data;

    if (
      inner &&
      typeof inner === "object" &&
      inner.data !== undefined &&
      !Array.isArray(inner)
    ) {
      if (
        inner.data !== null &&
        typeof inner.data === "object"
      ) {
        return inner.data;
      }
    }

    return inner;
  }

  return root;
};


/* =====================================================
   CHART ARRAY HELPER
===================================================== */

const toChartArray = (payload) => {
  if (payload == null) {
    return [];
  }

  if (Array.isArray(payload)) {
    return payload;
  }

  if (typeof payload === "object") {
    if (Array.isArray(payload.content)) {
      return payload.content;
    }

    if (Array.isArray(payload.items)) {
      return payload.items;
    }

    if (Array.isArray(payload.results)) {
      return payload.results;
    }

    if (Array.isArray(payload.data)) {
      return payload.data;
    }

    const entries = Object.entries(payload);

    if (
      entries.length > 0 &&
      entries.every(
        ([, value]) =>
          typeof value === "number" ||
          typeof value === "string"
      )
    ) {
      return entries.map(([name, value]) => ({
        name,
        label: name,

        value:
          typeof value === "number"
            ? value
            : Number(value) || 0,

        count:
          typeof value === "number"
            ? value
            : Number(value) || 0,
      }));
    }

    if (
      entries.length > 0 &&
      typeof entries[0][1] === "object"
    ) {
      return entries.map(([key, value]) => ({
        name: key,
        ...(typeof value === "object" ? value : { value }),
      }));
    }
  }

  return [];
};


/* =====================================================
   ARRAY / OBJECT / GENERAL UNWRAPPERS
===================================================== */

const unwrapArray = (response) => {
  const payload = extractPayload(response);

  if (payload == null) {
    return [];
  }

  if (Array.isArray(payload)) {
    return payload;
  }

  return toChartArray(payload);
};

const unwrapObject = (response) => {
  const payload = extractPayload(response);

  if (payload == null) {
    return {};
  }

  if (Array.isArray(payload)) {
    return payload[0] || {};
  }

  return payload;
};

const unwrap = (response) => {
  const payload = extractPayload(response);

  return payload ?? [];
};


/* =====================================================
   PAGINATION UNWRAPPER
===================================================== */

const unwrapPaginated = (response) => {
  const payload = extractPayload(response);

  if (!payload) {
    return {
      content: [],
      totalElements: 0,
      totalPages: 0,
    };
  }

  if (Array.isArray(payload)) {
    return {
      content: payload,
      totalElements: payload.length,
      totalPages: 1,
    };
  }

  const content =
    Array.isArray(payload.content)
      ? payload.content
      : Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload.items)
          ? payload.items
          : [];

  return {
    ...payload,

    content,

    totalElements:
      payload.totalElements ??
      payload.total ??
      content.length,

    totalPages:
      payload.totalPages ?? 1,
  };
};


/* =====================================================
   WEBSOCKET CONFIGURATION
===================================================== */

export const wsConfig = {
  getWsUrl: () => WS_URL,

  getSockJSUrl: () => `${SOCKJS_BASE}/ws`,

  getStompUrl: () => `${SOCKJS_BASE}/ws`,

  getNativeUrl: () =>
    `${SOCKJS_BASE.replace(/^http/, "ws")}/ws-native`,
};


/* =====================================================
   HEALTH CHECK
===================================================== */

export const checkHealth = async () => {
  try {
    const response = await api.get("/auth/ping", {
      timeout: 4000,
      validateStatus: () => true,
    });

    return {
      online: response.status < 500,
      status: response.status,
    };

  } catch {
    try {
      const response = await axios.get(
        `${API_ORIGIN}/actuator/health`,
        {
          timeout: 4000,
          validateStatus: () => true,
        }
      );

      return {
        online: response.status < 500,
        status: response.status,
      };

    } catch {
      return {
        online: false,
        status: 0,
      };
    }
  }
};


/* =====================================================
   API ENDPOINTS
===================================================== */

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: "/auth/login",
    REGISTER: "/auth/register",
    SEND_OTP: "/auth/send-otp",
    VERIFY_OTP: "/auth/verify-otp",
    REFRESH: "/auth/refresh",
    ME: "/auth/me",
    PING: "/auth/ping",
    LOGOUT: "/auth/logout",

    FORGOT_PASSWORD: "/auth/forgot-password",
    RESET_PASSWORD: "/auth/reset-password",
  },

  HOME: {
    STATS: "/home/stats",
    FEATURED: "/home/featured-providers",
    ANNOUNCEMENTS: "/announcements",
    POPULAR_SERVICES: "/services/popular",
  },

  DASHBOARD: {
    STATS: "/admin/dashboard/stats",
    REVENUE_TREND: "/admin/charts/revenue-trend",
    PROVIDER_DISTRIBUTION: "/admin/charts/provider-distribution",
    RECENT_ACTIVITIES: "/admin/dashboard/recent-activities",
    TOP_PROVIDERS: "/admin/dashboard/top-providers",
    RECENT_BOOKINGS: "/admin/dashboard/recent-bookings",
    SERVICE_DEMAND: "/admin/charts/service-demand",
  },

  USERS: {
    LIST: "/admin/users",
    STATS: "/admin/users/stats",
    DETAIL: (id) => `/admin/users/${id}`,
    TOGGLE_STATUS: (id) => `/admin/users/${id}/toggle-status`,
    EXPORT: "/admin/users/export",
  },

  PROVIDERS: {
    LIST: "/admin/providers",
    DETAIL: (id) => `/admin/providers/${id}`,
    VERIFY: (id) => `/admin/providers/${id}/verify`,
  },

  BOOKINGS: {
    LIST: "/admin/bookings",
    DETAIL: (id) => `/admin/bookings/${id}`,
  },
};


/* =====================================================
   ADMIN SERVICE
===================================================== */

export const adminService = {
  // Dashboard

  getDashboardStats: (signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.STATS, { signal })
      .then(unwrapObject),

  getRevenueTrend: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.REVENUE_TREND, {
      params,
      signal,
    }).then(unwrapArray),

  getProviderDistribution: (signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.PROVIDER_DISTRIBUTION, {
      signal,
    }).then(unwrapArray),

  getRecentActivities: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.RECENT_ACTIVITIES, {
      params,
      signal,
    }).then(unwrapArray),

  getTopProviders: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.TOP_PROVIDERS, {
      params,
      signal,
    }).then(unwrapArray),

  getRecentBookings: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.RECENT_BOOKINGS, {
      params,
      signal,
    }).then(unwrapArray),

  getServiceDemand: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.SERVICE_DEMAND, {
      params,
      signal,
    }).then(unwrapArray),


  // Compatibility aliases

  getProviderDistributionCompat: (signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.PROVIDER_DISTRIBUTION, {
      signal,
    }).then(unwrapArray),

  getRevenueTrendCompat: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.REVENUE_TREND, {
      params,
      signal,
    }).then(unwrapArray),

  getRecentActivitiesCompat: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.RECENT_ACTIVITIES, {
      params,
      signal,
    }).then(unwrapArray),

  getTopProvidersCompat: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.TOP_PROVIDERS, {
      params,
      signal,
    }).then(unwrapArray),

  getRecentBookingsCompat: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.RECENT_BOOKINGS, {
      params,
      signal,
    }).then(unwrapArray),

  getServiceDemandCompat: (params, signal) =>
    api.get(API_ENDPOINTS.DASHBOARD.SERVICE_DEMAND, {
      params,
      signal,
    }).then(unwrapArray),


  // Users

  getAllUsers: (params, signal) =>
    api.get(API_ENDPOINTS.USERS.LIST, {
      params,
      signal,
    }).then(unwrapPaginated),

  getUserStatistics: (signal) =>
    api.get(API_ENDPOINTS.USERS.STATS, {
      signal,
    }).then(unwrapObject),

  getUserStats: (signal) =>
    api.get(API_ENDPOINTS.USERS.STATS, {
      signal,
    }).then(unwrapObject),

  getUserById: (id, signal) =>
    api.get(API_ENDPOINTS.USERS.DETAIL(id), {
      signal,
    }).then(unwrapObject),

  getUser: (id, signal) =>
    api.get(API_ENDPOINTS.USERS.DETAIL(id), {
      signal,
    }).then(unwrapObject),

  updateUser: (id, data) =>
    api.put(API_ENDPOINTS.USERS.DETAIL(id), data)
      .then(unwrapObject),

  toggleUserStatus: (id) =>
    api.patch(API_ENDPOINTS.USERS.TOGGLE_STATUS(id))
      .then(unwrapObject),

  deleteUser: (id) =>
    api.delete(API_ENDPOINTS.USERS.DETAIL(id))
      .then(unwrapObject),

  exportUsers: (params) =>
    api.get(API_ENDPOINTS.USERS.EXPORT, {
      params,
      responseType: "blob",
    }),


  // Providers and Bookings

  getProviders: (params, signal) =>
    api.get(API_ENDPOINTS.PROVIDERS.LIST, {
      params,
      signal,
    }).then(unwrapPaginated),

  getBookings: (params, signal) =>
    api.get(API_ENDPOINTS.BOOKINGS.LIST, {
      params,
      signal,
    }).then(unwrapPaginated),
};


/* =====================================================
   HOME SERVICE
===================================================== */

export const homeService = {
  getStats: (signal) =>
    api.get(API_ENDPOINTS.HOME.STATS, { signal })
      .then(unwrap),

  getFeatured: (signal) =>
    api.get(API_ENDPOINTS.HOME.FEATURED, { signal })
      .then(unwrap),

  getAnnouncements: (signal) =>
    api.get(API_ENDPOINTS.HOME.ANNOUNCEMENTS, { signal })
      .then(unwrap)
      .catch(() => []),

  getPopularServices: (signal) =>
    api.get(API_ENDPOINTS.HOME.POPULAR_SERVICES, { signal })
      .then(unwrap)
      .catch(() => []),
};


/* =====================================================
   AUTH SERVICE
===================================================== */

export const authService = {
  login: (data, signal) =>
    api.post(API_ENDPOINTS.AUTH.LOGIN, data, { signal })
      .then(unwrap),

  register: (data, signal) =>
    api.post(API_ENDPOINTS.AUTH.REGISTER, data, { signal })
      .then(unwrap),

  sendOtp: (data, signal) =>
    api.post(API_ENDPOINTS.AUTH.SEND_OTP, data, { signal })
      .then(unwrap),

  verifyOtp: (data, signal) =>
    api.post(API_ENDPOINTS.AUTH.VERIFY_OTP, data, { signal })
      .then(unwrap),

  refresh: (data) =>
    api.post(API_ENDPOINTS.AUTH.REFRESH, data)
      .then(unwrap),

  me: (signal) =>
    api.get(API_ENDPOINTS.AUTH.ME, { signal })
      .then(unwrap),

  ping: () => checkHealth(),

  logout: async () => {
    const refreshTokenValue = TokenManager.getRefreshToken();

    try {
      if (refreshTokenValue) {
        await api.post(
          API_ENDPOINTS.AUTH.LOGOUT,
          {
            refreshToken: refreshTokenValue,
          }
        );
      }
    } catch {
      // Local logout should continue even if API logout fails.
    } finally {
      TokenManager.removeTokens();
    }

    return {
      message: "Logged out",
    };
  },

  forgotPassword: (data, signal) =>
    api.post(
      API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
      data,
      { signal }
    ).then(unwrap),

  resetPassword: (data, signal) =>
    api.post(
      API_ENDPOINTS.AUTH.RESET_PASSWORD,
      data,
      { signal }
    ).then(unwrap),
};


/* =====================================================
   SERVICE ALIASES
===================================================== */

export const dashboardService = adminService;

export const userService = adminService;


/* =====================================================
   DEFAULT EXPORT
===================================================== */

export default api;
