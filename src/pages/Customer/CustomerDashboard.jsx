
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  lazy,
  Suspense
} from "react";

import {
  Box,
  Container,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  InputAdornment,
  Tabs,
  Tab,
  Chip,
  Stack,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Drawer,
  Divider,
  MenuItem,
  Skeleton,
  Tooltip,
  Badge,
  GlobalStyles,
  useMediaQuery
} from "@mui/material";

import { ThemeProvider, createTheme, alpha } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { Toaster } from "react-hot-toast";

import {
  FaSearch,
  FaCalendarAlt,
  FaSyncAlt,
  FaPlus,
  FaSignOutAlt,
  FaCheckCircle,
  FaClock,
  FaFilter,
  FaBell,
  FaComments,
  FaStar,
  FaTimes,
  FaHome,
  FaHistory,
  FaTools,
  FaRupeeSign,
  FaChevronRight
} from "react-icons/fa";

import { useAuth } from "../../contexts/AuthContext";
import api from "../../api/api";
import logo from "../../assets/quickks-logo.png";

// Customer complaints component
import CustomerComplaints from "./CustomerComplaints";

const BookingForm = lazy(() => import("../../components/BookingForm"));
const RatingModal = lazy(() => import("../../components/rating/RatingModal"));
const ChatDrawer = lazy(() => import("../../components/chat/ChatDrawer"));
const RazorpayPayment = lazy(() => import("../../components/payment/RazorpayPayment"));

// ================================================================
// THEME TOKENS
// ================================================================
const C = {
  navy: "#0F2A44",
  navyDeep: "#0B1F33",
  navyMid: "#12364B",
  teal: "#17A589",
  tealDark: "#0F8A72",
  mint: "#7FE3D0",
  bg: "#F3F7FA",
  line: "#E3EAF0",
  muted: "#5B6B7C"
};

const theme = createTheme({
  palette: {
    primary: { main: C.navy },
    secondary: { main: C.teal },
    success: { main: C.teal },
    warning: { main: "#E8A317" },
    error: { main: "#DC2F3C" },
    background: { default: C.bg },
    text: { primary: C.navy, secondary: C.muted },
    divider: C.line
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: '"Plus Jakarta Sans", "Outfit", "Segoe UI", Roboto, sans-serif',
    button: { textTransform: "none", fontWeight: 700 }
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 12, boxShadow: "none" },
        containedPrimary: {
          "&:hover": { background: C.navyDeep }
        }
      }
    },
    MuiTab: {
      styleOverrides: {
        root: { fontWeight: 700, minHeight: 48 }
      }
    },
    MuiTabs: {
      styleOverrides: {
        indicator: {
          height: 3,
          borderRadius: 3,
          background: C.teal
        }
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 12, background: "#fff" }
      }
    }
  }
});

// ================================================================
// CONSTANTS + HELPERS
// ================================================================
const CONFIG = {
  refreshInterval: 30000,
  searchDebounce: 300
};

const ACTIVE_STATUSES = [
  "REQUESTED",
  "PENDING",
  "ASSIGNED",
  "ACCEPTED",
  "STARTED",
  "PROVIDER_STARTED",
  "COMPLETED_BY_PROVIDER",
  "PAYMENT_PENDING"
];

const HISTORY_STATUSES = [
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED"
];

const ALL_STATUSES = [
  ...ACTIVE_STATUSES,
  ...HISTORY_STATUSES
];

const EMPTY_FILTERS = {
  service: "",
  status: "",
  dateFrom: "",
  dateTo: "",
  minAmount: "",
  maxAmount: ""
};

const getBookingId = (b) =>
  b?.bookingId ?? b?.id ?? null;

const getStatus = (b) =>
  String(b?.status ?? "PENDING").toUpperCase();

const getAmount = (b) =>
  Number(b?.totalAmount ?? b?.amount ?? b?.price ?? 0);

const getDate = (b) =>
  b?.bookingDate ??
  b?.scheduledAt ??
  b?.createdAt ??
  b?.date ??
  null;

const getServiceName = (b) =>
  b?.serviceName ??
  b?.serviceType ??
  b?.service?.name ??
  "Home Service";

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

const formatDate = (date) => {
  if (!date) return "Date unavailable";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Date unavailable";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const normalizeBookings = (response) => {
  const payload = response?.data?.data ?? response?.data;

  if (Array.isArray(payload)) return payload;

  return (
    payload?.bookings ??
    payload?.content ??
    payload?.results ??
    []
  );
};

const STATUS_STYLE = {
  REQUESTED: { bg: "#FFF4DB", color: "#9A6700" },
  PENDING: { bg: "#FFF4DB", color: "#9A6700" },
  ASSIGNED: { bg: "#E3F0FF", color: "#1D5FBF" },
  ACCEPTED: { bg: "#E3F0FF", color: "#1D5FBF" },
  STARTED: { bg: "#E2F6F1", color: "#0F8A72" },
  PROVIDER_STARTED: { bg: "#E2F6F1", color: "#0F8A72" },
  COMPLETED_BY_PROVIDER: { bg: "#E2F6F1", color: "#0F8A72" },
  PAYMENT_PENDING: { bg: "#FFF4DB", color: "#9A6700" },
  COMPLETED: { bg: "#DDF5EC", color: "#0B7A5E" },
  CANCELLED: { bg: "#FDE7E9", color: "#B4232F" },
  REJECTED: { bg: "#FDE7E9", color: "#B4232F" },
  EXPIRED: { bg: "#EEF1F4", color: "#5B6B7C" }
};

const getGreeting = () => {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";

  return "Good evening";
};

// ================================================================
// SMALL COMPONENTS
// ================================================================
const StatCard = ({ title, value, icon, color }) => (
  <Card
    component={motion.div}
    whileHover={{ y: -4 }}
    elevation={0}
    sx={{
      height: "100%",
      borderRadius: 4,
      border: "1px solid",
      borderColor: "divider",
      boxShadow: "0 10px 30px rgba(15,42,68,0.08)"
    }}
  >
    <CardContent sx={{ p: 2.5 }}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={1}
      >
        <Box minWidth={0}>
          <Typography
            color="text.secondary"
            variant="body2"
            fontWeight={600}
          >
            {title}
          </Typography>

          <Typography
            variant="h4"
            fontWeight={800}
            mt={0.5}
            noWrap
            sx={{ fontSize: { xs: 22, md: 30 } }}
          >
            {value}
          </Typography>
        </Box>

        <Box
          sx={{
            width: 48,
            height: 48,
            flexShrink: 0,
            borderRadius: 3,
            bgcolor: alpha(color, 0.12),
            color,
            display: "grid",
            placeItems: "center",
            fontSize: 20
          }}
        >
          {icon}
        </Box>
      </Stack>
    </CardContent>
  </Card>
);

const StatusChip = ({ status }) => {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.EXPIRED;

  return (
    <Chip
      size="small"
      label={status.replaceAll("_", " ")}
      sx={{
        bgcolor: s.bg,
        color: s.color,
        fontWeight: 800,
        fontSize: 11,
        letterSpacing: 0.3
      }}
    />
  );
};

const LoadingFallback = () => (
  <Box textAlign="center" py={5}>
    <CircularProgress sx={{ color: C.teal }} />
  </Box>
);

// ================================================================
// DASHBOARD
// ================================================================
const DashboardContent = () => {
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width:600px)");

  const { user, logout } = useAuth();

  const mountedRef = useRef(false);
  const requestRef = useRef(false);

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [ratingOpen, setRatingOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications] = useState([]);
  const [processingIds, setProcessingIds] = useState(new Set());

  // ==============================================================
  // CUSTOMER COMPLAINT FEATURE STATE
  // ==============================================================
  const [complaintRequest, setComplaintRequest] = useState({
    booking: null,
    key: 0
  });

  const displayName =
    user?.firstName ??
    user?.name ??
    user?.fullName ??
    "Customer";

  // ---------------- FETCH BOOKINGS ----------------
  const fetchBookings = useCallback(async (showLoader = false) => {
    if (requestRef.current) return;

    requestRef.current = true;

    if (showLoader) setRefreshing(true);

    try {
      const response = await api.get("/api/v1/bookings/my");

      const list = normalizeBookings(response);

      if (!Array.isArray(list)) {
        throw new Error("Invalid bookings response");
      }

      if (mountedRef.current) {
        setBookings(list);
        setError("");
      }
    } catch (err) {
      console.error("Fetch bookings error:", err);

      if (mountedRef.current) {
        setError(
          err?.response?.data?.message ??
          "Unable to load bookings. Please try again."
        );
      }
    } finally {
      requestRef.current = false;

      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    fetchBookings();
  }, [user, navigate, fetchBookings]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        !requestRef.current
      ) {
        fetchBookings();
      }
    }, CONFIG.refreshInterval);

    return () => clearInterval(interval);
  }, [fetchBookings]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim().toLowerCase());
    }, CONFIG.searchDebounce);

    return () => clearTimeout(t);
  }, [search]);

  // ---------------- DERIVED DATA ----------------
  const activeBookings = useMemo(
    () =>
      bookings.filter((b) =>
        ACTIVE_STATUSES.includes(getStatus(b))
      ),
    [bookings]
  );

  const historyBookings = useMemo(
    () =>
      bookings.filter((b) =>
        HISTORY_STATUSES.includes(getStatus(b))
      ),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const source =
      activeTab === 0 ? activeBookings : historyBookings;

    const from = filters.dateFrom
      ? new Date(`${filters.dateFrom}T00:00:00`)
      : null;

    const to = filters.dateTo
      ? new Date(`${filters.dateTo}T23:59:59`)
      : null;

    return source.filter((booking) => {
      const status = getStatus(booking);
      const service = getServiceName(booking);
      const id = String(getBookingId(booking) ?? "");
      const amount = getAmount(booking);

      const matchesSearch =
        !debouncedSearch ||
        service.toLowerCase().includes(debouncedSearch) ||
        status.toLowerCase().includes(debouncedSearch) ||
        id.toLowerCase().includes(debouncedSearch);

      if (!matchesSearch) return false;

      const rawDate = getDate(booking);
      const parsed = rawDate ? new Date(rawDate) : null;

      const validDate =
        parsed && !Number.isNaN(parsed.getTime());

      if ((from || to) && !validDate) return false;
      if (from && parsed < from) return false;
      if (to && parsed > to) return false;

      if (
        filters.service &&
        !service.toLowerCase().includes(
          filters.service.toLowerCase()
        )
      ) {
        return false;
      }

      if (filters.status && status !== filters.status) {
        return false;
      }

      if (
        filters.minAmount !== "" &&
        amount < Number(filters.minAmount)
      ) {
        return false;
      }

      if (
        filters.maxAmount !== "" &&
        amount > Number(filters.maxAmount)
      ) {
        return false;
      }

      return true;
    });
  }, [
    activeTab,
    activeBookings,
    historyBookings,
    debouncedSearch,
    filters
  ]);

  const statistics = useMemo(() => {
    const completed = bookings.filter(
      (b) => getStatus(b) === "COMPLETED"
    );

    return {
      total: bookings.length,
      active: activeBookings.length,
      completed: completed.length,
      spent: completed.reduce(
        (sum, b) => sum + getAmount(b),
        0
      )
    };
  }, [bookings, activeBookings]);

  const hasActiveFilters = useMemo(
    () =>
      Object.values(filters).some((v) => v !== "") ||
      search !== "",
    [filters, search]
  );

  // ---------------- ACTIONS ----------------
  const runAction = async (id, action) => {
    if (!id || processingIds.has(id)) return;

    setProcessingIds((prev) => new Set(prev).add(id));

    try {
      await action();
      await fetchBookings();
    } catch (err) {
      console.error("Booking action error:", err);

      toast.error(
        err?.response?.data?.message ??
        "Action failed. Please try again."
      );
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleCancelBooking = async () => {
    const id = getBookingId(selectedBooking);

    if (!id) {
      toast.error("Booking ID not found");
      return;
    }

    await runAction(id, async () => {
      await api.patch(
        `/api/v1/bookings/${id}/cancel`,
        {
          reason:
            cancelReason || "Cancelled by customer"
        }
      );

      toast.success("Booking cancelled successfully");

      setCancelDialogOpen(false);
      setSelectedBooking(null);
      setCancelReason("");
    });
  };

  const handleConfirmCompletion = async (booking) => {
    const id = getBookingId(booking);

    await runAction(id, async () => {
      await api.patch(
        `/api/v1/bookings/${id}/confirm-completion`
      );

      toast.success("Service completion confirmed");
    });
  };

  const openFor = (setter) => (booking) => {
    setSelectedBooking(booking);
    setter(true);
  };

  const handleOpenCancel = openFor(setCancelDialogOpen);
  const handleOpenChat = openFor(setChatOpen);
  const handleOpenRating = openFor(setRatingOpen);
  const handleOpenPayment = openFor(setPaymentOpen);

  const handleBookingSuccess = async () => {
    setBookingOpen(false);

    toast.success("Booking created successfully!");

    await fetchBookings(true);
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setSearch("");
  };

  const handleLogout = async () => {
    try {
      if (logout) await logout();

      navigate("/login", { replace: true });
    } catch (err) {
      console.error("Logout error:", err);
      toast.error("Unable to logout");
    }
  };

  // ==============================================================
  // OPEN COMPLAINT FORM FOR SELECTED BOOKING
  // ==============================================================
  const handleRaiseComplaint = (booking) => {
    setComplaintRequest((previous) => ({
      booking,
      key: previous.key + 1
    }));
  };

  // ---------------- BOOKING CARD ----------------
  const renderBooking = (booking, index) => {
    const id = getBookingId(booking);
    const status = getStatus(booking);
    const isProcessing = processingIds.has(id);

    const accent =
      (STATUS_STYLE[status] ?? STATUS_STYLE.EXPIRED).color;

    const canCancel = [
      "REQUESTED",
      "PENDING",
      "ASSIGNED",
      "ACCEPTED"
    ].includes(status);

    const canConfirm =
      status === "COMPLETED_BY_PROVIDER";

    const canPay =
      status === "PAYMENT_PENDING";

    const canRate =
      status === "COMPLETED";

    return (
      <Card
        key={id ?? `booking-${index}`}
        elevation={0}
        sx={{
          mb: 2,
          borderRadius: 3,
          border: "1px solid",
          borderColor: "divider",
          borderLeft: `4px solid ${accent}`,
          transition: "box-shadow .2s, transform .2s",
          "&:hover": {
            boxShadow: "0 12px 28px rgba(15,42,68,0.10)",
            transform: "translateY(-2px)"
          }
        }}
      >
        <CardContent>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems={{
              xs: "flex-start",
              sm: "center"
            }}
            spacing={2}
          >
            <Box flex={1} minWidth={0}>
              <Stack
                direction="row"
                alignItems="center"
                spacing={1}
                flexWrap="wrap"
                useFlexGap
              >
                <Typography
                  variant="h6"
                  fontWeight={800}
                >
                  {getServiceName(booking)}
                </Typography>

                <StatusChip status={status} />
              </Stack>

              <Typography
                variant="body2"
                color="text.secondary"
                mt={0.5}
              >
                Booking ID: {id ?? "N/A"}
              </Typography>

              <Stack
                direction="row"
                spacing={3}
                flexWrap="wrap"
                useFlexGap
                mt={1.2}
              >
                <Stack
                  direction="row"
                  spacing={0.8}
                  alignItems="center"
                >
                  <Box sx={{ color: C.teal, display: "flex" }}>
                    <FaCalendarAlt />
                  </Box>

                  <Typography
                    variant="body2"
                    fontWeight={600}
                  >
                    {formatDate(getDate(booking))}
                  </Typography>
                </Stack>

                <Stack
                  direction="row"
                  spacing={0.8}
                  alignItems="center"
                >
                  <Box sx={{ color: C.teal, display: "flex" }}>
                    <FaRupeeSign />
                  </Box>

                  <Typography
                    variant="body2"
                    fontWeight={800}
                  >
                    {getAmount(booking) > 0
                      ? formatCurrency(getAmount(booking))
                      : "To be confirmed"}
                  </Typography>
                </Stack>
              </Stack>
            </Box>

            <Stack
              direction="row"
              flexWrap="wrap"
              spacing={1}
              useFlexGap
              alignItems="center"
            >
              {canPay && (
                <Button
                  variant="contained"
                  size="small"
                  sx={{
                    bgcolor: C.teal,
                    "&:hover": {
                      bgcolor: C.tealDark
                    }
                  }}
                  onClick={() =>
                    handleOpenPayment(booking)
                  }
                >
                  Pay now
                </Button>
              )}

              {canConfirm && (
                <Button
                  variant="contained"
                  size="small"
                  disabled={isProcessing}
                  sx={{
                    bgcolor: C.teal,
                    "&:hover": {
                      bgcolor: C.tealDark
                    }
                  }}
                  onClick={() =>
                    handleConfirmCompletion(booking)
                  }
                >
                  Confirm
                </Button>
              )}

              {canCancel && (
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  disabled={isProcessing}
                  onClick={() =>
                    handleOpenCancel(booking)
                  }
                >
                  Cancel
                </Button>
              )}

              <Tooltip title="Chat">
                <IconButton
                  onClick={() => handleOpenChat(booking)}
                  sx={{
                    color: C.navy,
                    bgcolor: alpha(C.navy, 0.06)
                  }}
                >
                  <FaComments size={16} />
                </IconButton>
              </Tooltip>

              {canRate && (
                <Tooltip title="Rate service">
                  <IconButton
                    onClick={() =>
                      handleOpenRating(booking)
                    }
                    sx={{
                      color: "#E8A317",
                      bgcolor: alpha("#E8A317", 0.12)
                    }}
                  >
                    <FaStar size={16} />
                  </IconButton>
                </Tooltip>
              )}

              {/* RAISE COMPLAINT BUTTON */}
              <Button
                variant="outlined"
                color="secondary"
                size="small"
                onClick={() =>
                  handleRaiseComplaint(booking)
                }
              >
                Raise Complaint
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    );
  };

  // ---------------- LOADING ----------------
  if (loading) {
    return (
      <Box sx={{ minHeight: "100vh", bgcolor: C.bg }}>
        <Box
          sx={{
            height: 72,
            bgcolor: "#fff",
            borderBottom: `1px solid ${C.line}`
          }}
        />

        <Box
          sx={{
            height: 260,
            background: `linear-gradient(135deg, ${C.navyDeep}, ${C.navyMid})`
          }}
        />

        <Container maxWidth="xl" sx={{ mt: -8 }}>
          <Grid container spacing={2}>
            {[1, 2, 3, 4].map((item) => (
              <Grid item xs={6} md={3} key={item}>
                <Skeleton
                  variant="rounded"
                  height={110}
                  sx={{ borderRadius: 4 }}
                />
              </Grid>
            ))}
          </Grid>

          <Skeleton
            variant="rounded"
            height={220}
            sx={{ mt: 3, borderRadius: 4 }}
          />
        </Container>
      </Box>
    );
  }

  // ---------------- PAGE ----------------
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: C.bg }}>
      <GlobalStyles
        styles={{
          "@import":
            "url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap')",
          body: { margin: 0 }
        }}
      />

      {/* ============ TOP INFO BAR ============ */}
      <Box
        sx={{
          bgcolor: C.navy,
          color: "#fff",
          display: { xs: "none", md: "block" }
        }}
      >
        <Container maxWidth="xl">
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ height: 44 }}
          >
            <Typography
              variant="body2"
              sx={{ opacity: 0.9 }}
            >
              ✨ Get ₹100 off your first booking
            </Typography>

            <Stack direction="row" spacing={4}>
              <Typography
                variant="body2"
                sx={{ opacity: 0.9 }}
              >
                📞 +91 93713 65677
              </Typography>

              <Typography
                variant="body2"
                sx={{ opacity: 0.9 }}
              >
                ✉️ connect@quickks.in
              </Typography>
            </Stack>
          </Stack>
        </Container>
      </Box>

      {/* ============ HEADER ============ */}
      <Box
        component="header"
        sx={{
          bgcolor: "#fff",
          borderBottom: `1px solid ${C.line}`,
          position: "sticky",
          top: 0,
          zIndex: 1100
        }}
      >
        <Container maxWidth="xl">
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ height: 72 }}
          >
            <Stack
              direction="row"
              alignItems="center"
              spacing={1.5}
            >
              <Box
                component="img"
                src={logo}
                alt="Quickks logo"
                onClick={() =>
                  navigate("/customer/dashboard")
                }
                sx={{
                  width: 50,
                  height: 50,
                  objectFit: "contain",
                  cursor: "pointer",
                  display: "block"
                }}
              />

              <Typography
                variant="h5"
                fontWeight={800}
                sx={{ letterSpacing: -0.5 }}
              >
                Quickks
                <span style={{ color: C.teal }}>.</span>
              </Typography>
            </Stack>

            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
            >
              <Tooltip title="Notifications">
                <IconButton
                  onClick={() =>
                    setNotificationsOpen(true)
                  }
                  sx={{
                    border: `1px solid ${C.line}`,
                    borderRadius: 3
                  }}
                >
                  <Badge
                    color="secondary"
                    badgeContent={notifications.length}
                    invisible={notifications.length === 0}
                  >
                    <FaBell size={16} />
                  </Badge>
                </IconButton>
              </Tooltip>

              <Button
                variant="outlined"
                color="primary"
                startIcon={
                  <FaSyncAlt
                    className={refreshing ? "qk-spin" : ""}
                  />
                }
                onClick={() => fetchBookings(true)}
                disabled={refreshing}
                sx={{
                  borderColor: C.line,
                  display: {
                    xs: "none",
                    sm: "inline-flex"
                  }
                }}
              >
                {refreshing ? "Refreshing..." : "Refresh"}
              </Button>

              <Button
                variant="contained"
                color="primary"
                startIcon={<FaSignOutAlt />}
                onClick={handleLogout}
                sx={{
                  px: { xs: 1.5, sm: 3 },
                  py: 1.2
                }}
              >
                {!isMobile && "Logout"}
              </Button>
            </Stack>
          </Stack>
        </Container>
      </Box>

      {/* ============ HERO ============ */}
      <Box
        sx={{
          position: "relative",
          color: "#fff",
          pt: { xs: 5, md: 8 },
          pb: { xs: 12, md: 15 },
          background: `linear-gradient(135deg, ${C.navyDeep} 0%, ${C.navyMid} 55%, #0F4A50 100%)`,
          overflow: "hidden",
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            pointerEvents: "none"
          },
          "&::after": {
            content: '""',
            position: "absolute",
            width: 520,
            height: 520,
            right: -140,
            top: -200,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${alpha(C.teal, 0.35)}, transparent 70%)`,
            pointerEvents: "none"
          }
        }}
      >
        <Container
          maxWidth="xl"
          sx={{ position: "relative", zIndex: 1 }}
        >
          <Chip
            label={
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
              >
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    bgcolor: C.teal
                  }}
                />

                <span>
                  {statistics.active} active{" "}
                  {statistics.active === 1
                    ? "booking"
                    : "bookings"}{" "}
                  • 30-min response
                </span>
              </Stack>
            }
            sx={{
              bgcolor: alpha("#fff", 0.08),
              color: "#fff",
              border: `1px solid ${alpha("#fff", 0.18)}`,
              fontWeight: 700,
              height: 40,
              px: 1,
              mb: 3
            }}
          />

          <Typography
            component="h1"
            sx={{
              fontWeight: 800,
              letterSpacing: -1.5,
              lineHeight: 1.1,
              fontSize: {
                xs: 34,
                sm: 46,
                md: 60
              }
            }}
          >
            {getGreeting()},{" "}

            <Box
              component="span"
              sx={{
                color: C.mint,
                borderBottom: `4px solid ${C.teal}`,
                borderRadius: 1
              }}
            >
              {displayName}
            </Box>
            !
          </Typography>

          <Typography
            sx={{
              mt: 2.5,
              maxWidth: 620,
              fontSize: { xs: 16, md: 20 },
              color: alpha("#fff", 0.78)
            }}
          >
            Manage your bookings and home services.
            Verified pros, secure pay and warranty on every job.
          </Typography>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            mt={4}
          >
            <Button
              size="large"
              variant="contained"
              endIcon={<FaChevronRight size={12} />}
              onClick={() => setBookingOpen(true)}
              sx={{
                bgcolor: C.teal,
                color: "#fff",
                px: 4,
                py: 1.6,
                fontSize: 17,
                borderRadius: 3,
                "&:hover": {
                  bgcolor: C.tealDark
                }
              }}
            >
              <FaPlus style={{ marginRight: 10 }} />
              New booking
            </Button>

            <Button
              size="large"
              variant="outlined"
              onClick={() => setActiveTab(1)}
              sx={{
                color: "#fff",
                borderColor: alpha("#fff", 0.3),
                bgcolor: alpha("#fff", 0.06),
                px: 4,
                py: 1.6,
                fontSize: 17,
                borderRadius: 3,
                "&:hover": {
                  borderColor: "#fff",
                  bgcolor: alpha("#fff", 0.12)
                }
              }}
            >
              View history
            </Button>
          </Stack>
        </Container>
      </Box>

      {/* ============ CONTENT ============ */}
      <Container
        maxWidth="xl"
        sx={{
          mt: { xs: -7, md: -9 },
          position: "relative",
          zIndex: 2,
          pb: 6
        }}
      >
        {error && (
          <Alert
            severity="error"
            sx={{ mb: 3, borderRadius: 3 }}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => fetchBookings(true)}
              >
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {/* ============ STATISTICS ============ */}
        <Grid container spacing={2} mb={4}>
          <Grid item xs={6} md={3}>
            <StatCard
              title="Total bookings"
              value={statistics.total}
              icon={<FaTools />}
              color="#2563EB"
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatCard
              title="Active bookings"
              value={statistics.active}
              icon={<FaClock />}
              color="#E8A317"
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatCard
              title="Completed"
              value={statistics.completed}
              icon={<FaCheckCircle />}
              color={C.teal}
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatCard
              title="Total spent"
              value={formatCurrency(statistics.spent)}
              icon={<FaRupeeSign />}
              color="#7C3AED"
            />
          </Grid>
        </Grid>

        {/* ============ BOOKINGS CARD ============ */}
        <Card
          elevation={0}
          sx={{
            borderRadius: 4,
            border: `1px solid ${C.line}`,
            boxShadow: "0 10px 30px rgba(15,42,68,0.06)"
          }}
        >
          <CardContent sx={{ p: { xs: 2, md: 3 } }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              justifyContent="space-between"
              alignItems={{
                xs: "stretch",
                md: "center"
              }}
              spacing={2}
              mb={2}
            >
              <Tabs
                value={activeTab}
                onChange={(_, value) =>
                  setActiveTab(value)
                }
                variant={
                  isMobile ? "fullWidth" : "standard"
                }
              >
                <Tab
                  icon={<FaHome />}
                  iconPosition="start"
                  label={`Active (${activeBookings.length})`}
                />

                <Tab
                  icon={<FaHistory />}
                  iconPosition="start"
                  label={`History (${historyBookings.length})`}
                />
              </Tabs>

              <Button
                variant="contained"
                color="primary"
                startIcon={<FaPlus />}
                onClick={() => setBookingOpen(true)}
                sx={{ px: 3, py: 1.2 }}
              >
                New booking
              </Button>
            </Stack>

            {/* SEARCH + FILTERS */}
            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={9}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search service, booking ID or status..."
                  value={search}
                  onChange={(e) =>
                    setSearch(e.target.value)
                  }
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <FaSearch color={C.muted} />
                      </InputAdornment>
                    )
                  }}
                />
              </Grid>

              <Grid item xs={12} md={3}>
                <Button
                  fullWidth
                  variant="outlined"
                  color="primary"
                  startIcon={<FaFilter />}
                  onClick={() => setFilterOpen(true)}
                  sx={{
                    height: 40,
                    borderColor: C.line
                  }}
                >
                  Advanced filters
                </Button>
              </Grid>
            </Grid>

            {/* BOOKING LIST */}
            <Suspense fallback={<LoadingFallback />}>
              {filteredBookings.length > 0 ? (
                filteredBookings.map(renderBooking)
              ) : (
                <Box textAlign="center" py={7}>
                  <Box
                    sx={{
                      width: 78,
                      height: 78,
                      borderRadius: "50%",
                      bgcolor: alpha(C.teal, 0.12),
                      display: "grid",
                      placeItems: "center",
                      mx: "auto",
                      mb: 2,
                      color: C.teal,
                      fontSize: 28
                    }}
                  >
                    {activeTab === 0
                      ? <FaTools />
                      : <FaHistory />}
                  </Box>

                  <Typography
                    variant="h6"
                    fontWeight={800}
                  >
                    No bookings found
                  </Typography>

                  <Typography
                    color="text.secondary"
                    mb={2.5}
                  >
                    {activeTab === 0
                      ? "You don't have any active bookings."
                      : "Your booking history will appear here."}
                  </Typography>

                  <Stack
                    direction="row"
                    spacing={1}
                    justifyContent="center"
                  >
                    {activeTab === 0 && (
                      <Button
                        variant="contained"
                        startIcon={<FaPlus />}
                        onClick={() =>
                          setBookingOpen(true)
                        }
                        sx={{
                          bgcolor: C.teal,
                          "&:hover": {
                            bgcolor: C.tealDark
                          }
                        }}
                      >
                        Book a service
                      </Button>
                    )}

                    {hasActiveFilters && (
                      <Button
                        color="primary"
                        onClick={clearFilters}
                      >
                        Clear filters
                      </Button>
                    )}
                  </Stack>
                </Box>
              )}
            </Suspense>
          </CardContent>
        </Card>

        {/* =====================================================
            CUSTOMER COMPLAINTS SECTION
        ====================================================== */}
        <Box sx={{ mt: 4 }}>
          <CustomerComplaints
            bookings={bookings}
            requestedBooking={complaintRequest.booking}
            requestKey={complaintRequest.key}
          />
        </Box>
      </Container>

      {/* ============ FILTER DRAWER ============ */}
      <Drawer
        anchor="right"
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: "100%", sm: 380 },
            p: 3
          }
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          mb={3}
        >
          <Typography variant="h6" fontWeight={800}>
            Advanced filters
          </Typography>

          <IconButton
            onClick={() => setFilterOpen(false)}
          >
            <FaTimes />
          </IconButton>
        </Stack>

        <Stack spacing={2}>
          <TextField
            label="Service"
            value={filters.service}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                service: e.target.value
              }))
            }
            fullWidth
          />

          <TextField
            select
            label="Status"
            value={filters.status}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                status: e.target.value
              }))
            }
            fullWidth
          >
            <MenuItem value="">All statuses</MenuItem>

            {ALL_STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {status.replaceAll("_", " ")}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            type="date"
            label="From date"
            InputLabelProps={{ shrink: true }}
            value={filters.dateFrom}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                dateFrom: e.target.value
              }))
            }
            fullWidth
          />

          <TextField
            type="date"
            label="To date"
            InputLabelProps={{ shrink: true }}
            value={filters.dateTo}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                dateTo: e.target.value
              }))
            }
            fullWidth
          />

          <TextField
            type="number"
            label="Minimum amount"
            value={filters.minAmount}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                minAmount: e.target.value
              }))
            }
            fullWidth
          />

          <TextField
            type="number"
            label="Maximum amount"
            value={filters.maxAmount}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                maxAmount: e.target.value
              }))
            }
            fullWidth
          />

          <Button
            variant="contained"
            onClick={() => setFilterOpen(false)}
            sx={{
              bgcolor: C.teal,
              py: 1.2,
              "&:hover": {
                bgcolor: C.tealDark
              }
            }}
          >
            Apply filters
          </Button>

          <Button
            variant="outlined"
            color="primary"
            onClick={clearFilters}
          >
            Clear all
          </Button>
        </Stack>
      </Drawer>

      {/* ============ CANCEL DIALOG ============ */}
      <Dialog
        open={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        fullWidth
        maxWidth="xs"
        PaperProps={{
          sx: { borderRadius: 4 }
        }}
      >
        <DialogTitle fontWeight={800}>
          Cancel booking
        </DialogTitle>

        <DialogContent>
          <Typography
            color="text.secondary"
            mb={2}
          >
            Are you sure you want to cancel this booking?
          </Typography>

          <TextField
            fullWidth
            multiline
            rows={3}
            label="Cancellation reason"
            value={cancelReason}
            onChange={(e) =>
              setCancelReason(e.target.value)
            }
          />
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button
            color="primary"
            onClick={() =>
              setCancelDialogOpen(false)
            }
          >
            Keep booking
          </Button>

          <Button
            color="error"
            variant="contained"
            onClick={handleCancelBooking}
          >
            Confirm cancel
          </Button>
        </DialogActions>
      </Dialog>

      {/* ============ NEW BOOKING ============ */}
      {bookingOpen && (
        <Suspense fallback={null}>
          <BookingForm
            onClose={() => setBookingOpen(false)}
            onSuccess={handleBookingSuccess}
          />
        </Suspense>
      )}

      {/* ============ CHAT ============ */}
      {chatOpen && selectedBooking && (
        <Suspense fallback={null}>
          <ChatDrawer
            open={chatOpen}
            onClose={() => setChatOpen(false)}
            booking={selectedBooking}
          />
        </Suspense>
      )}

      {/* ============ PAYMENT ============ */}
      {paymentOpen && selectedBooking && (
        <Suspense fallback={null}>
          <RazorpayPayment
            open={paymentOpen}
            booking={selectedBooking}
            onClose={() => setPaymentOpen(false)}
            onSuccess={() => {
              setPaymentOpen(false);
              toast.success("Payment successful!");
              fetchBookings(true);
            }}
            onFailure={() =>
              toast.error("Payment failed. Please try again.")
            }
          />
        </Suspense>
      )}

      {/* ============ RATING ============ */}
      {ratingOpen && selectedBooking && (
        <Suspense fallback={null}>
          <RatingModal
            open={ratingOpen}
            booking={selectedBooking}
            onClose={() => setRatingOpen(false)}
            onSuccess={() => {
              setRatingOpen(false);
              toast.success("Thank you for your rating!");
              fetchBookings();
            }}
          />
        </Suspense>
      )}

      {/* ============ NOTIFICATIONS ============ */}
      <Drawer
        anchor="right"
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
      >
        <Box sx={{ width: 320, p: 3 }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
          >
            <Typography
              variant="h6"
              fontWeight={800}
            >
              Notifications
            </Typography>

            <IconButton
              onClick={() =>
                setNotificationsOpen(false)
              }
            >
              <FaTimes />
            </IconButton>
          </Stack>

          <Divider sx={{ my: 2 }} />

          <Typography
            color="text.secondary"
            textAlign="center"
            py={4}
          >
            No new notifications
          </Typography>
        </Box>
      </Drawer>

      {/* ============ TOASTS ============ */}
      <ToastContainer
        position="top-right"
        autoClose={3000}
        theme="colored"
      />

      <Toaster
        position="top-center"
        toastOptions={{
          style: { zIndex: 20000 }
        }}
      />

      <style>{`
        .qk-spin {
          animation: qk-spin 1s linear infinite;
        }

        @keyframes qk-spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </Box>
  );
};

// ================================================================
// CUSTOMER DASHBOARD WRAPPER
// ================================================================
const CustomerDashboard = () => (
  <ThemeProvider theme={theme}>
    <DashboardContent />
  </ThemeProvider>
);

export default CustomerDashboard;
