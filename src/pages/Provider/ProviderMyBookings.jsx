// src/pages/Provider/ProviderMyBookings.jsx
import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import api from "../../api/api";
import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
import { useNotifications } from "../../contexts/NotificationContext";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  Button,
  IconButton,
  Tooltip,
  Alert,
  TextField,
  InputAdornment,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Grid,
  Card,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  LinearProgress,
  Tabs,
  Tab,
  Badge,
  Skeleton
} from "@mui/material";
import {
  Search as SearchIcon,
  Refresh as RefreshIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  PlayArrow as PlayArrowIcon,
  DoneAll as DoneAllIcon,
  Visibility as VisibilityIcon,
  Chat as ChatIcon,
  Clear as ClearIcon
} from "@mui/icons-material";
import { format, isToday, isTomorrow } from "date-fns";
import ChatDrawer from "../../components/chat/ChatDrawer";

// ==========================================================
// CONSTANTS
// ==========================================================
const BOOKING_STATUS = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  RESCHEDULED: "RESCHEDULED"
};

const STATUS_CONFIG = {
  [BOOKING_STATUS.PENDING]: { label: "Pending", color: "warning", icon: "⏳" },
  [BOOKING_STATUS.ACCEPTED]: { label: "Accepted", color: "info", icon: "✅" },
  [BOOKING_STATUS.REJECTED]: { label: "Rejected", color: "error", icon: "❌" },
  [BOOKING_STATUS.IN_PROGRESS]: { label: "In Progress", color: "primary", icon: "🔧" },
  [BOOKING_STATUS.COMPLETED]: { label: "Completed", color: "success", icon: "✨" },
  [BOOKING_STATUS.CANCELLED]: { label: "Cancelled", color: "error", icon: "🚫" },
  [BOOKING_STATUS.RESCHEDULED]: { label: "Rescheduled", color: "warning", icon: "📅" }
};

// Tab index -> statuses shown in that tab
const TAB_STATUSES = [
  [BOOKING_STATUS.PENDING],
  [BOOKING_STATUS.ACCEPTED, BOOKING_STATUS.IN_PROGRESS],
  [BOOKING_STATUS.COMPLETED],
  [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.REJECTED]
];

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];
const DEBOUNCE_DELAY = 500;

// ==========================================================
// HELPER FUNCTIONS
// ==========================================================
const normalizeStatus = (status) => String(status || "").toUpperCase();

const formatDateTime = (dateString) => {
  if (!dateString) return "Not scheduled";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return String(dateString);
  if (isToday(date)) return `Today at ${format(date, "h:mm a")}`;
  if (isTomorrow(date)) return `Tomorrow at ${format(date, "h:mm a")}`;
  return format(date, "MMM dd, yyyy • h:mm a");
};

const getTimeRemaining = (scheduledAt) => {
  if (!scheduledAt) return null;
  const scheduled = new Date(scheduledAt);
  if (isNaN(scheduled.getTime())) return null;
  const diffMs = scheduled - new Date();

  if (diffMs < 0) return "Overdue";
  if (diffMs < 3600000) return `${Math.max(1, Math.ceil(diffMs / 60000))} min`;
  if (diffMs < 86400000) {
    const h = Math.ceil(diffMs / 3600000);
    return `${h} hour${h > 1 ? "s" : ""}`;
  }
  const d = Math.ceil(diffMs / 86400000);
  return `${d} day${d > 1 ? "s" : ""}`;
};

const shortId = (id) => (id == null ? "" : String(id).slice(-8));

// ==========================================================
// LOADING SKELETON
// ==========================================================
const TableSkeleton = () => (
  <Box sx={{ p: { xs: 2, md: 3 } }}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Paper key={i} sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Box>
            <Skeleton variant="text" width={200} height={30} />
            <Skeleton variant="text" width={150} height={20} />
          </Box>
          <Skeleton variant="circular" width={40} height={40} />
        </Stack>
      </Paper>
    ))}
  </Box>
);

// ==========================================================
// MAIN COMPONENT
// ==========================================================
const ProviderMyBookings = () => {
  const { addNotification } = useNotifications();

  // ---------------- State ----------------
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalElements, setTotalElements] = useState(0);

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [tabValue, setTabValue] = useState(0);

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatBooking, setChatBooking] = useState(null);

  // ---------------- Refs ----------------
  const stompClientRef = useRef(null);
  const mountedRef = useRef(true);
  const audioRef = useRef(null);
  const requestIdRef = useRef(0);
  // keep latest addNotification without re-creating websocket / loaders
  const notifyRef = useRef(addNotification);
  useEffect(() => {
    notifyRef.current = addNotification;
  }, [addNotification]);

  // ==========================================================
  // LOAD BOOKINGS
  // ==========================================================
  const loadBookings = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    try {
      const response = await api.get("/provider/bookings", {
        params: {
          page,
          size: rowsPerPage,
          search: debouncedSearchTerm || undefined,
          status: statusFilter || undefined
        }
      });

      // ignore stale responses / unmounted component
      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      const data = response.data?.data ?? response.data;
      const content = Array.isArray(data?.content)
        ? data.content
        : Array.isArray(data)
        ? data
        : [];
      const total = typeof data?.totalElements === "number" ? data.totalElements : content.length;

      setBookings(content);
      setTotalElements(total);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      console.error("Failed to load bookings:", err);
      const errorMessage = err.response?.data?.message || "Failed to load bookings";
      setError(errorMessage);
      notifyRef.current({
        type: "error",
        title: "Loading Failed",
        message: errorMessage,
        duration: 5000
      });
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
        setInitialLoad(false);
      }
    }
  }, [page, rowsPerPage, debouncedSearchTerm, statusFilter]);

  // ==========================================================
  // WEBSOCKET (connect once, independent of filters)
  // ==========================================================
  useEffect(() => {
    const token = localStorage.getItem("token");
    const socketUrl = process.env.REACT_APP_WS_URL || "http://localhost:8081/quickks/ws";

    const client = new Client({
      webSocketFactory: () => new SockJS(socketUrl),
      reconnectDelay: 5000,
      connectHeaders: { Authorization: `Bearer ${token}` },

      onConnect: () => {
        client.subscribe("/topic/provider/updates", (message) => {
          let updatedBooking;
          try {
            updatedBooking = JSON.parse(message.body);
          } catch (e) {
            console.error("Invalid WebSocket message:", e);
            return;
          }
          if (!updatedBooking || updatedBooking.id == null) return;

          if (audioRef.current) {
            audioRef.current.play().catch(() => {});
          }

          setBookings((prev) => {
            const exists = prev.some((b) => b.id === updatedBooking.id);
            return exists
              ? prev.map((b) => (b.id === updatedBooking.id ? { ...b, ...updatedBooking } : b))
              : [updatedBooking, ...prev];
          });

          notifyRef.current({
            type: "info",
            title: "Booking Update",
            message: `Booking #${shortId(updatedBooking.id)} status updated to ${
              updatedBooking.status
            }`
          });
        });
      },

      onStompError: (frame) => console.error("❌ STOMP Error:", frame)
    });

    client.activate();
    stompClientRef.current = client;

    return () => {
      client.deactivate();
      stompClientRef.current = null;
    };
  }, []);

  // ---------------- Mount / unmount + audio ----------------
  useEffect(() => {
    mountedRef.current = true;
    audioRef.current = new Audio("/notification.mp3");
    return () => {
      mountedRef.current = false;
      audioRef.current = null;
    };
  }, []);

  // ---------------- Load when filters / page change ----------------
  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  // ---------------- Debounced search ----------------
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm.trim());
      setPage(0);
    }, DEBOUNCE_DELAY);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // ==========================================================
  // FILTER BY TAB (derived, no extra state / no page reset loop)
  // ==========================================================
  const filteredBookings = useMemo(
    () => bookings.filter((b) => TAB_STATUSES[tabValue]?.includes(normalizeStatus(b.status))),
    [bookings, tabValue]
  );

  // ==========================================================
  // ACTION HANDLERS
  // ==========================================================
  const runAction = async (bookingId, endpoint, { successType, successTitle, successMsg, failMsg }) => {
    if (actionLoadingId) return;
    setActionLoadingId(bookingId);
    try {
      await api.post(`/bookings/${bookingId}/${endpoint}`);
      notifyRef.current({ type: successType, title: successTitle, message: successMsg, duration: 3000 });
      await loadBookings();
    } catch (err) {
      notifyRef.current({
        type: "error",
        title: "Action Failed",
        message: err.response?.data?.message || failMsg,
        duration: 5000
      });
    } finally {
      if (mountedRef.current) setActionLoadingId(null);
    }
  };

  const handleAccept = (id) =>
    runAction(id, "accept", {
      successType: "success",
      successTitle: "Booking Accepted",
      successMsg: "Booking accepted successfully",
      failMsg: "Failed to accept booking"
    });

  const handleReject = (id) =>
    runAction(id, "reject", {
      successType: "info",
      successTitle: "Booking Rejected",
      successMsg: "Booking rejected",
      failMsg: "Failed to reject booking"
    });

  const handleStartJob = (id) =>
    runAction(id, "start", {
      successType: "success",
      successTitle: "Job Started",
      successMsg: "Job started successfully",
      failMsg: "Failed to start job"
    });

  const handleCompleteJob = (id) =>
    runAction(id, "complete", {
      successType: "success",
      successTitle: "Job Completed",
      successMsg: "Job completed successfully. Waiting for customer confirmation.",
      failMsg: "Failed to complete job"
    });

  const handleViewDetails = (booking) => {
    setSelectedBooking(booking);
    setDetailsModalOpen(true);
  };

  const handleOpenChat = (booking) => {
    setChatBooking(booking);
    setChatOpen(true);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setDebouncedSearchTerm("");
    setStatusFilter("");
    setTabValue(0);
    setPage(0);
  };

  const handleChangePage = (_event, newPage) => setPage(newPage);
  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  // ==========================================================
  // STATISTICS (current page data)
  // ==========================================================
  const stats = useMemo(() => {
    const count = (list) =>
      bookings.filter((b) => list.includes(normalizeStatus(b.status))).length;
    return {
      pending: count(TAB_STATUSES[0]),
      active: count(TAB_STATUSES[1]),
      completed: count(TAB_STATUSES[2]),
      cancelled: count(TAB_STATUSES[3])
    };
  }, [bookings]);

  // ==========================================================
  // ROW ACTIONS
  // ==========================================================
  const renderActions = (booking) => {
    const status = normalizeStatus(booking.status);
    const busy = actionLoadingId === booking.id;
    const disabled = Boolean(actionLoadingId);

    return (
      <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
        {status === BOOKING_STATUS.PENDING && (
          <>
            <Tooltip title="Accept">
              <span>
                <IconButton color="success" size="small" disabled={disabled} onClick={() => handleAccept(booking.id)}>
                  <CheckCircleIcon />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Reject">
              <span>
                <IconButton color="error" size="small" disabled={disabled} onClick={() => handleReject(booking.id)}>
                  <CancelIcon />
                </IconButton>
              </span>
            </Tooltip>
          </>
        )}

        {status === BOOKING_STATUS.ACCEPTED && (
          <Tooltip title="Start job">
            <span>
              <IconButton color="primary" size="small" disabled={disabled} onClick={() => handleStartJob(booking.id)}>
                <PlayArrowIcon />
              </IconButton>
            </span>
          </Tooltip>
        )}

        {status === BOOKING_STATUS.IN_PROGRESS && (
          <Tooltip title="Complete job">
            <span>
              <IconButton color="success" size="small" disabled={disabled} onClick={() => handleCompleteJob(booking.id)}>
                <DoneAllIcon />
              </IconButton>
            </span>
          </Tooltip>
        )}

        <Tooltip title="View details">
          <IconButton size="small" onClick={() => handleViewDetails(booking)}>
            <VisibilityIcon />
          </IconButton>
        </Tooltip>

        <Tooltip title="Chat with customer">
          <IconButton size="small" onClick={() => handleOpenChat(booking)}>
            <ChatIcon />
          </IconButton>
        </Tooltip>

        {busy && <LinearProgress sx={{ width: 30 }} />}
      </Stack>
    );
  };

  // ==========================================================
  // RENDER
  // ==========================================================
  // Skeleton only on the very first load, so the search box keeps focus later
  if (initialLoad && loading) return <TableSkeleton />;

  const statCards = [
    { label: "Pending", value: stats.pending },
    { label: "Active", value: stats.active },
    { label: "Completed", value: stats.completed },
    { label: "Cancelled / Rejected", value: stats.cancelled }
  ];

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" fontWeight="bold" gutterBottom>
        My Bookings
      </Typography>

      {/* Stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {statCards.map((s) => (
          <Grid item xs={6} md={3} key={s.label}>
            <Card>
              <CardContent>
                <Typography variant="body2" color="text.secondary">
                  {s.label}
                </Typography>
                <Typography variant="h5" fontWeight="bold">
                  {s.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
          <TextField
            size="small"
            placeholder="Search bookings..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{ flex: 1 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              )
            }}
          />

          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="status-filter-label">Status</InputLabel>
            <Select
              labelId="status-filter-label"
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
            >
              <MenuItem value="">All</MenuItem>
              {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                <MenuItem key={key} value={key}>
                  {cfg.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button startIcon={<ClearIcon />} onClick={clearFilters}>
            Clear
          </Button>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadBookings} disabled={loading}>
            Refresh
          </Button>
        </Stack>
      </Paper>

      {/* Tabs */}
      <Paper sx={{ mb: 2 }}>
        <Tabs
          value={tabValue}
          onChange={(_e, v) => setTabValue(v)}
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab label={<Badge badgeContent={stats.pending} color="warning" sx={{ pr: 1.5 }}>Pending</Badge>} />
          <Tab label={<Badge badgeContent={stats.active} color="info" sx={{ pr: 1.5 }}>Active</Badge>} />
          <Tab label="Completed" />
          <Tab label="Cancelled" />
        </Tabs>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={loadBookings}>Retry</Button>}>
          {error}
        </Alert>
      )}

      {/* Table */}
      <Paper>
        {loading && <LinearProgress />}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Booking</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell>Service</TableCell>
                <TableCell>Scheduled</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredBookings.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <Typography color="text.secondary">
                      {loading ? "Loading bookings..." : "No bookings found in this tab."}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredBookings.map((booking) => {
                  const status = normalizeStatus(booking.status);
                  const cfg = STATUS_CONFIG[status] || { label: booking.status || "Unknown", color: "default", icon: "" };
                  const remaining = getTimeRemaining(booking.scheduledAt);
                  const showRemaining =
                    remaining && [BOOKING_STATUS.PENDING, BOOKING_STATUS.ACCEPTED].includes(status);

                  return (
                    <TableRow key={booking.id} hover>
                      <TableCell>#{shortId(booking.id)}</TableCell>
                      <TableCell>{booking.customerName || booking.customer?.name || "—"}</TableCell>
                      <TableCell>{booking.serviceName || booking.service?.name || "—"}</TableCell>
                      <TableCell>
                        <Typography variant="body2">{formatDateTime(booking.scheduledAt)}</Typography>
                        {showRemaining && (
                          <Typography
                            variant="caption"
                            color={remaining === "Overdue" ? "error" : "text.secondary"}
                          >
                            {remaining === "Overdue" ? "Overdue" : `in ${remaining}`}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" color={cfg.color} label={`${cfg.icon} ${cfg.label}`.trim()} />
                      </TableCell>
                      <TableCell align="right">{renderActions(booking)}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={totalElements}
          page={page}
          onPageChange={handleChangePage}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={handleChangeRowsPerPage}
          rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
        />
      </Paper>

      {/* Details dialog */}
      <Dialog open={detailsModalOpen} onClose={() => setDetailsModalOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Booking #{shortId(selectedBooking?.id)}</DialogTitle>
        <DialogContent dividers>
          {selectedBooking && (
            <Stack spacing={1.5}>
              <Typography>
                <b>Customer:</b> {selectedBooking.customerName || selectedBooking.customer?.name || "—"}
              </Typography>
              <Typography>
                <b>Service:</b> {selectedBooking.serviceName || selectedBooking.service?.name || "—"}
              </Typography>
              <Typography>
                <b>Scheduled:</b> {formatDateTime(selectedBooking.scheduledAt)}
              </Typography>
              <Typography>
                <b>Address:</b> {selectedBooking.address || "—"}
              </Typography>
              <Typography>
                <b>Status:</b>{" "}
                {STATUS_CONFIG[normalizeStatus(selectedBooking.status)]?.label || selectedBooking.status}
              </Typography>
              {selectedBooking.notes && (
                <Typography>
                  <b>Notes:</b> {selectedBooking.notes}
                </Typography>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsModalOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Chat */}
      {chatBooking && (
        <ChatDrawer
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          booking={chatBooking}
        />
      )}
    </Box>
  );
};

export default ProviderMyBookings;
