
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  lazy,
  Suspense,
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
  useMediaQuery,
} from "@mui/material";

import { useTheme, alpha } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import {
  FaSearch,
  FaCalendarAlt,
  FaSyncAlt,
  FaPlus,
  FaSignOutAlt,
  FaCheckCircle,
  FaClock,
  FaTimesCircle,
  FaRupeeSign,
  FaFilter,
  FaBell,
  FaComments,
  FaStar,
  FaTimes,
  FaHome,
  FaHistory,
  FaTools,
} from "react-icons/fa";

import { useAuth } from "../../contexts/AuthContext";
import api from "../../api/api";

const BookingForm = lazy(() =>
  import("../../components/BookingForm")
);

const BookingCard = lazy(() =>
  import("./BookingCard")
);

const RatingModal = lazy(() =>
  import("../../components/rating/RatingModal")
);

const ChatDrawer = lazy(() =>
  import("../../components/chat/ChatDrawer")
);

const RazorpayPayment = lazy(() =>
  import("../../components/payment/RazorpayPayment")
);

const CONFIG = {
  refreshInterval: 30000,
  searchDebounce: 300,
};

const ACTIVE_STATUSES = [
  "REQUESTED",
  "PENDING",
  "ASSIGNED",
  "ACCEPTED",
  "STARTED",
  "PROVIDER_STARTED",
  "COMPLETED_BY_PROVIDER",
  "PAYMENT_PENDING",
];

const HISTORY_STATUSES = [
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
];

const EMPTY_FILTERS = {
  service: "",
  status: "",
  dateFrom: "",
  dateTo: "",
  minAmount: "",
  maxAmount: "",
};

const getBookingId = (booking) =>
  booking?.bookingId ?? booking?.id ?? null;

const getStatus = (booking) =>
  String(booking?.status ?? "PENDING").toUpperCase();

const getAmount = (booking) =>
  Number(
    booking?.totalAmount ??
    booking?.amount ??
    booking?.price ??
    0
  );

const getDate = (booking) =>
  booking?.bookingDate ??
  booking?.createdAt ??
  booking?.date ??
  null;

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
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
    year: "numeric",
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

const STATUS_COLORS = {
  REQUESTED: "warning",
  PENDING: "warning",
  ASSIGNED: "info",
  ACCEPTED: "info",
  STARTED: "primary",
  PROVIDER_STARTED: "primary",
  COMPLETED_BY_PROVIDER: "success",
  PAYMENT_PENDING: "warning",
  COMPLETED: "success",
  CANCELLED: "error",
  REJECTED: "error",
  EXPIRED: "default",
};

const StatCard = ({ title, value, icon, color }) => (
  <Card
    component={motion.div}
    whileHover={{ y: -4 }}
    sx={{
      height: "100%",
      borderRadius: 3,
      border: "1px solid",
      borderColor: "divider",
      boxShadow: "0 4px 18px rgba(0,0,0,0.04)",
    }}
  >
    <CardContent>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
      >
        <Box>
          <Typography color="text.secondary" variant="body2">
            {title}
          </Typography>

          <Typography variant="h4" fontWeight={800} mt={1}>
            {value}
          </Typography>
        </Box>

        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: 2,
            bgcolor: alpha(color, 0.12),
            color,
            display: "grid",
            placeItems: "center",
            fontSize: 21,
          }}
        >
          {icon}
        </Box>
      </Stack>
    </CardContent>
  </Card>
);

const CustomerDashboard = () => {
  const theme = useTheme();
  const navigate = useNavigate();

  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const { user, logout } = useAuth();

  const mountedRef = useRef(false);
  const searchTimerRef = useRef(null);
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
  const [notifications, setNotifications] = useState([]);

  const [processingIds, setProcessingIds] = useState(new Set());

  const displayName =
    user?.firstName ??
    user?.name ??
    user?.fullName ??
    "Customer";

  const fetchBookings = useCallback(
    async (showLoader = false) => {
      if (requestRef.current) return;

      requestRef.current = true;

      if (showLoader) {
        setRefreshing(true);
      }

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
    },
    []
  );

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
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
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }

    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearch(search.trim().toLowerCase());
    }, CONFIG.searchDebounce);

    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, [search]);

  const activeBookings = useMemo(
    () =>
      bookings.filter((booking) =>
        ACTIVE_STATUSES.includes(getStatus(booking))
      ),
    [bookings]
  );

  const historyBookings = useMemo(
    () =>
      bookings.filter((booking) =>
        HISTORY_STATUSES.includes(getStatus(booking))
      ),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const source =
      activeTab === 0 ? activeBookings : historyBookings;

    return source.filter((booking) => {
      const status = getStatus(booking);

      const service =
        booking?.serviceName ??
        booking?.serviceType ??
        booking?.service?.name ??
        "";

      const id = String(getBookingId(booking) ?? "");

      const matchesSearch =
        !debouncedSearch ||
        service.toLowerCase().includes(debouncedSearch) ||
        status.toLowerCase().includes(debouncedSearch) ||
        id.toLowerCase().includes(debouncedSearch);

      const amount = getAmount(booking);

      const bookingDate = getDate(booking);

      const parsedDate = bookingDate
        ? new Date(bookingDate)
        : null;

      const validDate =
        parsedDate && !Number.isNaN(parsedDate.getTime());

      const from = filters.dateFrom
        ? new Date(`${filters.dateFrom}T00:00:00`)
        : null;

      const to = filters.dateTo
        ? new Date(`${filters.dateTo}T23:59:59`)
        : null;

      if ((from || to) && !validDate) return false;

      if (from && parsedDate < from) return false;

      if (to && parsedDate > to) return false;

      if (
        filters.service &&
        !service.toLowerCase().includes(
          filters.service.toLowerCase()
        )
      ) {
        return false;
      }

      if (
        filters.status &&
        status !== filters.status
      ) {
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

      return matchesSearch;
    });
  }, [
    activeTab,
    activeBookings,
    historyBookings,
    debouncedSearch,
    filters,
  ]);

  const statistics = useMemo(() => {
    const completed = bookings.filter(
      (b) => getStatus(b) === "COMPLETED"
    );

    const totalSpent = completed.reduce(
      (sum, booking) => sum + getAmount(booking),
      0
    );

    return {
      total: bookings.length,
      active: activeBookings.length,
      completed: completed.length,
      spent: totalSpent,
    };
  }, [bookings, activeBookings]);

  const runAction = async (id, action) => {
    if (!id || processingIds.has(id)) return;

    setProcessingIds((previous) => {
      const next = new Set(previous);
      next.add(id);
      return next;
    });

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
      setProcessingIds((previous) => {
        const next = new Set(previous);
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
          reason: cancelReason || "Cancelled by customer",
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

  const handleOpenCancel = (booking) => {
    setSelectedBooking(booking);
    setCancelDialogOpen(true);
  };

  const handleOpenChat = (booking) => {
    setSelectedBooking(booking);
    setChatOpen(true);
  };

  const handleOpenRating = (booking) => {
    setSelectedBooking(booking);
    setRatingOpen(true);
  };

  const handleOpenPayment = (booking) => {
    setSelectedBooking(booking);
    setPaymentOpen(true);
  };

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
      if (logout) {
        await logout();
      }

      navigate("/login", { replace: true });
    } catch (err) {
      console.error("Logout error:", err);
      toast.error("Unable to logout");
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();

    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";

    return "Good Evening";
  };

  const renderBooking = (booking) => {
    const id = getBookingId(booking);

    const status = getStatus(booking);

    const isProcessing = processingIds.has(id);

    const canCancel = [
      "REQUESTED",
      "PENDING",
      "ASSIGNED",
      "ACCEPTED",
    ].includes(status);

    const canConfirm =
      status === "COMPLETED_BY_PROVIDER";

    const canPay =
      status === "PAYMENT_PENDING" ||
      status === "REQUESTED";

    const canRate = status === "COMPLETED";

    return (
      <Card
        key={id ?? Math.random()}
        sx={{
          mb: 2,
          borderRadius: 3,
          border: "1px solid",
          borderColor: "divider",
          transition: "0.2s",
          "&:hover": {
            boxShadow: 4,
            transform: "translateY(-2px)",
          },
        }}
      >
        <CardContent>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "flex-start", sm: "center" }}
            spacing={2}
          >
            <Box flex={1}>
              <Stack
                direction="row"
                alignItems="center"
                spacing={1}
                flexWrap="wrap"
              >
                <Typography variant="h6" fontWeight={800}>
                  {booking?.serviceName ??
                    booking?.serviceType ??
                    booking?.service?.name ??
                    "Home Service"}
                </Typography>

                <Chip
                  size="small"
                  color={STATUS_COLORS[status] ?? "default"}
                  label={status.replaceAll("_", " ")}
                />
              </Stack>

              <Typography
                variant="body2"
                color="text.secondary"
                mt={1}
              >
                Booking ID: {id ?? "N/A"}
              </Typography>

              <Stack
                direction="row"
                spacing={2}
                flexWrap="wrap"
                mt={1}
              >
                <Typography variant="body2">
                  <FaCalendarAlt />{" "}
                  {formatDate(getDate(booking))}
                </Typography>

                <Typography variant="body2" fontWeight={700}>
                  <FaRupeeSign /> {formatCurrency(getAmount(booking))}
                </Typography>
              </Stack>
            </Box>

            <Stack
              direction="row"
              flexWrap="wrap"
              spacing={1}
              useFlexGap
            >
              {canPay && (
                <Button
                  variant="contained"
                  size="small"
                  onClick={() => handleOpenPayment(booking)}
                >
                  Pay Now
                </Button>
              )}

              {canConfirm && (
                <Button
                  variant="contained"
                  color="success"
                  size="small"
                  disabled={isProcessing}
                  onClick={() => handleConfirmCompletion(booking)}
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
                  onClick={() => handleOpenCancel(booking)}
                >
                  Cancel
                </Button>
              )}

              <Tooltip title="Chat">
                <IconButton
                  color="primary"
                  onClick={() => handleOpenChat(booking)}
                >
                  <FaComments />
                </IconButton>
              </Tooltip>

              {canRate && (
                <Tooltip title="Rate service">
                  <IconButton
                    color="warning"
                    onClick={() => handleOpenRating(booking)}
                  >
                    <FaStar />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    );
  };

  if (loading) {
    return (
      <Container sx={{ py: 5 }}>
        <Skeleton variant="text" width="40%" height={55} />

        <Grid container spacing={2} mt={1}>
          {[1, 2, 3, 4].map((item) => (
            <Grid item xs={12} sm={6} md={3} key={item}>
              <Skeleton
                variant="rounded"
                height={120}
              />
            </Grid>
          ))}
        </Grid>

        <Skeleton
          variant="rounded"
          height={180}
          sx={{ mt: 3 }}
        />
      </Container>
    );
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#F6F8FB",
        py: { xs: 2, md: 4 },
      }}
    >
      <Container maxWidth="xl">
        {/* HEADER */}

        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "center" }}
          spacing={2}
          mb={4}
        >
          <Box>
            <Typography variant="h4" fontWeight={900}>
              {getGreeting()}, {displayName}!
            </Typography>

            <Typography color="text.secondary">
              Manage your bookings and home services.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1}>
            <Tooltip title="Notifications">
              <IconButton
                onClick={() => setNotificationsOpen(true)}
              >
                <FaBell />
              </IconButton>
            </Tooltip>

            <Button
              variant="outlined"
              startIcon={<FaSyncAlt />}
              onClick={() => fetchBookings(true)}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>

            <Button
              color="error"
              variant="outlined"
              startIcon={<FaSignOutAlt />}
              onClick={handleLogout}
            >
              {!isMobile && "Logout"}
            </Button>
          </Stack>
        </Stack>

        {error && (
          <Alert
            severity="error"
            sx={{ mb: 3 }}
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

        {/* STATISTICS */}

        <Grid container spacing={2} mb={4}>
          <Grid item xs={6} md={3}>
            <StatCard
              title="Total Bookings"
              value={statistics.total}
              icon={<FaTools />}
              color="#2563EB"
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatCard
              title="Active Bookings"
              value={statistics.active}
              icon={<FaClock />}
              color="#D97706"
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatCard
              title="Completed"
              value={statistics.completed}
              icon={<FaCheckCircle />}
              color="#059669"
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatCard
              title="Total Spent"
              value={formatCurrency(statistics.spent)}
              icon={<FaRupeeSign />}
              color="#7C3AED"
            />
          </Grid>
        </Grid>

        {/* BOOKING SECTION */}

        <Card sx={{ borderRadius: 3 }}>
          <CardContent>
            <Stack
              direction={{ xs: "column", md: "row" }}
              justifyContent="space-between"
              alignItems={{ xs: "stretch", md: "center" }}
              spacing={2}
              mb={3}
            >
              <Tabs
                value={activeTab}
                onChange={(_, value) => setActiveTab(value)}
                variant={isMobile ? "fullWidth" : "standard"}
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
                startIcon={<FaPlus />}
                onClick={() => setBookingOpen(true)}
                sx={{
                  borderRadius: 2,
                  fontWeight: 700,
                  px: 3,
                }}
              >
                New Booking
              </Button>
            </Stack>

            {/* SEARCH AND FILTER */}

            <Grid container spacing={2} mb={3}>
              <Grid item xs={12} md={9}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search service, booking ID or status..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <FaSearch />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>

              <Grid item xs={12} md={3}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<FaFilter />}
                  onClick={() => setFilterOpen(true)}
                  sx={{ height: 40 }}
                >
                  Advanced Filters
                </Button>
              </Grid>
            </Grid>

            {/* BOOKINGS */}

            <Suspense
              fallback={
                <Box textAlign="center" py={5}>
                  <CircularProgress />
                </Box>
              }
            >
              {filteredBookings.length > 0 ? (
                filteredBookings.map(renderBooking)
              ) : (
                <Box textAlign="center" py={7}>
                  <Box
                    sx={{
                      width: 75,
                      height: 75,
                      borderRadius: "50%",
                      bgcolor: "#EAF0F8",
                      display: "grid",
                      placeItems: "center",
                      mx: "auto",
                      mb: 2,
                      color: "#64748B",
                      fontSize: 28,
                    }}
                  >
                    {activeTab === 0 ? (
                      <FaTools />
                    ) : (
                      <FaHistory />
                    )}
                  </Box>

                  <Typography variant="h6" fontWeight={800}>
                    No bookings found
                  </Typography>

                  <Typography
                    color="text.secondary"
                    mb={2}
                  >
                    {activeTab === 0
                      ? "You don't have any active bookings."
                      : "Your booking history will appear here."}
                  </Typography>

                  {activeTab === 0 && (
                    <Button
                      variant="contained"
                      startIcon={<FaPlus />}
                      onClick={() => setBookingOpen(true)}
                    >
                      Book a Service
                    </Button>
                  )}

                  <Button
                    sx={{ ml: 1 }}
                    onClick={clearFilters}
                  >
                    Clear Filters
                  </Button>
                </Box>
              )}
            </Suspense>
          </CardContent>
        </Card>
      </Container>

      {/* FILTER DRAWER */}

      <Drawer
        anchor="right"
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: "100%", sm: 380 },
            p: 3,
          },
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          mb={3}
        >
          <Typography variant="h6" fontWeight={800}>
            Advanced Filters
          </Typography>

          <IconButton onClick={() => setFilterOpen(false)}>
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
                service: e.target.value,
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
                status: e.target.value,
              }))
            }
            fullWidth
          >
            <MenuItem value="">All Statuses</MenuItem>

            {[...ACTIVE_STATUSES, ...HISTORY_STATUSES]
              .filter(
                (status, index, array) =>
                  array.indexOf(status) === index
              )
              .map((status) => (
                <MenuItem key={status} value={status}>
                  {status.replaceAll("_", " ")}
                </MenuItem>
              ))}
          </TextField>

          <TextField
            type="date"
            label="From Date"
            InputLabelProps={{ shrink: true }}
            value={filters.dateFrom}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                dateFrom: e.target.value,
              }))
            }
            fullWidth
          />

          <TextField
            type="date"
            label="To Date"
            InputLabelProps={{ shrink: true }}
            value={filters.dateTo}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                dateTo: e.target.value,
              }))
            }
            fullWidth
          />

          <TextField
            type="number"
            label="Minimum Amount"
            value={filters.minAmount}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                minAmount: e.target.value,
              }))
            }
            fullWidth
          />

          <TextField
            type="number"
            label="Maximum Amount"
            value={filters.maxAmount}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                maxAmount: e.target.value,
              }))
            }
            fullWidth
          />

          <Button
            variant="contained"
            onClick={() => setFilterOpen(false)}
          >
            Apply Filters
          </Button>

          <Button
            variant="outlined"
            onClick={clearFilters}
          >
            Clear All
          </Button>
        </Stack>
      </Drawer>

      {/* CANCEL DIALOG */}

      <Dialog
        open={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          Cancel Booking
        </DialogTitle>

        <DialogContent>
          <Typography color="text.secondary" mb={2}>
            Are you sure you want to cancel this booking?
          </Typography>

          <TextField
            fullWidth
            multiline
            rows={3}
            label="Cancellation reason"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setCancelDialogOpen(false)}>
            Keep Booking
          </Button>

          <Button
            color="error"
            variant="contained"
            onClick={handleCancelBooking}
          >
            Confirm Cancel
          </Button>
        </DialogActions>
      </Dialog>

      {/* NEW BOOKING */}

      <Dialog
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        fullWidth
        maxWidth="md"
        fullScreen={isMobile}
        scroll="paper"
      >
        <DialogTitle
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontWeight: 800,
          }}
        >
          Book a Service

          <IconButton onClick={() => setBookingOpen(false)}>
            <FaTimes />
          </IconButton>
        </DialogTitle>

        <Divider />

        <DialogContent sx={{ p: { xs: 1, sm: 3 } }}>
          <Suspense
            fallback={
              <Box textAlign="center" py={5}>
                <CircularProgress />
              </Box>
            }
          >
            <BookingForm
              onClose={() => setBookingOpen(false)}
              onSuccess={handleBookingSuccess}
            />
          </Suspense>
        </DialogContent>
      </Dialog>

      {/* CHAT */}

      {chatOpen && selectedBooking && (
        <Suspense fallback={null}>
          <ChatDrawer
            open={chatOpen}
            onClose={() => setChatOpen(false)}
            booking={selectedBooking}
          />
        </Suspense>
      )}

      {/* PAYMENT */}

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
            onFailure={() => {
              toast.error("Payment failed. Please try again.");
            }}
          />
        </Suspense>
      )}

      {/* RATING */}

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

      {/* NOTIFICATIONS */}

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
            <Typography variant="h6" fontWeight={800}>
              Notifications
            </Typography>

            <IconButton
              onClick={() => setNotificationsOpen(false)}
            >
              <FaTimes />
            </IconButton>
          </Stack>

          <Divider sx={{ my: 2 }} />

          <Typography color="text.secondary" textAlign="center" py={4}>
            No new notifications
          </Typography>
        </Box>
      </Drawer>

      <ToastContainer
        position="top-right"
        autoClose={3000}
        theme="colored"
      />
    </Box>
  );
};

export default CustomerDashboard;
