// src/pages/Provider/ProviderDashboard.jsx
// FIXED VERSION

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
  FaTimesCircle, // ✅ FIX: Reject button sathi correct icon
  FaExclamationTriangle,
  FaPlusCircle,
  FaSync,
} from "react-icons/fa";

import ChatDrawer from "../../components/chat/ChatDrawer";
import SLATimer from "../../components/common/SLATimer";

/* ================= THEME ================= */
const themeColors = {
  primary: "#6366f1",
  success: "#10b981",
  warning: "#f59e0b",
  danger: "#ef4444",
  dark: "#1e293b",
  bg: "#f8fafc",
  lightGray: "#e2e8f0",
};

/* ================= STATUS GROUPS ================= */
const NEW_STATUSES = ["REQUESTED", "PENDING", "ASSIGNED"];
const ACTIVE_STATUSES = [
  "ACCEPTED",
  "PROVIDER_STARTED",
  "STARTED",
  "COMPLETED_BY_PROVIDER",
];
const HISTORY_STATUSES = ["COMPLETED", "CANCELLED", "REJECTED"];

/* ================= CARD STYLE ================= */
const cardStyle = (statusColor) => ({
  p: 0,
  mb: 3,
  borderRadius: "20px",
  overflow: "hidden",
  transition: "all 0.3s ease",
  "&:hover": {
    transform: "translateY(-5px)",
    boxShadow: "0 15px 30px rgba(0,0,0,0.08)",
  },
  border: "1px solid #e2e8f0",
  borderLeft: `10px solid ${statusColor}`,
  position: "relative",
});

/* ================= STATUS META ================= */
// ✅ FIX: component baher kaadhla, mhanje re-render la navin function banat nahi
const getStatusMeta = (status) => {
  const s = status?.toUpperCase();

  const meta = {
    REQUESTED: { color: themeColors.warning, label: "New Request", icon: "🆕", action: "Accept/Reject", progress: 10 },
    PENDING: { color: themeColors.warning, label: "Pending", icon: "⏳", action: "Accept/Reject", progress: 10 },
    ASSIGNED: { color: themeColors.primary, label: "Assigned", icon: "📋", action: "Accept/Reject", progress: 20 },
    ACCEPTED: { color: themeColors.primary, label: "Accepted", icon: "✅", action: "Start Job", progress: 30 },
    PROVIDER_STARTED: { color: "#8b5cf6", label: "Traveling", icon: "🚗", action: "On the way", progress: 40 },
    STARTED: { color: "#8b5cf6", label: "In Progress", icon: "🔧", action: "Complete Job", progress: 60 },
    COMPLETED_BY_PROVIDER: { color: themeColors.success, label: "Completed (Waiting)", icon: "⏰", action: "Awaiting Confirmation", progress: 90 },
    COMPLETED: { color: themeColors.success, label: "Verified", icon: "✨", action: "Done", progress: 100 },
    CANCELLED: { color: themeColors.danger, label: "Cancelled", icon: "❌", action: "Cancelled", progress: 0 },
    REJECTED: { color: themeColors.danger, label: "Rejected", icon: "🚫", action: "Rejected", progress: 0 },
  };

  return meta[s] || { color: "#64748b", label: s || "Unknown", icon: "📌", action: "", progress: 0 };
};

const formatDateTime = (dateString) => {
  if (!dateString) return "Not scheduled";
  try {
    const date = new Date(dateString);
    return date.toLocaleString(undefined, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (e) {
    return String(dateString);
  }
};

const getTimeRemaining = (scheduledAt) => {
  if (!scheduledAt) return "";
  const diffMs = new Date(scheduledAt) - new Date();

  if (diffMs < 0) return "Overdue";

  const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (diffHrs > 24) {
    const days = Math.floor(diffHrs / 24);
    return `${days} day${days > 1 ? "s" : ""} left`;
  } else if (diffHrs > 0) {
    return `${diffHrs}h ${diffMins}m left`;
  }
  return `${diffMins}m left`;
};

/* ================= MAIN COMPONENT ================= */
const ProviderDashboard = () => {
  const { user, isAuthenticated, logout, token, refreshToken } = useAuth();
  const navigate = useNavigate();

  const stompClient = useRef(null);
  const audioRef = useRef(null);
  const initialLoadDone = useRef(false);
  const refreshInProgress = useRef(false);
  // ✅ FIX: latest token always ref madhe, mhanje reconnect la junha token vaparla jaat nahi
  const tokenRef = useRef(token);
  tokenRef.current = token;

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
  const [selectedBookingForChat, setSelectedBookingForChat] = useState(null);
  const [selectedBookingForDetails, setSelectedBookingForDetails] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [completionDialogOpen, setCompletionDialogOpen] = useState(false);
  const [completionData, setCompletionData] = useState({
    notes: "",
    finalAmount: 0,
    bookingId: null,
  });
  const [rejectionDialogOpen, setRejectionDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectingBookingId, setRejectingBookingId] = useState(null);
  const [roleCheckDone, setRoleCheckDone] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(true);

  // Pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const showSnackbar = useCallback((message, severity = "success") => {
    setSnackbar({ open: true, message, severity });
  }, []);

  const closeSnackbar = () => setSnackbar((s) => ({ ...s, open: false }));

  // ==========================================================
  // ROLE VALIDATION
  // ==========================================================
  useEffect(() => {
    if (!isAuthenticated || !token) {
      navigate("/login", {
        state: { from: "/dashboard/provider", role: "provider" },
      });
      return;
    }

    // user adhun load hot asel tar wait kara
    if (!user) return;

    const userRole = String(user.role || "").toUpperCase();
    // ✅ FIX: PROVIDER, SERVICE_PROVIDER, ROLE_PROVIDER, ROLE_SERVICE_PROVIDER sagle cover
    const hasValidRole = /(^|_)PROVIDER$/.test(userRole);

    if (!hasValidRole) {
      setIsAuthorized(false);
      setRoleCheckDone(true); // ✅ FIX: aadhi ithe true hot navhta, mhanun Access Denied screen disat navhti
      showSnackbar(
        `Access Denied: You are logged in as ${user.role || "Unknown"}. Provider access required.`,
        "error"
      );
      const t = setTimeout(() => {
        navigate("/", {
          state: {
            error: `Access Denied: You are logged in as ${user.role || "Unknown"}. Provider access required.`,
          },
        });
      }, 3000);
      return () => clearTimeout(t);
    }

    setIsAuthorized(true);
    setRoleCheckDone(true);
  }, [isAuthenticated, user, navigate, token, showSnackbar]);

  // ==========================================================
  // AUDIO
  // ==========================================================
  useEffect(() => {
    const audio = new Audio();
    audio.src = "/notification.mp3";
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
      console.debug("Notification sound play failed:", error.message);
    }
  }, []);

  // ==========================================================
  // STATS
  // ==========================================================
  const stats = useMemo(() => {
    const completed = bookings.filter((b) =>
      ["COMPLETED", "COMPLETED_BY_PROVIDER"].includes(b.status?.toUpperCase())
    );

    const today = new Date().toDateString();
    const todayEarnings = completed
      .filter(
        (b) =>
          new Date(b.completedAt || b.updatedAt || b.createdAt).toDateString() === today
      )
      .reduce((acc, b) => acc + (b.totalAmount || 0), 0);

    const pendingAmount = bookings
      .filter((b) => b.status?.toUpperCase() === "COMPLETED_BY_PROVIDER")
      .reduce((acc, b) => acc + (b.totalAmount || 0), 0);

    const averageRating =
      completed.length > 0
        ? completed.reduce((acc, b) => acc + (b.customerRating || 0), 0) / completed.length
        : 0;

    // ✅ FIX: rating nehmi number mhanun handle kela (.toFixed crash tala)
    const ratingValue = Number(profile?.rating) || averageRating || 5;

    return {
      totalEarnings: completed.reduce((acc, b) => acc + (b.totalAmount || 0), 0),
      todayEarnings,
      pendingAmount,
      jobsFinished: completed.length,
      activeJobs: bookings.filter((b) =>
        ["ACCEPTED", "PROVIDER_STARTED", "STARTED"].includes(b.status?.toUpperCase())
      ).length,
      rating: ratingValue.toFixed(1),
      completionRate: bookings.length
        ? ((completed.length / bookings.length) * 100).toFixed(1)
        : "0.0",
      totalBookings: bookings.length,
    };
  }, [bookings, profile]);

  const newCount = useMemo(
    () => bookings.filter((b) => NEW_STATUSES.includes(b.status?.toUpperCase())).length,
    [bookings]
  );
  const activeCount = useMemo(
    () => bookings.filter((b) => ACTIVE_STATUSES.includes(b.status?.toUpperCase())).length,
    [bookings]
  );

  // ==========================================================
  // FILTER AND SORT  (✅ FIX: state + useEffect aivaji useMemo)
  // ==========================================================
  const filteredBookings = useMemo(() => {
    let filtered = bookings.filter((b) => {
      const s = b.status?.toUpperCase();
      if (tabValue === 0) return NEW_STATUSES.includes(s);
      if (tabValue === 1) return ACTIVE_STATUSES.includes(s);
      return HISTORY_STATUSES.includes(s);
    });

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      // ✅ FIX: String() vaparla, bookingId number asla tari crash hot nahi
      filtered = filtered.filter(
        (b) =>
          String(b.customerName || "").toLowerCase().includes(query) ||
          String(b.address || "").toLowerCase().includes(query) ||
          String(b.serviceType || "").toLowerCase().includes(query) ||
          String(b.bookingId || b.id || "").toLowerCase().includes(query)
      );
    }

    const dir = sortDirection === "asc" ? 1 : -1;

    return [...filtered].sort((a, b) => {
      let aVal;
      let bVal;

      switch (sortBy) {
        case "scheduledAt":
          aVal = new Date(a.scheduledAt || a.createdAt).getTime() || 0;
          bVal = new Date(b.scheduledAt || b.createdAt).getTime() || 0;
          break;
        case "customerName":
          aVal = String(a.customerName || "").toLowerCase();
          bVal = String(b.customerName || "").toLowerCase();
          break;
        case "totalAmount":
          aVal = a.totalAmount || 0;
          bVal = b.totalAmount || 0;
          break;
        case "status":
          aVal = String(a.status || "");
          bVal = String(b.status || "");
          break;
        default:
          aVal = new Date(a.createdAt).getTime() || 0;
          bVal = new Date(b.createdAt).getTime() || 0;
      }

      if (aVal === bVal) return 0;
      return aVal > bVal ? dir : -dir;
    });
  }, [bookings, tabValue, searchQuery, sortBy, sortDirection]);

  // ✅ FIX: tab/search badalla ki page 0 var jaa, nahitar rikami page disate
  useEffect(() => {
    setPage(0);
  }, [tabValue, searchQuery, sortBy, sortDirection]);

  // ==========================================================
  // WEBSOCKET
  // ✅ FIX: manual handleReconnect kaadhla (STOMP cha reconnectDelay already reconnect karto,
  //         donhi ekatra chalale tar double connection banayche)
  // ==========================================================
  const connectWebSocket = useCallback(
    (providerId) => {
      if (stompClient.current?.active) return;

      // Vite production API URL. SockJS expects an HTTP(S) URL, not WS/WSS.
      // Supports VITE_API_BASE_URL with or without the /quickks context path.
      const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || "https://api.quickks.in";
      let apiUrl;
      try {
        apiUrl = new URL(rawBaseUrl);
      } catch (error) {
        console.error("Invalid VITE_API_BASE_URL:", rawBaseUrl, error);
        showSnackbar("Invalid API URL configuration.", "error");
        return;
      }
      const basePath = apiUrl.pathname.replace(/\/+$/, "");
      const contextPath = basePath.endsWith("/quickks") ? basePath : `${basePath}/quickks`;
      const socketUrl = `${apiUrl.origin}${contextPath}/ws`;
      console.log("Provider WebSocket URL:", socketUrl);

      const client = new Client({
        webSocketFactory: () =>
          new SockJS(`${socketUrl}?token=${tokenRef.current || ""}`),
        // ✅ FIX: prati connect/reconnect veli latest token header madhe
        beforeConnect: () => {
          client.connectHeaders = tokenRef.current
            ? { Authorization: `Bearer ${tokenRef.current}` }
            : {};
        },
        reconnectDelay: 5000,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,

        onConnect: () => {
          console.log("✅ WebSocket Connected:", providerId);

          client.subscribe(`/topic/provider/${providerId}/updates`, (message) => {
            try {
              const updated = JSON.parse(message.body);
              playNotificationSound();

              const sameBooking = (b) =>
                (updated.bookingId && b.bookingId === updated.bookingId) ||
                (updated.id && b.id === updated.id);

              setBookings((prev) =>
                prev.some(sameBooking)
                  ? prev.map((b) => (sameBooking(b) ? { ...b, ...updated } : b))
                  : [updated, ...prev]
              );

              showSnackbar(
                `🔔 Live Update: Booking ${updated.bookingId || updated.id}`,
                "info"
              );
            } catch (e) {
              console.error("Error processing WebSocket message:", e);
            }
          });
        },

        onStompError: (frame) => console.error("❌ STOMP Error:", frame),
        onWebSocketError: (error) => console.error("❌ WebSocket Error:", error),
      });

      stompClient.current = client;
      client.activate();
    },
    [playNotificationSound, showSnackbar]
  );

  // ==========================================================
  // LOAD DASHBOARD
  // ==========================================================
  const forceLogout = useCallback(() => {
    showSnackbar("Session expired. Please login again.", "error");
    setTimeout(() => {
      logout();
      navigate("/login");
    }, 2000);
  }, [logout, navigate, showSnackbar]);

  const loadDashboard = useCallback(
    async (showRefreshIndicator = false, retried = false) => {
      if (refreshInProgress.current) return;
      refreshInProgress.current = true;

      try {
        if (showRefreshIndicator) setRefreshing(true);
        else setLoading(true);

        if (!tokenRef.current) {
          forceLogout();
          return;
        }

        // ---------- PROFILE ----------
        // ✅ FIX (MAIN BUG): state `profile` aivaji local variable vaparla.
        //    Aadhi `if (profile)` null asaycha, mhanun bookings kadhich load hot navhte.
        let profileData = null;

        try {
          const profileRes = await api.get("/api/v1/providers/me");
          profileData = profileRes.data?.data || profileRes.data || null;
          if (profileData) setProfile(profileData);
        } catch (profileErr) {
          const status = profileErr.response?.status;

          if (status === 404) {
            showSnackbar(
              "You haven't created a provider profile yet. Please complete your profile.",
              "warning"
            );
            setTimeout(() => navigate("/provider/create-profile"), 2000);
            return;
          }

          if (status === 401 && !retried) {
            // ✅ FIX: recursion aadhi flag reset kela, nahitar nested call skip vhaycha
            refreshInProgress.current = false;
            const refreshResult = await refreshToken();
            if (refreshResult?.success) {
              return loadDashboard(showRefreshIndicator, true);
            }
            forceLogout();
            return;
          }

          throw profileErr;
        }

        if (!profileData) return;

        // ---------- BOOKINGS ----------
        try {
          const bookingRes = await api.get("/api/v1/bookings/provider/bookings");
          const bookingData = bookingRes.data?.data || bookingRes.data || [];
          const list = Array.isArray(bookingData) ? bookingData : bookingData?.content || [];
          setBookings(list);
        } catch (bookingErr) {
          console.warn("Could not load bookings:", bookingErr);
          setBookings([]);
          if (bookingErr.response?.status !== 404) {
            showSnackbar("Could not load bookings. Please refresh.", "warning");
          }
        }

        // ---------- WEBSOCKET ----------
        const providerId = profileData.id || profileData.providerId || profileData.userId;
        if (providerId) connectWebSocket(providerId);
      } catch (err) {
        console.error("❌ Dashboard Load Error:", err);

        if (err.response?.status === 401) {
          forceLogout();
        } else if (err.response?.status === 500) {
          showSnackbar("Server error. Please try again later.", "error");
        } else {
          showSnackbar(
            err.response?.data?.message || err.response?.data?.error || "Dashboard load failed",
            "error"
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
        refreshInProgress.current = false;
      }
    },
    // ✅ FIX: `profile` dependency kaadhli (tichyamule loadDashboard badalat hota ani WebSocket band vhaycha)
    [connectWebSocket, navigate, refreshToken, forceLogout, showSnackbar]
  );

  // Initial load
  useEffect(() => {
    if (isAuthorized && roleCheckDone && !initialLoadDone.current) {
      initialLoadDone.current = true;
      loadDashboard();
    }
  }, [loadDashboard, isAuthorized, roleCheckDone]);

  // ✅ FIX: cleanup vegla effect madhe, fakt unmount la chalto
  useEffect(() => {
    return () => {
      if (stompClient.current) {
        stompClient.current.deactivate();
        stompClient.current = null;
      }
    };
  }, []);

  // ==========================================================
  // ACTION HANDLERS
  // ==========================================================
  const runAction = async (request, successMsg, failMsg, severity = "success") => {
    try {
      await request();
      showSnackbar(successMsg, severity);
      await loadDashboard(true);
      return true;
    } catch (err) {
      console.error(`❌ ${failMsg}:`, err);
      showSnackbar(err.response?.data?.message || failMsg, "error");
      return false;
    }
  };

  const handleAccept = (bookingId) =>
    runAction(
      () => api.patch(`/api/v1/bookings/provider/${bookingId}/accept`),
      "✅ Booking Accepted Successfully",
      "Failed to accept booking"
    );

  const handleReject = async () => {
    if (!rejectingBookingId || !rejectionReason.trim()) {
      showSnackbar("Please provide a reason for rejection", "warning");
      return;
    }

    const ok = await runAction(
      () =>
        api.patch(`/api/v1/bookings/provider/${rejectingBookingId}/reject`, {
          reason: rejectionReason,
        }),
      "✅ Booking Rejected",
      "Failed to reject booking"
    );

    if (ok) {
      setRejectionDialogOpen(false);
      setRejectionReason("");
      setRejectingBookingId(null);
    }
  };

  const handleStart = (bookingId) =>
    runAction(
      () => api.patch(`/api/v1/bookings/provider/${bookingId}/start-service`),
      "✅ Job Started Successfully",
      "Failed to start job"
    );

  const handleStartTravel = (bookingId) =>
    runAction(
      () => api.patch(`/api/v1/bookings/provider/${bookingId}/start-travel`),
      "🚗 On the way to location",
      "Failed to update travel status",
      "info"
    );

  const openCompletionDialog = (bookingId, estimatedAmount) => {
    setCompletionData({
      notes: "",
      finalAmount: estimatedAmount || 0,
      bookingId,
    });
    setCompletionDialogOpen(true);
  };

  const handleComplete = async () => {
    if (!completionData.bookingId) {
      showSnackbar("No booking selected", "error");
      return;
    }

    if (completionData.finalAmount <= 0) {
      showSnackbar("Please enter a valid final amount greater than 0", "warning");
      return;
    }

    const ok = await runAction(
      () =>
        api.patch(`/api/v1/bookings/provider/${completionData.bookingId}/complete`, {
          notes: completionData.notes,
          finalAmount: completionData.finalAmount,
        }),
      "✅ Job Completed! Waiting for customer confirmation",
      "Failed to complete job"
    );

    if (ok) {
      setCompletionDialogOpen(false);
      setCompletionData({ notes: "", finalAmount: 0, bookingId: null });
    }
  };

  const handleOpenChat = (booking) => {
    setSelectedBookingForChat(booking);
    setIsChatOpen(true);
  };

  const handleViewDetails = (booking) => {
    setSelectedBookingForDetails(booking);
    setDetailsModalOpen(true);
  };

  const handleLogout = useCallback(() => {
    // ✅ FIX: localStorage.clear() kaadhla, logout() ch token vagaire saaf karto
    if (stompClient.current) {
      stompClient.current.deactivate();
      stompClient.current = null;
    }
    logout();
    navigate("/login");
  }, [logout, navigate]);

  const handleGetDirections = (address) => {
    if (!address) return;
    window.open(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
      "_blank"
    );
  };

  // ==========================================================
  // ACCESS DENIED RENDER
  // ==========================================================
  if (!isAuthorized && roleCheckDone) {
    return (
      <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "#f8fafc", p: 3 }}>
        <Paper sx={{ maxWidth: 500, width: "100%", p: 4, borderRadius: 4, textAlign: "center" }}>
          <Avatar sx={{ width: 80, height: 80, bgcolor: "#fee2e2", mx: "auto", mb: 2 }}>
            <FaExclamationTriangle size={40} color="#dc2626" />
          </Avatar>
          <Typography variant="h5" fontWeight={700} color="#1e293b" gutterBottom>
            Access Denied
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            You don't have permission to access this page.
          </Typography>
          <Alert severity="error" sx={{ mb: 3, textAlign: "left", borderRadius: 2 }}>
            <AlertTitle component="div">Role Mismatch</AlertTitle>
            <Typography variant="body2" component="div">
              <strong>Your Role:</strong> {user?.role || "Unknown"}
            </Typography>
            <Typography variant="body2" component="div">
              <strong>Required Role:</strong> Service Provider
            </Typography>
          </Alert>
          <Stack spacing={2}>
            <Button fullWidth variant="contained" onClick={() => navigate("/")} sx={{ bgcolor: "#6366f1" }}>
              Go to Home
            </Button>
            <Button fullWidth variant="outlined" onClick={handleLogout}>
              Logout & Switch Account
            </Button>
          </Stack>
        </Paper>
      </Box>
    );
  }

  // ==========================================================
  // LOADING STATE
  // ==========================================================
  if (loading) {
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
        {/* ✅ FIX: size sx madhe chalat nahi, prop mhanun dya */}
        <CircularProgress size={60} sx={{ color: themeColors.primary }} />
        <Typography color="text.secondary">Loading your dashboard...</Typography>
        <LinearProgress sx={{ width: 200, height: 6, borderRadius: 3 }} />
      </Box>
    );
  }

  // ==========================================================
  // NO PROFILE STATE
  // ==========================================================
  if (!profile) {
    return (
      <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "#f8fafc", p: 3 }}>
        <Container maxWidth="md">
          <Paper sx={{ p: 4, borderRadius: 4, textAlign: "center" }}>
            <Avatar sx={{ width: 80, height: 80, bgcolor: "#6366f1", mx: "auto", mb: 2 }}>
              <FaTools size={40} color="white" />
            </Avatar>
            <Typography variant="h5" sx={{ fontWeight: 700, color: "#1e293b", mb: 2 }}>
              No Provider Profile Found
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              You haven't created your provider profile yet. Complete your profile to start accepting jobs.
            </Typography>
            <Alert severity="info" sx={{ mb: 3, textAlign: "left", borderRadius: 2 }}>
              <AlertTitle component="div">What's Next?</AlertTitle>
              <Typography variant="body2" component="div">
                Create your provider profile with:
                <ul style={{ margin: "8px 0", paddingLeft: 20 }}>
                  <li>Your professional information</li>
                  <li>Service offerings and pricing</li>
                  <li>Location and service area</li>
                </ul>
              </Typography>
            </Alert>
            <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap">
              <Button
                variant="contained"
                onClick={() => navigate("/provider/create-profile")}
                startIcon={<FaPlusCircle />}
                sx={{ bgcolor: "#6366f1", "&:hover": { bgcolor: "#4f46e5" }, textTransform: "none", borderRadius: 2, py: 1.5, px: 4 }}
              >
                Create Provider Profile
              </Button>
              <Button
                variant="outlined"
                onClick={handleLogout}
                startIcon={<FaSignOutAlt />}
                sx={{ textTransform: "none", borderRadius: 2, py: 1.5, px: 4 }}
              >
                Logout
              </Button>
            </Stack>
          </Paper>
        </Container>
      </Box>
    );
  }

  // ==========================================================
  // MAIN UI
  // ==========================================================
  return (
    <Box p={{ xs: 2, md: 4 }} bgcolor={themeColors.bg} minHeight="100vh">
      {/* HEADER */}
      <Paper
        sx={{
          p: 3,
          mb: 4,
          borderRadius: "20px",
          background: `linear-gradient(135deg, ${themeColors.dark} 0%, ${themeColors.primary} 100%)`,
          color: "white",
        }}
      >
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
          <Box display="flex" alignItems="center" gap={2}>
            <Avatar
              sx={{
                width: 60,
                height: 60,
                bgcolor: "rgba(255,255,255,0.2)",
                border: "2px solid white",
                fontSize: 24,
              }}
            >
              {profile?.fullName?.charAt(0) || <FaUser />}
            </Avatar>
            <Box>
              <Typography variant="h4" fontWeight="900">
                Welcome, {profile?.fullName || "Provider"}!
              </Typography>
              <Typography sx={{ opacity: 0.9 }}>
                {profile?.serviceType || profile?.specialization || "Service Provider"} • ⭐ {stats.rating} Rating • {stats.totalBookings} Bookings
              </Typography>
            </Box>
          </Box>

          <Stack direction="row" spacing={2}>
            <Button
              variant="contained"
              sx={{ bgcolor: "rgba(255,255,255,0.2)", "&:hover": { bgcolor: "rgba(255,255,255,0.3)" } }}
              startIcon={refreshing ? <CircularProgress size={20} color="inherit" /> : <FaSync />}
              onClick={() => loadDashboard(true)}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>

            <Button
              variant="contained"
              sx={{ bgcolor: "rgba(255,255,255,0.2)", "&:hover": { bgcolor: "rgba(255,255,255,0.3)" } }}
              startIcon={<FaUser />}
              onClick={() => navigate("/provider/profile")}
            >
              Profile
            </Button>

            <IconButton sx={{ color: "white", bgcolor: "rgba(255,255,255,0.2)" }} onClick={handleLogout}>
              <FaSignOutAlt />
            </IconButton>
          </Stack>
        </Box>

        {/* Quick Stats Row */}
        <Grid container spacing={3} mt={2}>
          <Grid item xs={6} md={3}>
            <Box>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>Today's Earnings</Typography>
              <Typography variant="h6" fontWeight="800">₹{stats.todayEarnings.toFixed(2)}</Typography>
            </Box>
          </Grid>
          <Grid item xs={6} md={3}>
            <Box>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>Active Jobs</Typography>
              <Typography variant="h6" fontWeight="800">{stats.activeJobs}</Typography>
            </Box>
          </Grid>
          <Grid item xs={6} md={3}>
            <Box>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>Completion Rate</Typography>
              <Typography variant="h6" fontWeight="800">{stats.completionRate}%</Typography>
            </Box>
          </Grid>
          <Grid item xs={6} md={3}>
            <Box>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>Pending Amount</Typography>
              <Typography variant="h6" fontWeight="800">₹{stats.pendingAmount.toFixed(2)}</Typography>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {/* FILTERS AND TABS */}
      <Paper sx={{ p: 2, mb: 3, borderRadius: "16px" }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
          <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
            <Tab
              label={
                <Badge badgeContent={newCount} color="warning">
                  New Requests
                </Badge>
              }
            />
            <Tab
              label={
                <Badge badgeContent={activeCount} color="primary">
                  Active Jobs
                </Badge>
              }
            />
            <Tab label="History" />
          </Tabs>

          <Box display="flex" gap={1}>
            <TextField
              size="small"
              placeholder="Search customer, address, service..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{ minWidth: 200 }}
            />
            <IconButton onClick={(e) => setAnchorEl(e.currentTarget)}>
              <FaFilter />
            </IconButton>
          </Box>
        </Box>
      </Paper>

      {/* FILTER MENU */}
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
        <MenuItem disabled>
          <ListItemIcon><FaSort /></ListItemIcon>
          <ListItemText primary="Sort By" />
        </MenuItem>
        <MenuItem onClick={() => { setSortBy("scheduledAt"); setAnchorEl(null); }}>
          <ListItemIcon><FaCalendarDay /></ListItemIcon><ListItemText primary="Date & Time" />
        </MenuItem>
        <MenuItem onClick={() => { setSortBy("customerName"); setAnchorEl(null); }}>
          <ListItemIcon><FaUser /></ListItemIcon><ListItemText primary="Customer Name" />
        </MenuItem>
        <MenuItem onClick={() => { setSortBy("totalAmount"); setAnchorEl(null); }}>
          <ListItemIcon><FaRupeeSign /></ListItemIcon><ListItemText primary="Amount" />
        </MenuItem>
        <MenuItem onClick={() => { setSortBy("status"); setAnchorEl(null); }}>
          <ListItemIcon><FaInfoCircle /></ListItemIcon><ListItemText primary="Status" />
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => { setSortDirection(sortDirection === "asc" ? "desc" : "asc"); setAnchorEl(null); }}>
          <ListItemIcon>{sortDirection === "asc" ? "↑" : "↓"}</ListItemIcon>
          <ListItemText primary={sortDirection === "asc" ? "Ascending" : "Descending"} />
        </MenuItem>
      </Menu>

      {/* BOOKINGS LIST */}
      {filteredBookings.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: "center", borderRadius: "20px" }}>
          <Box fontSize={48} mb={2}>📭</Box>
          <Typography variant="h6" mt={2} color="text.secondary">No bookings found</Typography>
          <Typography color="text.secondary">
            {tabValue === 0 ? "No new booking requests" : tabValue === 1 ? "No active jobs" : "No booking history"}
          </Typography>
        </Paper>
      ) : (
        <Fade in>
          <Box>
            {filteredBookings
              .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
              .map((booking) => {
                const meta = getStatusMeta(booking.status);
                const status = booking.status?.toUpperCase();
                const timeRemaining = getTimeRemaining(booking.scheduledAt);
                const bookingId = booking.bookingId || booking.id;
                const isFinished = HISTORY_STATUSES.includes(status);

                return (
                  <Grow in key={bookingId}>
                    <Card sx={cardStyle(meta.color)}>
                      <LinearProgress
                        variant="determinate"
                        value={meta.progress}
                        sx={{ height: 4, bgcolor: themeColors.lightGray, "& .MuiLinearProgress-bar": { bgcolor: meta.color } }}
                      />

                      <CardContent sx={{ p: 3 }}>
                        <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                          <Box display="flex" alignItems="center" gap={2}>
                            <Avatar sx={{ bgcolor: meta.color, color: "white" }}>{meta.icon}</Avatar>
                            <Box>
                              <Typography variant="h6" fontWeight="900">{booking.customerName || "Customer"}</Typography>
                              <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
                                <Chip size="small" label={meta.label} sx={{ bgcolor: meta.color, color: "white", fontWeight: 600 }} />
                                {/* ✅ FIX: bookingId number asla tari crash nahi */}
                                <Typography variant="caption" color="text.secondary">
                                  ID: {String(bookingId).substring(0, 8)}...
                                </Typography>
                              </Box>
                            </Box>
                          </Box>
                          <IconButton onClick={() => handleViewDetails(booking)}><FaEllipsisV /></IconButton>
                        </Box>

                        <Grid container spacing={2} mb={2}>
                          <Grid item xs={12} sm={6}>
                            <Box display="flex" alignItems="center" gap={1}>
                              <FaTools color={themeColors.primary} />
                              <Typography variant="body2">
                                <strong>Service:</strong> {booking.serviceType || "Not specified"}
                              </Typography>
                            </Box>
                          </Grid>
                          <Grid item xs={12} sm={6}>
                            <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
                              <FaClock color={themeColors.warning} />
                              <Typography variant="body2">
                                <strong>Scheduled:</strong> {formatDateTime(booking.scheduledAt || booking.createdAt)}
                              </Typography>
                              {timeRemaining && !isFinished && (
                                <Chip size="small" label={timeRemaining} color={timeRemaining === "Overdue" ? "error" : "default"} variant="outlined" />
                              )}
                            </Box>
                          </Grid>
                        </Grid>

                        {booking.scheduledAt && !isFinished && (
                          <Box mb={2}><SLATimer scheduledAt={booking.scheduledAt} /></Box>
                        )}

                        {booking.address && (
                          <Box display="flex" alignItems="center" gap={1} mb={2} p={1.5} bgcolor={themeColors.lightGray} borderRadius="12px">
                            <FaMapMarkerAlt color={themeColors.danger} />
                            <Typography variant="body2" flex={1}>{booking.address}</Typography>
                            <Tooltip title="Get Directions">
                              <IconButton size="small" onClick={() => handleGetDirections(booking.address)}>
                                <FaExternalLinkAlt size={12} />
                              </IconButton>
                            </Tooltip>
                          </Box>
                        )}

                        {(booking.customerPhone || booking.customerEmail) && (
                          <Box display="flex" gap={2} mb={2} flexWrap="wrap">
                            {booking.customerPhone && (
                              <Chip
                                icon={<FaPhone />}
                                label={booking.customerPhone}
                                variant="outlined"
                                size="small"
                                onClick={() => window.open(`tel:${booking.customerPhone}`)}
                                clickable
                              />
                            )}
                            {booking.customerEmail && (
                              <Chip
                                icon={<FaEnvelope />}
                                label={booking.customerEmail}
                                variant="outlined"
                                size="small"
                                onClick={() => window.open(`mailto:${booking.customerEmail}`)}
                                clickable
                              />
                            )}
                          </Box>
                        )}

                        {booking.totalAmount > 0 && (
                          <Box display="flex" justifyContent="flex-end" mb={1}>
                            <Chip icon={<FaRupeeSign />} label={`₹${booking.totalAmount}`} color="success" variant="filled" />
                          </Box>
                        )}

                        <Box display="flex" gap={2} flexWrap="wrap" mt={2}>
                          {NEW_STATUSES.includes(status) && (
                            <>
                              <Button variant="contained" color="success" onClick={() => handleAccept(bookingId)} startIcon={<FaCheckCircle />}>
                                Accept
                              </Button>
                              <Button
                                variant="outlined"
                                color="error"
                                onClick={() => {
                                  setRejectingBookingId(bookingId);
                                  setRejectionDialogOpen(true);
                                }}
                                startIcon={<FaTimesCircle />}
                              >
                                Reject
                              </Button>
                            </>
                          )}

                          {status === "ACCEPTED" && (
                            <>
                              <Button variant="contained" color="primary" onClick={() => handleStartTravel(bookingId)} startIcon={<FaMapMarkerAlt />}>
                                Start Travel
                              </Button>
                              <Button variant="contained" color="success" onClick={() => handleStart(bookingId)} startIcon={<FaPlay />}>
                                Start Job
                              </Button>
                            </>
                          )}

                          {status === "PROVIDER_STARTED" && (
                            <Button variant="contained" color="success" onClick={() => handleStart(bookingId)} startIcon={<FaPlay />}>
                              Start Job
                            </Button>
                          )}

                          {status === "STARTED" && (
                            <Button
                              variant="contained"
                              color="success"
                              onClick={() => openCompletionDialog(bookingId, booking.totalAmount || booking.serviceCharge)}
                              startIcon={<FaCheckCircle />}
                            >
                              Complete Job
                            </Button>
                          )}

                          {status === "COMPLETED_BY_PROVIDER" && (
                            <Chip icon={<FaClock />} label="Awaiting Customer Confirmation" color="warning" sx={{ height: 36 }} />
                          )}

                          <Button variant="outlined" onClick={() => handleOpenChat(booking)} startIcon={<FaComments />}>
                            Chat
                          </Button>
                          <Button variant="outlined" onClick={() => handleViewDetails(booking)} startIcon={<FaInfoCircle />}>
                            Details
                          </Button>
                        </Box>

                        {booking.providerNotes && (
                          <Box mt={2} p={1.5} bgcolor={themeColors.lightGray} borderRadius="8px">
                            <Typography variant="caption" color="text.secondary">Your notes:</Typography>
                            <Typography variant="body2">{booking.providerNotes}</Typography>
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

      {/* Pagination */}
      {filteredBookings.length > rowsPerPage && (
        <TablePagination
          component="div"
          count={filteredBookings.length}
          page={page}
          onPageChange={(e, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25, 50]}
        />
      )}

      {/* COMPLETION DIALOG */}
      <Dialog open={completionDialogOpen} onClose={() => setCompletionDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Complete Job</DialogTitle>
        <DialogContent>
          <Stack spacing={3} mt={2}>
            <TextField
              label="Final Amount (₹)"
              type="number"
              fullWidth
              value={completionData.finalAmount}
              onChange={(e) => setCompletionData({ ...completionData, finalAmount: parseFloat(e.target.value) || 0 })}
              InputProps={{ startAdornment: <FaRupeeSign style={{ marginRight: 8, color: "#94a3b8" }} /> }}
              helperText="Enter the final amount for this job"
            />
            <TextField
              label="Work Notes (Optional)"
              multiline
              rows={3}
              fullWidth
              value={completionData.notes}
              onChange={(e) => setCompletionData({ ...completionData, notes: e.target.value })}
              placeholder="Describe the work done, parts used, etc."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCompletionDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleComplete} disabled={completionData.finalAmount <= 0}>
            Complete Job
          </Button>
        </DialogActions>
      </Dialog>

      {/* REJECTION DIALOG */}
      <Dialog open={rejectionDialogOpen} onClose={() => setRejectionDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Reject Booking</DialogTitle>
        <DialogContent>
          <TextField
            label="Reason for Rejection"
            multiline
            rows={3}
            fullWidth
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Please provide a reason..."
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectionDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleReject} disabled={!rejectionReason.trim()}>
            Confirm Rejection
          </Button>
        </DialogActions>
      </Dialog>

      {/* DETAILS MODAL */}
      <Dialog open={detailsModalOpen} onClose={() => setDetailsModalOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Booking Details</DialogTitle>
        <DialogContent dividers>
          {selectedBookingForDetails && (
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" color="text.secondary">Customer</Typography>
                <Typography variant="body1" gutterBottom>{selectedBookingForDetails.customerName}</Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" color="text.secondary">Service</Typography>
                <Typography variant="body1" gutterBottom>{selectedBookingForDetails.serviceType}</Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" color="text.secondary">Scheduled Time</Typography>
                <Typography variant="body1" gutterBottom>{formatDateTime(selectedBookingForDetails.scheduledAt)}</Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" color="text.secondary">Status</Typography>
                <Chip
                  size="small"
                  label={getStatusMeta(selectedBookingForDetails.status).label}
                  sx={{ bgcolor: getStatusMeta(selectedBookingForDetails.status).color, color: "white" }}
                />
              </Grid>
              <Grid item xs={12}>
                <Typography variant="subtitle2" color="text.secondary">Address</Typography>
                <Typography variant="body1" gutterBottom>{selectedBookingForDetails.address || "Not specified"}</Typography>
                {selectedBookingForDetails.address && (
                  <Button size="small" startIcon={<FaExternalLinkAlt />} onClick={() => handleGetDirections(selectedBookingForDetails.address)}>
                    Get Directions
                  </Button>
                )}
              </Grid>
              {selectedBookingForDetails.customerPhone && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="text.secondary">Phone</Typography>
                  <Typography variant="body1" gutterBottom>{selectedBookingForDetails.customerPhone}</Typography>
                </Grid>
              )}
              {selectedBookingForDetails.customerEmail && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="text.secondary">Email</Typography>
                  <Typography variant="body1" gutterBottom>{selectedBookingForDetails.customerEmail}</Typography>
                </Grid>
              )}
              {selectedBookingForDetails.totalAmount > 0 && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="text.secondary">Total Amount</Typography>
                  <Typography variant="body1" gutterBottom>₹{selectedBookingForDetails.totalAmount}</Typography>
                </Grid>
              )}
              {selectedBookingForDetails.providerNotes && (
                <Grid item xs={12}>
                  <Typography variant="subtitle2" color="text.secondary">Your Notes</Typography>
                  <Typography variant="body1" gutterBottom>{selectedBookingForDetails.providerNotes}</Typography>
                </Grid>
              )}
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsModalOpen(false)}>Close</Button>
          {selectedBookingForDetails && (
            <Button onClick={() => handleOpenChat(selectedBookingForDetails)} startIcon={<FaComments />}>
              Chat
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* CHAT DRAWER */}
      {selectedBookingForChat && (
        <ChatDrawer
          open={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          bookingId={selectedBookingForChat.bookingId || selectedBookingForChat.id}
          currentUser={{ id: profile?.id, fullName: profile?.fullName, role: "provider" }}
          recipientName={selectedBookingForChat.customerName}
        />
      )}

      {/* SNACKBAR */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={closeSnackbar}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity={snackbar.severity} variant="filled" sx={{ width: "100%" }} onClose={closeSnackbar}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ProviderDashboard;


