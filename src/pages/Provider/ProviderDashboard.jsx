import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
} from "react";

import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import api from "../../api/api";

import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";

import {
  Box,
  Typography,
  Paper,
  Grid,
  Chip,
  CircularProgress,
  Alert,
  AlertTitle,
  Snackbar,
  Stack,
  Tabs,
  Tab,
  Card,
  CardContent,
  IconButton,
  Button,
  Avatar,
  Divider,
  Tooltip,
  Badge,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Container,
  TablePagination,
  Fade,
  Grow,
} from "@mui/material";

import {
  FaMapMarkerAlt,
  FaUser,
  FaCheckCircle,
  FaPlay,
  FaComments,
  FaExternalLinkAlt,
  FaCalendarDay,
  FaSignOutAlt,
  FaClock,
  FaPhone,
  FaEnvelope,
  FaTools,
  FaRupeeSign,
  FaInfoCircle,
  FaFilter,
  FaSort,
  FaEllipsisV,
  FaTimesCircle,
  FaExclamationTriangle,
  FaPlusCircle,
  FaSync,
} from "react-icons/fa";

import ChatDrawer from "../../components/chat/ChatDrawer";
import SLATimer from "../../components/common/SLATimer";

/* =========================================================
   THEME
========================================================= */

const themeColors = {
  primary: "#6366f1",
  success: "#10b981",
  warning: "#f59e0b",
  danger: "#ef4444",
  dark: "#1e293b",
  bg: "#f8fafc",
  lightGray: "#e2e8f0",
};

/* =========================================================
   BOOKING STATUS
========================================================= */

const NEW_STATUSES = [
  "REQUESTED",
  "PENDING",
  "ASSIGNED",
];

const ACTIVE_STATUSES = [
  "ACCEPTED",
  "PROVIDER_STARTED",
  "STARTED",
  "COMPLETED_BY_PROVIDER",
];

const HISTORY_STATUSES = [
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
];

/* =========================================================
   COMMON HELPERS
========================================================= */

const getBookingId = (booking) =>
  booking?.bookingId ?? booking?.id ?? null;

const getBookingKey = (booking) => {
  const id = getBookingId(booking);
  return id == null ? null : String(id);
};

const getAmount = (amount) => {
  const value = Number(amount);
  return Number.isFinite(value) ? value : 0;
};

const getStatusMeta = (status) => {
  const s = String(status || "").toUpperCase();

  const meta = {
    REQUESTED: {
      color: themeColors.warning,
      label: "New Request",
      icon: "🆕",
      progress: 10,
    },
    PENDING: {
      color: themeColors.warning,
      label: "Pending",
      icon: "⏳",
      progress: 10,
    },
    ASSIGNED: {
      color: themeColors.primary,
      label: "Assigned",
      icon: "📋",
      progress: 20,
    },
    ACCEPTED: {
      color: themeColors.primary,
      label: "Accepted",
      icon: "✅",
      progress: 30,
    },
    PROVIDER_STARTED: {
      color: "#8b5cf6",
      label: "Traveling",
      icon: "🚗",
      progress: 40,
    },
    STARTED: {
      color: "#8b5cf6",
      label: "In Progress",
      icon: "🔧",
      progress: 60,
    },
    COMPLETED_BY_PROVIDER: {
      color: themeColors.success,
      label: "Completed (Waiting)",
      icon: "⏰",
      progress: 90,
    },
    COMPLETED: {
      color: themeColors.success,
      label: "Verified",
      icon: "✨",
      progress: 100,
    },
    CANCELLED: {
      color: themeColors.danger,
      label: "Cancelled",
      icon: "❌",
      progress: 0,
    },
    REJECTED: {
      color: themeColors.danger,
      label: "Rejected",
      icon: "🚫",
      progress: 0,
    },
  };

  return (
    meta[s] || {
      color: "#64748b",
      label: s || "Unknown",
      icon: "📌",
      progress: 0,
    }
  );
};

const formatDateTime = (dateString) => {
  if (!dateString) return "Not scheduled";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return date.toLocaleString("en-IN", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getTimeRemaining = (scheduledAt) => {
  if (!scheduledAt) return "";

  const date = new Date(scheduledAt);

  if (Number.isNaN(date.getTime())) return "";

  const diffMs = date.getTime() - Date.now();

  if (diffMs < 0) return "Overdue";

  const diffHrs = Math.floor(
    diffMs / (1000 * 60 * 60)
  );

  const diffMins = Math.floor(
    (diffMs % (1000 * 60 * 60)) / (1000 * 60)
  );

  if (diffHrs >= 24) {
    const days = Math.floor(diffHrs / 24);
    return `${days} day${days > 1 ? "s" : ""} left`;
  }

  if (diffHrs > 0) {
    return `${diffHrs}h ${diffMins}m left`;
  }

  return `${diffMins}m left`;
};

const cardStyle = (statusColor) => ({
  p: 0,
  mb: 3,
  borderRadius: "20px",
  overflow: "hidden",
  transition: "all 0.3s ease",
  "&:hover": {
    transform: "translateY(-4px)",
    boxShadow: "0 15px 30px rgba(0,0,0,0.08)",
  },
  border: "1px solid #e2e8f0",
  borderLeft: `8px solid ${statusColor}`,
});

/* =========================================================
   MAIN COMPONENT
========================================================= */

const ProviderDashboard = () => {
  const {
  user,
  isAuthenticated,
  logout,
  token,
  refreshToken,
  refreshUser,
} = useAuth();
  const navigate = useNavigate();

  /* =======================================================
     REFS
  ======================================================= */

  const stompClient = useRef(null);
  const audioRef = useRef(null);

const initialLoadDone = useRef(false);
const verificationCheckStarted = useRef(false);
const refreshInProgress = useRef(false);
const mountedRef = useRef(false);
const logoutTimerRef = useRef(null);

  // Latest token reference
  const tokenRef = useRef(token);

  // Token update outside render
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  /* =======================================================
     STATES
  ======================================================= */

  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [tabValue, setTabValue] = useState(0);

  const [sortBy, setSortBy] = useState("scheduledAt");
  const [sortDirection, setSortDirection] = useState("desc");

  const [searchQuery, setSearchQuery] = useState("");
  const [anchorEl, setAnchorEl] = useState(null);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const [isChatOpen, setIsChatOpen] = useState(false);

  const [selectedBookingForChat, setSelectedBookingForChat] =
    useState(null);

  const [selectedBookingForDetails, setSelectedBookingForDetails] =
    useState(null);

  const [detailsModalOpen, setDetailsModalOpen] =
    useState(false);

  const [completionDialogOpen, setCompletionDialogOpen] =
    useState(false);

  const [completionData, setCompletionData] = useState({
    notes: "",
    finalAmount: 0,
    bookingId: null,
  });

  const [completing, setCompleting] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  const [rejectionDialogOpen, setRejectionDialogOpen] =
    useState(false);

  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectingBookingId, setRejectingBookingId] =
    useState(null);

  const [roleCheckDone, setRoleCheckDone] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(true);

  // Pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  /* =======================================================
     SNACKBAR
  ======================================================= */

  const showSnackbar = useCallback(
    (message, severity = "success") => {
      if (!mountedRef.current) return;

      setSnackbar({
        open: true,
        message,
        severity,
      });
    },
    []
  );

  const closeSnackbar = useCallback(() => {
    setSnackbar((prev) => ({
      ...prev,
      open: false,
    }));
  }, []);

  /* =======================================================
     COMPONENT MOUNT / CLEANUP
  ======================================================= */

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (logoutTimerRef.current) {
        clearTimeout(logoutTimerRef.current);
      }

      if (stompClient.current) {
        stompClient.current.deactivate();
        stompClient.current = null;
      }

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current = null;
      }
    };
  }, []);

  
/* =======================================================
   ROLE AND PROVIDER VERIFICATION VALIDATION
======================================================= */

useEffect(() => {
  let cancelled = false;
  let redirectTimer = null;

  const validateProvider = async () => {
    // LOGIN CHECK
    if (!isAuthenticated || !token) {
      setRoleCheckDone(false);
      setIsAuthorized(false);
      initialLoadDone.current = false;

      navigate("/login", {
        state: {
          from: "/dashboard/provider",
          role: "provider",
        },
        replace: true,
      });

      return;
    }

    if (!user) return;

    // ROLE CHECK
    const userRole = String(
      user.role || ""
    ).toUpperCase();

    const hasValidRole =
      /(^|_)PROVIDER$/.test(userRole);

    if (!hasValidRole) {
      setIsAuthorized(false);
      setRoleCheckDone(true);

      showSnackbar(
        `Access Denied: You are logged in as ${
          user.role || "Unknown"
        }. Provider access required.`,
        "error"
      );

      redirectTimer = setTimeout(() => {
        if (!cancelled) {
          navigate("/", {
            replace: true,
            state: {
              error: "Provider access required.",
            },
          });
        }
      }, 3000);

      return;
    }

    // ALREADY VERIFIED STATUS CHECKED
    if (verificationCheckStarted.current) {
      if (
        user.verified === false ||
        user.isVerified === false
      ) {
        setIsAuthorized(false);

        navigate("/provider/pending", {
          replace: true,
        });

        return;
      }

      setIsAuthorized(true);
      setRoleCheckDone(true);
      return;
    }

    // FETCH LATEST USER STATUS FROM /auth/me
    verificationCheckStarted.current = true;

    setIsAuthorized(false);
    setRoleCheckDone(false);

    try {
      const result = await refreshUser();

      if (cancelled) return;

      if (!result?.success) {
        console.error(
          "Provider verification check failed:",
          result?.error
        );

        setIsAuthorized(true);
        setRoleCheckDone(true);
        return;
      }

      const latestUser =
        result.user || result.data || {};

      // UNVERIFIED PROVIDER
      if (
        latestUser.verified === false ||
        latestUser.isVerified === false
      ) {
        setIsAuthorized(false);

        navigate("/provider/pending", {
          replace: true,
        });

        return;
      }

      // VERIFIED PROVIDER
      setIsAuthorized(true);
      setRoleCheckDone(true);

    } catch (error) {
      if (cancelled) return;

      console.error(
        "Provider verification error:",
        error
      );

      setIsAuthorized(true);
      setRoleCheckDone(true);
    }
  };

  validateProvider();

  return () => {
    cancelled = true;

    if (redirectTimer) {
      clearTimeout(redirectTimer);
    }
  };

}, [
  isAuthenticated,
  user,
  navigate,
  token,
  refreshUser,
  showSnackbar,
]);

  /* =======================================================
     AUDIO NOTIFICATION
  ======================================================= */

  useEffect(() => {
    const audio = new Audio("/notification.mp3");

    audio.preload = "auto";

    audioRef.current = audio;

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current = null;
      }
    };
  }, []);

  const playNotificationSound = useCallback(async () => {
    if (!audioRef.current) return;

    try {
      await audioRef.current.play();
    } catch (error) {
      console.debug(
        "Notification sound failed:",
        error.message
      );
    }
  }, []);

  /* =======================================================
     BOOKING STATE UPDATE
  ======================================================= */

  const updateBookingList = useCallback((updated) => {
    if (!updated) return;

    const updatedKey = getBookingKey(updated);

    if (!updatedKey) return;

    setBookings((previous) => {
      const index = previous.findIndex(
        (booking) =>
          getBookingKey(booking) === updatedKey
      );

      if (index === -1) {
        return [updated, ...previous];
      }

      const next = [...previous];

      next[index] = {
        ...next[index],
        ...updated,
      };

      return next;
    });
  }, []);

  /* =======================================================
     WEBSOCKET
  ======================================================= */

  const connectWebSocket = useCallback(
    (providerId) => {
      if (!providerId) return;

      if (stompClient.current?.active) {
        return;
      }

      const rawBaseUrl =
        import.meta.env.VITE_API_BASE_URL ||
        "https://api.quickks.in";

      let apiUrl;

      try {
        apiUrl = new URL(rawBaseUrl);
      } catch (error) {
        console.error(
          "Invalid API URL:",
          rawBaseUrl,
          error
        );

        showSnackbar(
          "Invalid API URL configuration.",
          "error"
        );

        return;
      }

      const basePath = apiUrl.pathname.replace(
        /\/+$/,
        ""
      );

      const contextPath = basePath.endsWith("/quickks")
        ? basePath
        : `${basePath}/quickks`;

      const socketUrl =
        `${apiUrl.origin}${contextPath}/ws`;

      console.log(
        "Provider WebSocket URL:",
        socketUrl
      );

      let client;

      client = new Client({
        webSocketFactory: () => {
          const currentToken = tokenRef.current;

          /*
           * Query token is retained for compatibility
           * with a backend that authenticates SockJS
           * using the URL query parameter.
           *
           * If your backend uses only STOMP headers,
           * remove the query parameter here.
           */

          const url = currentToken
            ? `${socketUrl}?token=${encodeURIComponent(
                currentToken
              )}`
            : socketUrl;

          return new SockJS(url);
        },

        beforeConnect: () => {
          const currentToken = tokenRef.current;

          client.connectHeaders = currentToken
            ? {
                Authorization: `Bearer ${currentToken}`,
              }
            : {};
        },

        reconnectDelay: 5000,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,

        onConnect: () => {
          console.log(
            "WebSocket Connected:",
            providerId
          );

          client.subscribe(
            `/topic/provider/${providerId}/updates`,
            (message) => {
              try {
                const updated = JSON.parse(
                  message.body
                );

                if (!updated) return;

                console.log(
                  "Live Booking Update:",
                  updated
                );

                playNotificationSound();

                updateBookingList(updated);

                showSnackbar(
                  `🔔 Booking ${
                    updated.bookingId || updated.id
                  } updated successfully.`,
                  "info"
                );
              } catch (error) {
                console.error(
                  "WebSocket message error:",
                  error
                );
              }
            }
          );
        },

        onStompError: (frame) => {
          console.error(
            "STOMP Error:",
            frame.headers?.message,
            frame.body
          );
        },

        onWebSocketError: (error) => {
          console.error(
            "WebSocket Error:",
            error
          );
        },

        onWebSocketClose: (event) => {
          console.warn(
            "WebSocket Closed:",
            event.code,
            event.reason
          );
        },

        onDisconnect: () => {
          console.log(
            "WebSocket Disconnected"
          );
        },
      });

      stompClient.current = client;

      client.activate();
    },
    [
      playNotificationSound,
      updateBookingList,
      showSnackbar,
    ]
  );

  /* =======================================================
     FORCE LOGOUT
  ======================================================= */

  const forceLogout = useCallback(() => {
    showSnackbar(
      "Session expired. Please login again.",
      "error"
    );

    if (logoutTimerRef.current) {
      clearTimeout(logoutTimerRef.current);
    }

    logoutTimerRef.current = setTimeout(() => {
      if (stompClient.current) {
        stompClient.current.deactivate();
        stompClient.current = null;
      }

      logout();

      navigate("/login");
    }, 1500);
  }, [
    logout,
    navigate,
    showSnackbar,
  ]);

  /* =======================================================
     LOAD DASHBOARD
  ======================================================= */

  const loadDashboard = useCallback(
    async (
      showRefreshIndicator = false,
      retried = false
    ) => {
      if (refreshInProgress.current) return;

      refreshInProgress.current = true;

      try {
        if (showRefreshIndicator) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        if (!tokenRef.current) {
          forceLogout();
          return;
        }

        /* -----------------------------------------------
           LOAD PROVIDER PROFILE
        ------------------------------------------------ */

        let profileData = null;

        try {
          const profileRes = await api.get(
            "/api/v1/providers/me"
          );

          profileData =
            profileRes.data?.data ??
            profileRes.data ??
            null;

          if (!profileData) {
            throw new Error(
              "Provider profile not found."
            );
          }

          if (!mountedRef.current) return;

          setProfile(profileData);
        } catch (profileErr) {
          const status =
            profileErr.response?.status;

          if (status === 404) {
            if (mountedRef.current) {
              setProfile(null);

              showSnackbar(
                "Provider profile not found. Please create your profile.",
                "warning"
              );

              setTimeout(() => {
                navigate("/provider/create-profile");
              }, 2000);
            }

            return;
          }

          if (status === 401 && !retried) {
            refreshInProgress.current = false;

            let refreshResult;

            try {
              refreshResult = await refreshToken();
            } catch (refreshError) {
              console.error(
                "Token refresh failed:",
                refreshError
              );
            }

            if (refreshResult?.success) {
              return await loadDashboard(
                showRefreshIndicator,
                true
              );
            }

            forceLogout();
            return;
          }

          throw profileErr;
        }

        /* -----------------------------------------------
           LOAD PROVIDER BOOKINGS
        ------------------------------------------------ */

        try {
          const bookingRes = await api.get(
            "/api/v1/bookings/provider/bookings"
          );

          const bookingData =
            bookingRes.data?.data ??
            bookingRes.data ??
            [];

          let list = [];

          if (Array.isArray(bookingData)) {
            list = bookingData;
          } else if (
            Array.isArray(bookingData?.content)
          ) {
            list = bookingData.content;
          } else if (
            Array.isArray(bookingData?.bookings)
          ) {
            list = bookingData.bookings;
          }

          if (mountedRef.current) {
            setBookings(list);
          }
        } catch (bookingErr) {
          console.error(
            "Booking API Error:",
            bookingErr
          );

          if (bookingErr.response?.status === 401) {
            if (!retried) {
              refreshInProgress.current = false;

              let refreshResult;

              try {
                refreshResult = await refreshToken();
              } catch (refreshError) {
                console.error(
                  "Token refresh failed:",
                  refreshError
                );
              }

              if (refreshResult?.success) {
                return await loadDashboard(
                  showRefreshIndicator,
                  true
                );
              }
            }

            forceLogout();
            return;
          }

          if (bookingErr.response?.status === 404) {
            if (mountedRef.current) {
              setBookings([]);
            }
          } else {
            showSnackbar(
              "Could not load bookings. Please refresh.",
              "warning"
            );
          }
        }

        /* -----------------------------------------------
           CONNECT WEBSOCKET
        ------------------------------------------------ */

        const providerId =
          profileData.id ||
          profileData.providerId ||
          profileData.userId;

        if (providerId) {
          connectWebSocket(providerId);
        } else {
          console.warn(
            "Provider ID not found. WebSocket not connected."
          );
        }
      } catch (error) {
        console.error(
          "Dashboard Load Error:",
          error
        );

        const status =
          error.response?.status;

        if (status === 401) {
          forceLogout();
        } else if (status === 500) {
          showSnackbar(
            "Server error. Please try again later.",
            "error"
          );
        } else {
          showSnackbar(
            error.response?.data?.message ||
              error.response?.data?.error ||
              error.message ||
              "Dashboard loading failed.",
            "error"
          );
        }
      } finally {
        refreshInProgress.current = false;

        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      connectWebSocket,
      navigate,
      refreshToken,
      forceLogout,
      showSnackbar,
    ]
  );

  /* =======================================================
     INITIAL LOAD
  ======================================================= */

  useEffect(() => {
    if (
      isAuthenticated &&
      token &&
      isAuthorized &&
      roleCheckDone &&
      !initialLoadDone.current
    ) {
      initialLoadDone.current = true;

      loadDashboard();
    }
  }, [
    isAuthenticated,
    token,
    isAuthorized,
    roleCheckDone,
    loadDashboard,
  ]);

  /* =======================================================
     DASHBOARD STATS
  ======================================================= */

  const stats = useMemo(() => {
    const completed = bookings.filter(
      (booking) =>
        [
          "COMPLETED",
          "COMPLETED_BY_PROVIDER",
        ].includes(
          String(booking.status || "").toUpperCase()
        )
    );

    const today = new Date().toDateString();

    const todayEarnings = completed
      .filter((booking) => {
        const date =
          booking.completedAt ||
          booking.updatedAt ||
          booking.createdAt;

        if (!date) return false;

        return (
          new Date(date).toDateString() === today
        );
      })
      .reduce(
        (total, booking) =>
          total + getAmount(booking.totalAmount),
        0
      );

    const pendingAmount = bookings
      .filter(
        (booking) =>
          String(booking.status || "").toUpperCase() ===
          "COMPLETED_BY_PROVIDER"
      )
      .reduce(
        (total, booking) =>
          total + getAmount(booking.totalAmount),
        0
      );

    const averageRating =
      completed.length > 0
        ? completed.reduce(
            (total, booking) =>
              total +
              getAmount(booking.customerRating),
            0
          ) / completed.length
        : 0;

    const ratingValue =
      Number(profile?.rating) ||
      averageRating ||
      5;

    const totalEarnings = completed.reduce(
      (total, booking) =>
        total + getAmount(booking.totalAmount),
      0
    );

    const activeJobs = bookings.filter(
      (booking) =>
        [
          "ACCEPTED",
          "PROVIDER_STARTED",
          "STARTED",
        ].includes(
          String(booking.status || "").toUpperCase()
        )
    ).length;

    return {
      totalEarnings,
      todayEarnings,
      pendingAmount,
      jobsFinished: completed.length,
      activeJobs,
      rating: ratingValue.toFixed(1),
      completionRate: bookings.length
        ? (
            (completed.length / bookings.length) *
            100
          ).toFixed(1)
        : "0.0",
      totalBookings: bookings.length,
    };
  }, [bookings, profile]);

  /* =======================================================
     TAB COUNTS
  ======================================================= */

  const newCount = useMemo(
    () =>
      bookings.filter((booking) =>
        NEW_STATUSES.includes(
          String(booking.status || "").toUpperCase()
        )
      ).length,
    [bookings]
  );

  const activeCount = useMemo(
    () =>
      bookings.filter((booking) =>
        ACTIVE_STATUSES.includes(
          String(booking.status || "").toUpperCase()
        )
      ).length,
    [bookings]
  );

  /* =======================================================
     FILTER AND SORT
  ======================================================= */

  const filteredBookings = useMemo(() => {
    let filtered = bookings.filter((booking) => {
      const status = String(
        booking.status || ""
      ).toUpperCase();

      if (tabValue === 0) {
        return NEW_STATUSES.includes(status);
      }

      if (tabValue === 1) {
        return ACTIVE_STATUSES.includes(status);
      }

      return HISTORY_STATUSES.includes(status);
    });

    if (searchQuery.trim()) {
      const query = searchQuery
        .trim()
        .toLowerCase();

      filtered = filtered.filter((booking) => {
        return (
          String(booking.customerName || "")
            .toLowerCase()
            .includes(query) ||
          String(booking.address || "")
            .toLowerCase()
            .includes(query) ||
          String(booking.serviceType || "")
            .toLowerCase()
            .includes(query) ||
          String(getBookingId(booking) || "")
            .toLowerCase()
            .includes(query) ||
          String(booking.customerPhone || "")
            .toLowerCase()
            .includes(query)
        );
      });
    }

    const direction =
      sortDirection === "asc" ? 1 : -1;

    return [...filtered].sort((a, b) => {
      let aValue;
      let bValue;

      switch (sortBy) {
        case "scheduledAt":
          aValue = new Date(
            a.scheduledAt || a.createdAt || 0
          ).getTime();

          bValue = new Date(
            b.scheduledAt || b.createdAt || 0
          ).getTime();

          break;

        case "customerName":
          aValue = String(
            a.customerName || ""
          ).toLowerCase();

          bValue = String(
            b.customerName || ""
          ).toLowerCase();

          break;

        case "totalAmount":
          aValue = getAmount(a.totalAmount);
          bValue = getAmount(b.totalAmount);

          break;

        case "status":
          aValue = String(a.status || "");
          bValue = String(b.status || "");

          break;

        default:
          aValue = new Date(
            a.createdAt || 0
          ).getTime();

          bValue = new Date(
            b.createdAt || 0
          ).getTime();
      }

      if (aValue === bValue) return 0;

      return aValue > bValue
        ? direction
        : -direction;
    });
  }, [
    bookings,
    tabValue,
    searchQuery,
    sortBy,
    sortDirection,
  ]);

  /* =======================================================
     PAGINATION
  ======================================================= */

  useEffect(() => {
    setPage(0);
  }, [
    tabValue,
    searchQuery,
    sortBy,
    sortDirection,
    rowsPerPage,
  ]);

  // Prevent page from exceeding available pages
  useEffect(() => {
    const maxPage = Math.max(
      0,
      Math.ceil(filteredBookings.length / rowsPerPage) - 1
    );

    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [
    filteredBookings.length,
    rowsPerPage,
    page,
  ]);

  const paginatedBookings = useMemo(() => {
    const startIndex = page * rowsPerPage;

    return filteredBookings.slice(
      startIndex,
      startIndex + rowsPerPage
    );
  }, [
    filteredBookings,
    page,
    rowsPerPage,
  ]);

  /* =======================================================
     ACTION HANDLER
  ======================================================= */

  const runAction = async (
    request,
    successMsg,
    failMsg,
    severity = "success"
  ) => {
    try {
      await request();

      showSnackbar(successMsg, severity);

      await loadDashboard(true);

      return true;
    } catch (error) {
      console.error(failMsg, error);

      showSnackbar(
        error.response?.data?.message ||
          error.response?.data?.error ||
          failMsg,
        "error"
      );

      return false;
    }
  };

  /* =======================================================
     ACCEPT BOOKING
  ======================================================= */

  const handleAccept = async (bookingId) => {
    if (!bookingId) return;

    await runAction(
      () =>
        api.patch(
          `/api/v1/bookings/provider/${bookingId}/accept`
        ),
      "Booking Accepted Successfully",
      "Failed to accept booking"
    );
  };

  /* =======================================================
     REJECT BOOKING
  ======================================================= */

  const handleReject = async () => {
    if (!rejectingBookingId) {
      showSnackbar(
        "No booking selected.",
        "warning"
      );

      return;
    }

    if (!rejectionReason.trim()) {
      showSnackbar(
        "Please provide a rejection reason.",
        "warning"
      );

      return;
    }

    setRejecting(true);

    try {
      const ok = await runAction(
        () =>
          api.patch(
            `/api/v1/bookings/provider/${rejectingBookingId}/reject`,
            {
              reason: rejectionReason.trim(),
            }
          ),
        "Booking Rejected Successfully",
        "Failed to reject booking"
      );

      if (ok) {
        setRejectionDialogOpen(false);
        setRejectionReason("");
        setRejectingBookingId(null);
      }
    } finally {
      setRejecting(false);
    }
  };

  /* =======================================================
     START TRAVEL
  ======================================================= */

  const handleStartTravel = async (bookingId) => {
    if (!bookingId) return;

    await runAction(
      () =>
        api.patch(
          `/api/v1/bookings/provider/${bookingId}/start-travel`
        ),
      "You are on the way to the customer!",
      "Failed to update travel status",
      "info"
    );
  };

  /* =======================================================
     START JOB
  ======================================================= */

  const handleStart = async (bookingId) => {
    if (!bookingId) return;

    await runAction(
      () =>
        api.patch(
          `/api/v1/bookings/provider/${bookingId}/start-service`
        ),
      "Job Started Successfully",
      "Failed to start job"
    );
  };

  /* =======================================================
     COMPLETION DIALOG
  ======================================================= */

  const openCompletionDialog = (
    bookingId,
    estimatedAmount
  ) => {
    setCompletionData({
      notes: "",
      finalAmount: getAmount(estimatedAmount),
      bookingId,
    });

    setCompletionDialogOpen(true);
  };

  /* =======================================================
     COMPLETE JOB
  ======================================================= */

  const handleComplete = async () => {
    if (!completionData.bookingId) {
      showSnackbar(
        "No booking selected.",
        "error"
      );

      return;
    }

    const finalAmount = getAmount(
      completionData.finalAmount
    );

    if (finalAmount <= 0) {
      showSnackbar(
        "Enter a valid final amount greater than zero.",
        "warning"
      );

      return;
    }

    setCompleting(true);

    try {
      const ok = await runAction(
        () =>
          api.patch(
            `/api/v1/bookings/provider/${completionData.bookingId}/complete`,
            {
              notes: completionData.notes.trim(),
              finalAmount,
            }
          ),
        "Job Completed! Waiting for customer confirmation.",
        "Failed to complete job"
      );

      if (ok) {
        setCompletionDialogOpen(false);

        setCompletionData({
          notes: "",
          finalAmount: 0,
          bookingId: null,
        });
      }
    } finally {
      setCompleting(false);
    }
  };

  /* =======================================================
     CHAT
  ======================================================= */

  const handleOpenChat = (booking) => {
    setSelectedBookingForChat(booking);
    setIsChatOpen(true);
  };

  /* =======================================================
     DETAILS
  ======================================================= */

  const handleViewDetails = (booking) => {
    setSelectedBookingForDetails(booking);
    setDetailsModalOpen(true);
  };

  /* =======================================================
     LOGOUT
  ======================================================= */

  const handleLogout = useCallback(() => {
    if (stompClient.current) {
      stompClient.current.deactivate();
      stompClient.current = null;
    }

    logout();

    navigate("/login");
  }, [logout, navigate]);

  /* =======================================================
     GOOGLE MAP DIRECTIONS
  ======================================================= */

  const handleGetDirections = (address) => {
    if (!address) return;

    const url =
      `https://www.google.com/maps/search/?api=1&query=${
        encodeURIComponent(address)
      }`;

    window.open(
      url,
      "_blank",
      "noopener,noreferrer"
    );
  };

  /* =======================================================
     ACCESS DENIED
  ======================================================= */

  if (!isAuthorized && roleCheckDone) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: themeColors.bg,
          p: 3,
        }}
      >
        <Paper
          sx={{
            maxWidth: 500,
            width: "100%",
            p: 4,
            borderRadius: 4,
            textAlign: "center",
          }}
        >
          <Avatar
            sx={{
              width: 80,
              height: 80,
              bgcolor: "#fee2e2",
              mx: "auto",
              mb: 2,
            }}
          >
            <FaExclamationTriangle
              size={40}
              color="#dc2626"
            />
          </Avatar>

          <Typography
            variant="h5"
            fontWeight={700}
            color="#1e293b"
            gutterBottom
          >
            Access Denied
          </Typography>

          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 2 }}
          >
            You don't have permission to access this page.
          </Typography>

          <Alert
            severity="error"
            sx={{
              mb: 3,
              textAlign: "left",
              borderRadius: 2,
            }}
          >
            <AlertTitle>Role Mismatch</AlertTitle>

            <Typography variant="body2">
              <strong>Your Role:</strong>{" "}
              {user?.role || "Unknown"}
            </Typography>

            <Typography variant="body2">
              <strong>Required Role:</strong>{" "}
              Service Provider
            </Typography>
          </Alert>

          <Stack spacing={2}>
            <Button
              fullWidth
              variant="contained"
              onClick={() => navigate("/")}
              sx={{ bgcolor: themeColors.primary }}
            >
              Go to Home
            </Button>

            <Button
              fullWidth
              variant="outlined"
              onClick={handleLogout}
            >
              Logout & Switch Account
            </Button>
          </Stack>
        </Paper>
      </Box>
    );
  }

  /* =======================================================
     LOADING
  ======================================================= */

  if (!roleCheckDone || loading) {
    return (
      <Box
        sx={{
          display: "flex",
          height: "100vh",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: themeColors.bg,
          flexDirection: "column",
          gap: 2,
        }}
      >
        <CircularProgress
          size={60}
          sx={{ color: themeColors.primary }}
        />

        <Typography color="text.secondary">
          Loading your dashboard...
        </Typography>

        <LinearProgress
          sx={{
            width: 200,
            height: 6,
            borderRadius: 3,
          }}
        />
      </Box>
    );
  }

  /* =======================================================
     NO PROFILE
  ======================================================= */

  if (!profile) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: themeColors.bg,
          p: 3,
        }}
      >
        <Container maxWidth="md">
          <Paper
            sx={{
              p: 4,
              borderRadius: 4,
              textAlign: "center",
            }}
          >
            <Avatar
              sx={{
                width: 80,
                height: 80,
                bgcolor: themeColors.primary,
                mx: "auto",
                mb: 2,
              }}
            >
              <FaTools size={40} color="white" />
            </Avatar>

            <Typography
              variant="h5"
              fontWeight={700}
              color="#1e293b"
              mb={2}
            >
              No Provider Profile Found
            </Typography>

            <Typography
              variant="body2"
              color="text.secondary"
              mb={3}
            >
              You haven't created your provider profile yet.
              Complete your profile to start accepting jobs.
            </Typography>

            <Alert
              severity="info"
              sx={{
                mb: 3,
                textAlign: "left",
                borderRadius: 2,
              }}
            >
              <AlertTitle>What's Next?</AlertTitle>

              Create your provider profile with:

              <ul>
                <li>Professional information</li>
                <li>Service offerings and pricing</li>
                <li>Location and service area</li>
              </ul>
            </Alert>

            <Stack
              direction="row"
              spacing={2}
              justifyContent="center"
              flexWrap="wrap"
            >
              <Button
                variant="contained"
                onClick={() =>
                  navigate("/provider/create-profile")
                }
                startIcon={<FaPlusCircle />}
                sx={{
                  bgcolor: themeColors.primary,
                  textTransform: "none",
                  borderRadius: 2,
                  py: 1.5,
                  px: 4,
                }}
              >
                Create Provider Profile
              </Button>

              <Button
                variant="outlined"
                onClick={handleLogout}
                startIcon={<FaSignOutAlt />}
              >
                Logout
              </Button>
            </Stack>
          </Paper>
        </Container>
      </Box>
    );
  }

  /* =======================================================
     MAIN DASHBOARD UI
  ======================================================= */

  return (
    <Box
      p={{ xs: 2, md: 4 }}
      bgcolor={themeColors.bg}
      minHeight="100vh"
    >
      {/* HEADER */}

      <Paper
        sx={{
          p: 3,
          mb: 4,
          borderRadius: "20px",
          background:
            `linear-gradient(135deg, ${themeColors.dark} 0%, ${themeColors.primary} 100%)`,
          color: "white",
        }}
      >
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={2}
        >
          <Box
            display="flex"
            alignItems="center"
            gap={2}
          >
            <Avatar
              sx={{
                width: 60,
                height: 60,
                bgcolor: "rgba(255,255,255,0.2)",
                border: "2px solid white",
                fontSize: 24,
              }}
            >
              {profile?.fullName?.charAt(0) || (
                <FaUser />
              )}
            </Avatar>

            <Box>
              <Typography
                variant="h4"
                fontWeight={900}
              >
                Welcome, {profile?.fullName || "Provider"}!
              </Typography>

              <Typography sx={{ opacity: 0.9 }}>
                {profile?.serviceType ||
                  profile?.specialization ||
                  "Service Provider"}{" "}
                • ⭐ {stats.rating} Rating •{" "}
                {stats.totalBookings} Bookings
              </Typography>
            </Box>
          </Box>

          <Stack
            direction="row"
            spacing={2}
            flexWrap="wrap"
          >
            <Button
              variant="contained"
              disabled={refreshing}
              sx={{
                bgcolor: "rgba(255,255,255,0.2)",
                "&:hover": {
                  bgcolor: "rgba(255,255,255,0.3)",
                },
              }}
              startIcon={
                refreshing ? (
                  <CircularProgress
                    size={20}
                    color="inherit"
                  />
                ) : (
                  <FaSync />
                )
              }
              onClick={() => loadDashboard(true)}
            >
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>

            <Button
              variant="contained"
              sx={{
                bgcolor: "rgba(255,255,255,0.2)",
                "&:hover": {
                  bgcolor: "rgba(255,255,255,0.3)",
                },
              }}
              startIcon={<FaUser />}
              onClick={() =>
                navigate("/provider/profile")
              }
            >
              Profile
            </Button>

            <IconButton
              sx={{
                color: "white",
                bgcolor: "rgba(255,255,255,0.2)",
              }}
              onClick={handleLogout}
            >
              <FaSignOutAlt />
            </IconButton>
          </Stack>
        </Box>

        {/* QUICK STATS */}

        <Grid container spacing={3} mt={2}>
          <Grid item xs={6} md={3}>
            <Typography variant="body2" sx={{ opacity: 0.8 }}>
              Today's Earnings
            </Typography>

            <Typography variant="h6" fontWeight={800}>
              ₹{stats.todayEarnings.toFixed(2)}
            </Typography>
          </Grid>

          <Grid item xs={6} md={3}>
            <Typography variant="body2" sx={{ opacity: 0.8 }}>
              Active Jobs
            </Typography>

            <Typography variant="h6" fontWeight={800}>
              {stats.activeJobs}
            </Typography>
          </Grid>

          <Grid item xs={6} md={3}>
            <Typography variant="body2" sx={{ opacity: 0.8 }}>
              Completion Rate
            </Typography>

            <Typography variant="h6" fontWeight={800}>
              {stats.completionRate}%
            </Typography>
          </Grid>

          <Grid item xs={6} md={3}>
            <Typography variant="body2" sx={{ opacity: 0.8 }}>
              Pending Amount
            </Typography>

            <Typography variant="h6" fontWeight={800}>
              ₹{stats.pendingAmount.toFixed(2)}
            </Typography>
          </Grid>
        </Grid>
      </Paper>

      {/* FILTERS AND TABS */}

      <Paper
        sx={{
          p: 2,
          mb: 3,
          borderRadius: "16px",
        }}
      >
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={2}
        >
          <Tabs
            value={tabValue}
            onChange={(event, value) =>
              setTabValue(value)
            }
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab
              label={
                <Badge
                  badgeContent={newCount}
                  color="warning"
                >
                  New Requests
                </Badge>
              }
            />

            <Tab
              label={
                <Badge
                  badgeContent={activeCount}
                  color="primary"
                >
                  Active Jobs
                </Badge>
              }
            />

            <Tab label="History" />
          </Tabs>

          <Box
            display="flex"
            gap={1}
            alignItems="center"
          >
            <TextField
              size="small"
              placeholder="Search customer, address, service..."
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              sx={{
                minWidth: {
                  xs: 180,
                  sm: 260,
                },
              }}
            />

            <IconButton
              onClick={(event) =>
                setAnchorEl(event.currentTarget)
              }
            >
              <FaFilter />
            </IconButton>
          </Box>
        </Box>
      </Paper>

      {/* SORT MENU */}

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
      >
        <MenuItem disabled>
          <ListItemIcon>
            <FaSort />
          </ListItemIcon>

          <ListItemText primary="Sort By" />
        </MenuItem>

        <MenuItem
          onClick={() => {
            setSortBy("scheduledAt");
            setAnchorEl(null);
          }}
        >
          <ListItemIcon>
            <FaCalendarDay />
          </ListItemIcon>

          <ListItemText primary="Date & Time" />
        </MenuItem>

        <MenuItem
          onClick={() => {
            setSortBy("customerName");
            setAnchorEl(null);
          }}
        >
          <ListItemIcon>
            <FaUser />
          </ListItemIcon>

          <ListItemText primary="Customer Name" />
        </MenuItem>

        <MenuItem
          onClick={() => {
            setSortBy("totalAmount");
            setAnchorEl(null);
          }}
        >
          <ListItemIcon>
            <FaRupeeSign />
          </ListItemIcon>

          <ListItemText primary="Amount" />
        </MenuItem>

        <MenuItem
          onClick={() => {
            setSortBy("status");
            setAnchorEl(null);
          }}
        >
          <ListItemIcon>
            <FaInfoCircle />
          </ListItemIcon>

          <ListItemText primary="Status" />
        </MenuItem>

        <Divider />

        <MenuItem
          onClick={() => {
            setSortDirection(
              sortDirection === "asc"
                ? "desc"
                : "asc"
            );

            setAnchorEl(null);
          }}
        >
          <ListItemIcon>
            {sortDirection === "asc" ? "↑" : "↓"}
          </ListItemIcon>

          <ListItemText
            primary={
              sortDirection === "asc"
                ? "Ascending"
                : "Descending"
            }
          />
        </MenuItem>
      </Menu>

      {/* BOOKINGS LIST */}

      {filteredBookings.length === 0 ? (
        <Paper
          sx={{
            p: 6,
            textAlign: "center",
            borderRadius: "20px",
          }}
        >
          <Box fontSize={48} mb={2}>
            📭
          </Box>

          <Typography
            variant="h6"
            mt={2}
            color="text.secondary"
          >
            No bookings found
          </Typography>

          <Typography color="text.secondary">
            {tabValue === 0
              ? "No new booking requests"
              : tabValue === 1
              ? "No active jobs"
              : "No booking history"}
          </Typography>
        </Paper>
      ) : (
        <Fade in>
          <Box>
            {paginatedBookings.map((booking) => {
              const meta = getStatusMeta(
                booking.status
              );

              const status = String(
                booking.status || ""
              ).toUpperCase();

              const timeRemaining =
                getTimeRemaining(
                  booking.scheduledAt
                );

              const bookingId =
                getBookingId(booking);

              const isFinished =
                HISTORY_STATUSES.includes(status);

              return (
                <Grow
                  in
                  key={getBookingKey(booking)}
                >
                  <Card sx={cardStyle(meta.color)}>
                    <LinearProgress
                      variant="determinate"
                      value={meta.progress}
                      sx={{
                        height: 4,
                        bgcolor: themeColors.lightGray,
                        "& .MuiLinearProgress-bar": {
                          bgcolor: meta.color,
                        },
                      }}
                    />

                    <CardContent sx={{ p: 3 }}>
                      {/* BOOKING HEADER */}

                      <Box
                        display="flex"
                        justifyContent="space-between"
                        alignItems="flex-start"
                        mb={2}
                      >
                        <Box
                          display="flex"
                          alignItems="center"
                          gap={2}
                        >
                          <Avatar
                            sx={{
                              bgcolor: meta.color,
                              color: "white",
                            }}
                          >
                            {meta.icon}
                          </Avatar>

                          <Box>
                            <Typography
                              variant="h6"
                              fontWeight={900}
                            >
                              {booking.customerName ||
                                "Customer"}
                            </Typography>

                            <Box
                              display="flex"
                              alignItems="center"
                              gap={1}
                              flexWrap="wrap"
                            >
                              <Chip
                                size="small"
                                label={meta.label}
                                sx={{
                                  bgcolor: meta.color,
                                  color: "white",
                                  fontWeight: 600,
                                }}
                              />

                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                ID:{" "}
                                {String(
                                  bookingId || ""
                                ).substring(0, 8)}
                                ...
                              </Typography>
                            </Box>
                          </Box>
                        </Box>

                        <IconButton
                          onClick={() =>
                            handleViewDetails(booking)
                          }
                        >
                          <FaEllipsisV />
                        </IconButton>
                      </Box>

                      {/* SERVICE AND SCHEDULE */}

                      <Grid
                        container
                        spacing={2}
                        mb={2}
                      >
                        <Grid item xs={12} sm={6}>
                          <Box
                            display="flex"
                            alignItems="center"
                            gap={1}
                          >
                            <FaTools
                              color={themeColors.primary}
                            />

                            <Typography variant="body2">
                              <strong>Service:</strong>{" "}
                              {booking.serviceType ||
                                "Not specified"}
                            </Typography>
                          </Box>
                        </Grid>

                        <Grid item xs={12} sm={6}>
                          <Box
                            display="flex"
                            alignItems="center"
                            gap={1}
                            flexWrap="wrap"
                          >
                            <FaClock
                              color={themeColors.warning}
                            />

                            <Typography variant="body2">
                              <strong>Scheduled:</strong>{" "}
                              {formatDateTime(
                                booking.scheduledAt ||
                                  booking.createdAt
                              )}
                            </Typography>

                            {timeRemaining &&
                              !isFinished && (
                                <Chip
                                  size="small"
                                  label={timeRemaining}
                                  color={
                                    timeRemaining ===
                                    "Overdue"
                                      ? "error"
                                      : "default"
                                  }
                                  variant="outlined"
                                />
                              )}
                          </Box>
                        </Grid>
                      </Grid>

                      {/* SLA TIMER */}

                      {booking.scheduledAt &&
                        !isFinished && (
                          <Box mb={2}>
                            <SLATimer
                              scheduledAt={
                                booking.scheduledAt
                              }
                            />
                          </Box>
                        )}

                      {/* ADDRESS */}

                      {booking.address && (
                        <Box
                          display="flex"
                          alignItems="center"
                          gap={1}
                          mb={2}
                          p={1.5}
                          bgcolor={themeColors.lightGray}
                          borderRadius="12px"
                        >
                          <FaMapMarkerAlt
                            color={themeColors.danger}
                          />

                          <Typography
                            variant="body2"
                            flex={1}
                          >
                            {booking.address}
                          </Typography>

                          <Tooltip title="Get Directions">
                            <IconButton
                              size="small"
                              onClick={() =>
                                handleGetDirections(
                                  booking.address
                                )
                              }
                            >
                              <FaExternalLinkAlt
                                size={12}
                              />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      )}

                      {/* CUSTOMER CONTACT */}

                      {(booking.customerPhone ||
                        booking.customerEmail) && (
                        <Box
                          display="flex"
                          gap={2}
                          mb={2}
                          flexWrap="wrap"
                        >
                          {booking.customerPhone && (
                            <Chip
                              icon={<FaPhone />}
                              label={
                                booking.customerPhone
                              }
                              variant="outlined"
                              size="small"
                              onClick={() =>
                                window.open(
                                  `tel:${booking.customerPhone}`
                                )
                              }
                              clickable
                            />
                          )}

                          {booking.customerEmail && (
                            <Chip
                              icon={<FaEnvelope />}
                              label={
                                booking.customerEmail
                              }
                              variant="outlined"
                              size="small"
                              onClick={() =>
                                window.open(
                                  `mailto:${booking.customerEmail}`
                                )
                              }
                              clickable
                            />
                          )}
                        </Box>
                      )}

                      {/* AMOUNT */}

                      {getAmount(
                        booking.totalAmount
                      ) > 0 && (
                        <Box
                          display="flex"
                          justifyContent="flex-end"
                          mb={1}
                        >
                          <Chip
                            icon={<FaRupeeSign />}
                            label={`₹${getAmount(
                              booking.totalAmount
                            ).toFixed(2)}`}
                            color="success"
                            variant="filled"
                          />
                        </Box>
                      )}

                      {/* ACTION BUTTONS */}

                      <Box
                        display="flex"
                        gap={2}
                        flexWrap="wrap"
                        mt={2}
                      >
                        {/* ACCEPT AND REJECT */}

                        {NEW_STATUSES.includes(
                          status
                        ) && (
                          <>
                            <Button
                              variant="contained"
                              color="success"
                              onClick={() =>
                                handleAccept(bookingId)
                              }
                              startIcon={
                                <FaCheckCircle />
                              }
                            >
                              Accept
                            </Button>

                            <Button
                              variant="outlined"
                              color="error"
                              onClick={() => {
                                setRejectingBookingId(
                                  bookingId
                                );

                                setRejectionReason("");

                                setRejectionDialogOpen(
                                  true
                                );
                              }}
                              startIcon={
                                <FaTimesCircle />
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}

                        {/* ACCEPTED */}

                        {status === "ACCEPTED" && (
                          <>
                            <Button
                              variant="contained"
                              color="primary"
                              onClick={() =>
                                handleStartTravel(
                                  bookingId
                                )
                              }
                              startIcon={
                                <FaMapMarkerAlt />
                              }
                            >
                              Start Travel
                            </Button>

                            <Button
                              variant="contained"
                              color="success"
                              onClick={() =>
                                handleStart(bookingId)
                              }
                              startIcon={<FaPlay />}
                            >
                              Start Job
                            </Button>
                          </>
                        )}

                        {/* TRAVELING */}

                        {status ===
                          "PROVIDER_STARTED" && (
                          <Button
                            variant="contained"
                            color="success"
                            onClick={() =>
                              handleStart(bookingId)
                            }
                            startIcon={<FaPlay />}
                          >
                            Start Job
                          </Button>
                        )}

                        {/* STARTED */}

                        {status === "STARTED" && (
                          <Button
                            variant="contained"
                            color="success"
                            onClick={() =>
                              openCompletionDialog(
                                bookingId,
                                booking.totalAmount ||
                                  booking.serviceCharge
                              )
                            }
                            startIcon={
                              <FaCheckCircle />
                            }
                          >
                            Complete Job
                          </Button>
                        )}

                        {/* COMPLETED BY PROVIDER */}

                        {status ===
                          "COMPLETED_BY_PROVIDER" && (
                          <Chip
                            icon={<FaClock />}
                            label="Awaiting Customer Confirmation"
                            color="warning"
                            sx={{ height: 36 }}
                          />
                        )}

                        {/* CHAT */}

                        <Button
                          variant="outlined"
                          onClick={() =>
                            handleOpenChat(booking)
                          }
                          startIcon={<FaComments />}
                        >
                          Chat
                        </Button>

                        {/* DETAILS */}

                        <Button
                          variant="outlined"
                          onClick={() =>
                            handleViewDetails(booking)
                          }
                          startIcon={<FaInfoCircle />}
                        >
                          Details
                        </Button>
                      </Box>

                      {/* PROVIDER NOTES */}

                      {booking.providerNotes && (
                        <Box
                          mt={2}
                          p={1.5}
                          bgcolor={themeColors.lightGray}
                          borderRadius="8px"
                        >
                          <Typography
                            variant="caption"
                            color="text.secondary"
                          >
                            Your notes:
                          </Typography>

                          <Typography variant="body2">
                            {booking.providerNotes}
                          </Typography>
                        </Box>
                      )}
                    </CardContent>
                  </Card>
                </Grow>
              );
            })}
          </Box>
        </Fade>
      )}

      {/* =================================================
          PAGINATION
      ================================================= */}

      {filteredBookings.length > 0 && (
        <Paper
          sx={{
            mt: 2,
            borderRadius: 2,
            overflow: "hidden",
          }}
        >
          <TablePagination
            component="div"
            count={filteredBookings.length}
            page={page}
            onPageChange={(event, newPage) =>
              setPage(newPage)
            }
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(
                parseInt(event.target.value, 10)
              );

              setPage(0);
            }}
            rowsPerPageOptions={[5, 10, 25, 50]}
          />
        </Paper>
      )}

      {/* =================================================
          COMPLETE JOB DIALOG
      ================================================= */}

      <Dialog
        open={completionDialogOpen}
        onClose={() => {
          if (!completing) {
            setCompletionDialogOpen(false);
          }
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Complete Job
        </DialogTitle>

        <DialogContent>
          <Stack spacing={3} mt={2}>
            <TextField
              label="Final Amount (₹)"
              type="number"
              fullWidth
              value={completionData.finalAmount}
              onChange={(event) =>
                setCompletionData((previous) => ({
                  ...previous,
                  finalAmount:
                    event.target.value === ""
                      ? ""
                      : Number(event.target.value),
                }))
              }
              inputProps={{
                min: 0,
                step: "0.01",
              }}
              InputProps={{
                startAdornment: (
                  <FaRupeeSign
                    style={{
                      marginRight: 8,
                      color: "#94a3b8",
                    }}
                  />
                ),
              }}
              helperText="Enter the final amount for this job"
            />

            <TextField
              label="Work Notes (Optional)"
              multiline
              rows={3}
              fullWidth
              value={completionData.notes}
              onChange={(event) =>
                setCompletionData((previous) => ({
                  ...previous,
                  notes: event.target.value,
                }))
              }
              placeholder="Describe the work done, parts used, etc."
            />
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() =>
              setCompletionDialogOpen(false)
            }
            disabled={completing}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            color="success"
            onClick={handleComplete}
            disabled={
              completing ||
              getAmount(completionData.finalAmount) <= 0
            }
            startIcon={
              completing ? (
                <CircularProgress
                  size={18}
                  color="inherit"
                />
              ) : (
                <FaCheckCircle />
              )
            }
          >
            {completing
              ? "Completing..."
              : "Complete Job"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* =================================================
          REJECTION DIALOG
      ================================================= */}

      <Dialog
        open={rejectionDialogOpen}
        onClose={() => {
          if (!rejecting) {
            setRejectionDialogOpen(false);
          }
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Reject Booking
        </DialogTitle>

        <DialogContent>
          <TextField
            label="Reason for Rejection"
            multiline
            rows={3}
            fullWidth
            value={rejectionReason}
            onChange={(event) =>
              setRejectionReason(event.target.value)
            }
            placeholder="Please provide a reason..."
            sx={{ mt: 2 }}
          />
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() =>
              setRejectionDialogOpen(false)
            }
            disabled={rejecting}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            color="error"
            onClick={handleReject}
            disabled={
              rejecting ||
              !rejectionReason.trim()
            }
            startIcon={
              rejecting ? (
                <CircularProgress
                  size={18}
                  color="inherit"
                />
              ) : (
                <FaTimesCircle />
              )
            }
          >
            {rejecting
              ? "Rejecting..."
              : "Confirm Rejection"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* =================================================
          BOOKING DETAILS MODAL
      ================================================= */}

      <Dialog
        open={detailsModalOpen}
        onClose={() =>
          setDetailsModalOpen(false)
        }
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Booking Details
        </DialogTitle>

        <DialogContent dividers>
          {selectedBookingForDetails && (
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                >
                  Customer
                </Typography>

                <Typography variant="body1" gutterBottom>
                  {selectedBookingForDetails.customerName ||
                    "Customer"}
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                >
                  Service
                </Typography>

                <Typography variant="body1" gutterBottom>
                  {selectedBookingForDetails.serviceType ||
                    "Not specified"}
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                >
                  Scheduled Time
                </Typography>

                <Typography variant="body1" gutterBottom>
                  {formatDateTime(
                    selectedBookingForDetails.scheduledAt
                  )}
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                >
                  Status
                </Typography>

                <Chip
                  size="small"
                  label={
                    getStatusMeta(
                      selectedBookingForDetails.status
                    ).label
                  }
                  sx={{
                    bgcolor: getStatusMeta(
                      selectedBookingForDetails.status
                    ).color,
                    color: "white",
                  }}
                />
              </Grid>

              <Grid item xs={12}>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                >
                  Address
                </Typography>

                <Typography variant="body1" gutterBottom>
                  {selectedBookingForDetails.address ||
                    "Not specified"}
                </Typography>

                {selectedBookingForDetails.address && (
                  <Button
                    size="small"
                    startIcon={<FaExternalLinkAlt />}
                    onClick={() =>
                      handleGetDirections(
                        selectedBookingForDetails.address
                      )
                    }
                  >
                    Get Directions
                  </Button>
                )}
              </Grid>

              {selectedBookingForDetails.customerPhone && (
                <Grid item xs={12} sm={6}>
                  <Typography
                    variant="subtitle2"
                    color="text.secondary"
                  >
                    Phone
                  </Typography>

                  <Typography variant="body1" gutterBottom>
                    {selectedBookingForDetails.customerPhone}
                  </Typography>
                </Grid>
              )}

              {selectedBookingForDetails.customerEmail && (
                <Grid item xs={12} sm={6}>
                  <Typography
                    variant="subtitle2"
                    color="text.secondary"
                  >
                    Email
                  </Typography>

                  <Typography variant="body1" gutterBottom>
                    {selectedBookingForDetails.customerEmail}
                  </Typography>
                </Grid>
              )}

              {getAmount(
                selectedBookingForDetails.totalAmount
              ) > 0 && (
                <Grid item xs={12} sm={6}>
                  <Typography
                    variant="subtitle2"
                    color="text.secondary"
                  >
                    Total Amount
                  </Typography>

                  <Typography variant="body1" gutterBottom>
                    ₹
                    {getAmount(
                      selectedBookingForDetails.totalAmount
                    ).toFixed(2)}
                  </Typography>
                </Grid>
              )}

              {selectedBookingForDetails.providerNotes && (
                <Grid item xs={12}>
                  <Typography
                    variant="subtitle2"
                    color="text.secondary"
                  >
                    Your Notes
                  </Typography>

                  <Typography variant="body1" gutterBottom>
                    {selectedBookingForDetails.providerNotes}
                  </Typography>
                </Grid>
              )}
            </Grid>
          )}
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() =>
              setDetailsModalOpen(false)
            }
          >
            Close
          </Button>

          {selectedBookingForDetails && (
            <Button
              onClick={() =>
                handleOpenChat(
                  selectedBookingForDetails
                )
              }
              startIcon={<FaComments />}
            >
              Chat
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* =================================================
          CHAT DRAWER
      ================================================= */}

      {selectedBookingForChat && (
        <ChatDrawer
          open={isChatOpen}
          onClose={() =>
            setIsChatOpen(false)
          }
          bookingId={getBookingId(
            selectedBookingForChat
          )}
          currentUser={{
            id: profile?.id,
            fullName: profile?.fullName,
            role: "provider",
          }}
          recipientName={
            selectedBookingForChat.customerName
          }
        />
      )}

      {/* =================================================
          SNACKBAR
      ================================================= */}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={closeSnackbar}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
      >
        <Alert
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: "100%" }}
          onClose={closeSnackbar}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ProviderDashboard;