// src/pages/Admin/BookingList.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./BookingList.css";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  GlobalStyles,
  IconButton,
  InputAdornment,
  InputLabel,
  LinearProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery
} from "@mui/material";
import {
  Business,
  CalendarToday,
  Cancel as CancelIcon,
  CheckCircleOutline,
  Clear as ClearIcon,
  Close as CloseIcon,
  ConfirmationNumber,
  DeleteOutline,
  DoneAll,
  Download,
  Email,
  Inbox,
  LocationOn,
  MoreVert,
  Notes,
  Payments,
  Person,
  Phone,
  PlayArrow,
  Print,
  Refresh,
  Search,
  Visibility
} from "@mui/icons-material";
import { format, isValid, parseISO } from "date-fns";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";
import api from "../../api/api";

/* ==========================================================
   CONSTANTS
   ========================================================== */
// NOTE: the admin page uses "/api/v1/bookings". Use whichever path your backend
// really exposes, and make sure it is not doubled with the axios baseURL.
const API_BASE = "/bookings";

const DEBOUNCE_MS = 500;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100];

// Covers every status used across the app, so nothing silently shows as "Pending".
const STATUS_CONFIG = {
  PENDING: { label: "Pending", color: "warning" },
  REQUESTED: { label: "Requested", color: "warning" },
  PAYMENT_PENDING: { label: "Payment pending", color: "warning" },
  CONFIRMED: { label: "Confirmed", color: "info" },
  ASSIGNED: { label: "Assigned", color: "info" },
  ACCEPTED: { label: "Accepted", color: "info" },
  IN_PROGRESS: { label: "In progress", color: "primary" },
  STARTED: { label: "In progress", color: "primary" },
  PROVIDER_STARTED: { label: "Provider started", color: "primary" },
  COMPLETED_BY_PROVIDER: { label: "Completed by provider", color: "success" },
  COMPLETED: { label: "Completed", color: "success" },
  CANCELLED: { label: "Cancelled", color: "error" },
  REJECTED: { label: "Rejected", color: "error" },
  EXPIRED: { label: "Expired", color: "default" }
};

const FILTER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REJECTED"
];

const TERMINAL_STATUSES = ["COMPLETED", "CANCELLED", "REJECTED", "EXPIRED"];

// What each role may set. (The backend must enforce this too; this only shapes the UI.)
const ROLE_ALLOWED = {
  ADMIN: ["CONFIRMED", "COMPLETED", "CANCELLED"],
  PROVIDER: ["CONFIRMED", "COMPLETED", "CANCELLED"],
  CUSTOMER: ["CANCELLED"]
};

// Valid next steps for a given current status
const NEXT_STATUSES = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  REQUESTED: ["CONFIRMED", "CANCELLED"],
  PAYMENT_PENDING: ["CANCELLED"],
  CONFIRMED: ["COMPLETED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"]
};
const DEFAULT_NEXT = ["CONFIRMED", "COMPLETED", "CANCELLED"];

const ACTION_META = {
  CONFIRMED: { label: "Confirm booking", icon: CheckCircleOutline },
  IN_PROGRESS: { label: "Start job", icon: PlayArrow },
  COMPLETED: { label: "Mark as completed", icon: DoneAll },
  CANCELLED: { label: "Cancel booking", icon: CancelIcon, danger: true }
};

/* ==========================================================
   HELPERS
   ========================================================== */
const getId = (b) => b?.bookingId ?? b?.id;
const shortId = (id) => String(id ?? "").slice(-8).toUpperCase();
const getAmount = (b) => b?.totalAmount ?? b?.amount ?? 0;

const prettyStatus = (s) => {
  const text = String(s || "Unknown").toLowerCase().replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const getStatus = (s) => STATUS_CONFIG[s] || { label: prettyStatus(s), color: "default" };

const getActions = (role, status) => {
  if (TERMINAL_STATUSES.includes(status)) return [];
  const next = NEXT_STATUSES[status] || DEFAULT_NEXT;
  const allowed = ROLE_ALLOWED[role] || [];
  return next.filter((s) => s !== status && allowed.includes(s));
};

const toDate = (value) => {
  if (!value) return null;
  const d = typeof value === "string" ? parseISO(value) : new Date(value);
  return isValid(d) ? d : null;
};

const formatDateTime = (value) => {
  const d = toDate(value);
  return d ? format(d, "dd MMM yyyy, h:mm a") : "N/A";
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

const useDebouncedValue = (value, delay) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
};

// When the export endpoint fails, axios gives the error body as a Blob
const readBlobError = async (err, fallback) => {
  try {
    const blob = err.response?.data;
    if (blob instanceof Blob) {
      const json = JSON.parse(await blob.text());
      return json.message || fallback;
    }
  } catch {
    /* ignore */
  }
  return err.response?.data?.message || fallback;
};

/* ==========================================================
   SMALL COMPONENTS
   ========================================================== */
const StatusChip = ({ status }) => {
  const cfg = getStatus(status);
  return <Chip size="small" variant="outlined" color={cfg.color} label={cfg.label} sx={{ fontWeight: 600 }} />;
};

const StatCard = ({ label, value, hint, color = "primary" }) => (
  <Paper
    variant="outlined"
    sx={{ p: 2, borderRadius: 2, borderLeft: 4, borderLeftColor: `${color}.main` }}
  >
    <Typography variant="caption" color="text.secondary" sx={{ textTransform: "uppercase", letterSpacing: 0.5 }}>
      {label}
    </Typography>
    <Typography variant="h5" fontWeight={700} sx={{ my: 0.25 }}>
      {value}
    </Typography>
    <Typography variant="caption" color="text.secondary">
      {hint}
    </Typography>
  </Paper>
);

const InfoSection = ({ title, children }) => (
  <Box>
    <Typography variant="overline" color="text.secondary">
      {title}
    </Typography>
    <Stack spacing={1.5} sx={{ mt: 0.5 }}>
      {children}
    </Stack>
  </Box>
);

const InfoRow = ({ icon: Icon, label, children }) => (
  <Stack direction="row" spacing={1.5} alignItems="flex-start">
    <Icon fontSize="small" sx={{ color: "text.secondary", mt: 0.25 }} />
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" display="block">
        {label}
      </Typography>
      <Typography variant="body2" component="div" sx={{ wordBreak: "break-word" }}>
        {children}
      </Typography>
    </Box>
  </Stack>
);

const BookingDetailsDialog = ({ open, booking, onClose, fullScreen }) => (
  <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth fullScreen={fullScreen}>
    <DialogTitle sx={{ pr: 7 }}>
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
        <Typography variant="h6" component="span" fontWeight={700}>
          Booking #{shortId(getId(booking))}
        </Typography>
        {booking && <StatusChip status={booking.status} />}
      </Stack>
      <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }}>
        <CloseIcon />
      </IconButton>
    </DialogTitle>

    <DialogContent dividers>
      {booking && (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 3 }}>
          <InfoSection title="Booking">
            <InfoRow icon={ConfirmationNumber} label="Booking ID">
              {getId(booking)}
            </InfoRow>
            <InfoRow icon={CalendarToday} label="Scheduled">
              {formatDateTime(booking.scheduledAt)}
            </InfoRow>
            <InfoRow icon={CalendarToday} label="Created">
              {formatDateTime(booking.createdAt)}
            </InfoRow>
            <InfoRow icon={Payments} label="Amount">
              <b>{formatCurrency(getAmount(booking))}</b>
            </InfoRow>
            {booking.serviceType && (
              <InfoRow icon={Business} label="Service">
                {booking.serviceType}
              </InfoRow>
            )}
          </InfoSection>

          <InfoSection title="Customer">
            <InfoRow icon={Person} label="Name">
              {booking.customerName || "N/A"}
            </InfoRow>
            <InfoRow icon={Email} label="Email">
              {booking.customerEmail || "N/A"}
            </InfoRow>
            <InfoRow icon={Phone} label="Phone">
              {booking.customerPhone || "N/A"}
            </InfoRow>
            <InfoRow icon={LocationOn} label="Address">
              {booking.address || "N/A"}
            </InfoRow>
          </InfoSection>

          {booking.providerName && (
            <InfoSection title="Provider">
              <InfoRow icon={Business} label="Name">
                {booking.providerName}
              </InfoRow>
              {booking.providerPhone && (
                <InfoRow icon={Phone} label="Phone">
                  {booking.providerPhone}
                </InfoRow>
              )}
            </InfoSection>
          )}

          {booking.notes && (
            <Box sx={{ gridColumn: { md: "1 / -1" } }}>
              <InfoSection title="Notes">
                <InfoRow icon={Notes} label="Customer notes">
                  {booking.notes}
                </InfoRow>
              </InfoSection>
            </Box>
          )}
        </Box>
      )}
    </DialogContent>

    <DialogActions>
      <Button onClick={onClose}>Close</Button>
    </DialogActions>
  </Dialog>
);

const RowActions = ({ booking, canAct, onView, onMenu }) => (
  <Stack direction="row" spacing={0.5} justifyContent="flex-end">
    <Tooltip title="View details">
      <IconButton size="small" aria-label="View details" onClick={() => onView(booking)}>
        <Visibility fontSize="small" />
      </IconButton>
    </Tooltip>
    {canAct && (
      <Tooltip title="More actions">
        <IconButton size="small" aria-label="More actions" onClick={(e) => onMenu(e.currentTarget, booking)}>
          <MoreVert fontSize="small" />
        </IconButton>
      </Tooltip>
    )}
  </Stack>
);

const TableSkeleton = () => (
  <Box sx={{ p: 2 }}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Skeleton key={i} variant="rounded" height={56} sx={{ mb: 1.5 }} />
    ))}
  </Box>
);

/* ==========================================================
   MAIN COMPONENT
   ========================================================== */
const BookingList = () => {
  const { user, loading: authLoading } = useAuth();
  const { addNotification } = useNotifications();
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("md"));

  const isAuthed = Boolean(user);
  const role = String(user?.role || "").replace(/^ROLE_/, "").toUpperCase();
  const canDelete = role === "ADMIN";

  // ---------- data ----------
  const [bookings, setBookings] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // ---------- filters / paging ----------
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const debouncedSearch = useDebouncedValue(searchTerm.trim(), DEBOUNCE_MS);

  // Page falls back to 0 automatically when search / status / page size changes
  const queryKey = `${debouncedSearch}|${statusFilter}|${rowsPerPage}`;
  const [pageState, setPageState] = useState({ page: 0, key: queryKey });
  const page = pageState.key === queryKey ? pageState.page : 0;
  const setPage = useCallback((p) => setPageState({ page: p, key: queryKey }), [queryKey]);

  // ---------- UI ----------
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [menu, setMenu] = useState(null); // { anchor, booking }
  const [confirm, setConfirm] = useState(null); // { type: "status" | "delete", booking, status? }
  const [acting, setActing] = useState(false);
  const [exporting, setExporting] = useState(false);

  // ---------- refs ----------
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const notifyRef = useRef(addNotification);
  const lastConfirmRef = useRef(null);

  useEffect(() => {
    notifyRef.current = addNotification;
  }, [addNotification]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const notify = (type, title, message) => notifyRef.current?.({ type, title, message });

  /* ---------------- fetch ---------------- */
  const fetchBookings = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestIdRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await api.get(API_BASE, {
          params: {
            page,
            size: rowsPerPage,
            sortBy: "createdAt",
            direction: "DESC",
            search: debouncedSearch || undefined,
            status: statusFilter === "ALL" ? undefined : statusFilter
          }
        });
        if (!mountedRef.current || requestId !== requestIdRef.current) return; // stale response

        const data = res.data?.data ?? res.data;
        const content = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
        setBookings(content);
        setTotalElements(typeof data?.totalElements === "number" ? data.totalElements : content.length);
        setError("");
      } catch (err) {
        if (!mountedRef.current || requestId !== requestIdRef.current) return;
        const message = err.response?.data?.message || "Failed to load bookings. Please try again.";
        setError(message);
        if (!silent) notifyRef.current?.({ type: "error", title: "Loading failed", message });
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, rowsPerPage, debouncedSearch, statusFilter]
  );

  useEffect(() => {
    if (isAuthed) fetchBookings();
  }, [isAuthed, fetchBookings]);

  /* ---------------- actions ---------------- */
  const openMenu = (anchor, booking) => setMenu({ anchor, booking });
  const closeMenu = () => setMenu(null);

  const openDetails = (booking) => {
    setSelectedBooking(booking);
    setDetailsOpen(true);
  };

  const askStatus = (booking, status) => {
    closeMenu();
    setConfirm({ type: "status", booking, status });
  };

  const askDelete = (booking) => {
    closeMenu();
    setConfirm({ type: "delete", booking });
  };

  const runConfirmed = async () => {
    if (!confirm) return;
    const { type, booking, status } = confirm;
    const id = getId(booking);

    setActing(true);
    try {
      if (type === "delete") {
        await api.delete(`${API_BASE}/${id}`);
        notify("success", "Booking deleted", `Booking #${shortId(id)} was deleted.`);
        setDetailsOpen(false);
        // deleted the only row on this page -> go one page back
        if (page > 0 && bookings.length === 1) setPage(page - 1);
        else await fetchBookings({ silent: true });
      } else {
        await api.put(`${API_BASE}/${id}/status`, { status });
        notify("success", "Status updated", `Booking #${shortId(id)} is now ${getStatus(status).label.toLowerCase()}.`);
        await fetchBookings({ silent: true });
      }
      if (mountedRef.current) setConfirm(null);
    } catch (err) {
      notify(
        "error",
        type === "delete" ? "Delete failed" : "Update failed",
        err.response?.data?.message || (type === "delete" ? "Failed to delete booking" : "Failed to update booking status")
      );
    } finally {
      if (mountedRef.current) setActing(false);
    }
  };

  const handleExport = async (fileFormat = "csv") => {
    setExporting(true);
    try {
      const res = await api.get(`${API_BASE}/export`, {
        params: {
          format: fileFormat,
          status: statusFilter === "ALL" ? undefined : statusFilter,
          search: debouncedSearch || undefined
        },
        responseType: "blob"
      });
      const url = URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = `bookings_${format(new Date(), "yyyy-MM-dd")}.${fileFormat}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify("success", "Export successful", `Bookings exported as ${fileFormat.toUpperCase()}.`);
    } catch (err) {
      notify("error", "Export failed", await readBlobError(err, "Failed to export bookings"));
    } finally {
      if (mountedRef.current) setExporting(false);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
  };

  /* ---------------- derived ---------------- */
  const stats = useMemo(() => {
    const count = (list) => bookings.filter((b) => list.includes(b.status)).length;
    return {
      pending: count(["PENDING", "REQUESTED", "PAYMENT_PENDING"]),
      active: count(["CONFIRMED", "ASSIGNED", "ACCEPTED", "IN_PROGRESS", "STARTED", "PROVIDER_STARTED"]),
      completed: count(["COMPLETED", "COMPLETED_BY_PROVIDER"]),
      revenue: bookings.reduce((sum, b) => sum + (Number(getAmount(b)) || 0), 0)
    };
  }, [bookings]);

  const hasFilters = Boolean(searchTerm) || statusFilter !== "ALL";
  const busy = loading || refreshing;

  if (confirm) lastConfirmRef.current = confirm;
  const confirmView = confirm || lastConfirmRef.current;
  const confirmIsDelete = confirmView?.type === "delete";
  const confirmDanger = confirmIsDelete || confirmView?.status === "CANCELLED";

  /* ==========================================================
     RENDER
     ========================================================== */
  if (authLoading) return <LinearProgress />;

  if (!isAuthed) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh" p={2}>
        <Alert severity="error" variant="filled">
          Access denied. Please login to continue.
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, mx: "auto" }}>
      <GlobalStyles styles={{ "@media print": { ".no-print": { display: "none !important" } } }} />

      {/* Header */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700} sx={{ fontSize: { xs: "1.6rem", md: "2.1rem" } }}>
            Bookings
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage and track all bookings from one place
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} className="no-print">
          <Button variant="outlined" startIcon={<Refresh />} onClick={() => fetchBookings()} disabled={busy}>
            Refresh
          </Button>
          <Button
            variant="outlined"
            startIcon={exporting ? <CircularProgress size={16} /> : <Download />}
            onClick={() => handleExport("csv")}
            disabled={exporting}
          >
            Export
          </Button>
          <Button variant="contained" startIcon={<Print />} onClick={() => window.print()}>
            Print
          </Button>
        </Stack>
      </Stack>

      {/* Stats */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, 1fr)", md: "repeat(4, 1fr)" },
          gap: 2,
          mb: 3
        }}
      >
        <StatCard label="Total bookings" value={totalElements.toLocaleString()} hint="All matching bookings" color="primary" />
        <StatCard label="Pending" value={stats.pending} hint="On this page" color="warning" />
        <StatCard label="Completed" value={stats.completed} hint="On this page" color="success" />
        <StatCard label="Revenue" value={formatCurrency(stats.revenue)} hint="On this page" color="info" />
      </Box>

      {/* Filters */}
      <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 2 }} className="no-print">
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
          <TextField
            size="small"
            placeholder="Search by ID, customer or provider"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{ flex: 1 }}
            inputProps={{ "aria-label": "Search bookings" }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: searchTerm ? (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="Clear search" onClick={() => setSearchTerm("")}>
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : null
            }}
          />

          <FormControl size="small" sx={{ minWidth: { md: 180 } }}>
            <InputLabel id="booking-status-label">Status</InputLabel>
            <Select
              labelId="booking-status-label"
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="ALL">All statuses</MenuItem>
              {FILTER_STATUSES.map((s) => (
                <MenuItem key={s} value={s}>
                  {getStatus(s).label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {hasFilters && (
            <Button startIcon={<ClearIcon />} onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </Stack>
      </Paper>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => fetchBookings()}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* List */}
      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: "hidden" }}>
        {busy && <LinearProgress />}

        {loading && bookings.length === 0 ? (
          <TableSkeleton />
        ) : bookings.length === 0 ? (
          <Stack alignItems="center" spacing={1} sx={{ py: 8, px: 2, textAlign: "center" }}>
            <Inbox sx={{ fontSize: 44, color: "text.disabled" }} />
            <Typography fontWeight={600}>No bookings found</Typography>
            {hasFilters && (
              <Button size="small" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </Stack>
        ) : isMobile ? (
          <Stack spacing={1.5} sx={{ p: 1.5, opacity: busy ? 0.7 : 1, transition: "opacity .2s" }}>
            {bookings.map((booking) => {
              const id = getId(booking);
              const canAct = getActions(role, booking.status).length > 0 || canDelete;
              return (
                <Paper key={id} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography fontWeight={600} noWrap>
                        {booking.serviceType || "Booking"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        #{shortId(id)}
                      </Typography>
                    </Box>
                    <StatusChip status={booking.status} />
                  </Stack>

                  <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5, my: 2 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">
                        Customer
                      </Typography>
                      <Typography variant="body2" noWrap>
                        {booking.customerName || "N/A"}
                      </Typography>
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">
                        Provider
                      </Typography>
                      <Typography variant="body2" noWrap>
                        {booking.providerName || "Unassigned"}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        Scheduled
                      </Typography>
                      <Typography variant="body2">{formatDateTime(booking.scheduledAt || booking.createdAt)}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        Amount
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {formatCurrency(getAmount(booking))}
                      </Typography>
                    </Box>
                  </Box>

                  <Divider sx={{ mb: 1 }} />
                  <RowActions booking={booking} canAct={canAct} onView={openDetails} onMenu={openMenu} />
                </Paper>
              );
            })}
          </Stack>
        ) : (
          <TableContainer sx={{ opacity: busy ? 0.7 : 1, transition: "opacity .2s" }}>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: "action.hover" }}>
                  {["Booking", "Customer", "Provider", "Service", "Scheduled", "Amount", "Status"].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 600, color: "text.secondary", whiteSpace: "nowrap" }}>
                      {h}
                    </TableCell>
                  ))}
                  <TableCell align="right" className="no-print" sx={{ fontWeight: 600, color: "text.secondary" }}>
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {bookings.map((booking) => {
                  const id = getId(booking);
                  const canAct = getActions(role, booking.status).length > 0 || canDelete;
                  return (
                    <TableRow key={id} hover sx={{ cursor: "pointer" }} onClick={() => openDetails(booking)}>
                      <TableCell>
                        <Tooltip title={String(id)}>
                          <Typography variant="body2" fontWeight={600}>
                            #{shortId(id)}
                          </Typography>
                        </Tooltip>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <Avatar sx={{ width: 32, height: 32, bgcolor: "primary.main", fontSize: 14 }}>
                            {(booking.customerName || "U").charAt(0).toUpperCase()}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" noWrap>
                              {booking.customerName || "N/A"}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap display="block">
                              {booking.customerEmail || "No email"}
                            </Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color={booking.providerName ? "text.primary" : "text.secondary"}>
                          {booking.providerName || "Unassigned"}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{booking.serviceType || "N/A"}</Typography>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        <Typography variant="body2">{formatDateTime(booking.scheduledAt || booking.createdAt)}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {formatCurrency(getAmount(booking))}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <StatusChip status={booking.status} />
                      </TableCell>
                      <TableCell align="right" className="no-print" onClick={(e) => e.stopPropagation()}>
                        <RowActions booking={booking} canAct={canAct} onView={openDetails} onMenu={openMenu} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <TablePagination
          component="div"
          className="no-print"
          count={totalElements}
          page={page}
          onPageChange={(_e, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => setRowsPerPage(parseInt(e.target.value, 10))}
          rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
          labelRowsPerPage={isMobile ? "Rows" : "Rows per page"}
        />
      </Paper>

      {/* One shared actions menu */}
      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={closeMenu}>
        {menu &&
          getActions(role, menu.booking.status).map((status) => {
            const meta = ACTION_META[status];
            const Icon = meta.icon;
            return (
              <MenuItem key={status} onClick={() => askStatus(menu.booking, status)} sx={meta.danger ? { color: "error.main" } : undefined}>
                <ListItemIcon sx={meta.danger ? { color: "error.main" } : undefined}>
                  <Icon fontSize="small" />
                </ListItemIcon>
                <ListItemText>{meta.label}</ListItemText>
              </MenuItem>
            );
          })}
        {menu && canDelete && getActions(role, menu.booking.status).length > 0 && <Divider />}
        {menu && canDelete && (
          <MenuItem onClick={() => askDelete(menu.booking)} sx={{ color: "error.main" }}>
            <ListItemIcon sx={{ color: "error.main" }}>
              <DeleteOutline fontSize="small" />
            </ListItemIcon>
            <ListItemText>Delete booking</ListItemText>
          </MenuItem>
        )}
      </Menu>

      {/* Details */}
      <BookingDetailsDialog
        open={detailsOpen}
        booking={selectedBooking}
        onClose={() => setDetailsOpen(false)}
        fullScreen={isMobile}
      />

      {/* Confirm */}
      <Dialog open={Boolean(confirm)} onClose={() => !acting && setConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>{confirmIsDelete ? "Delete this booking?" : "Confirm status change"}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {confirmIsDelete
              ? `Booking #${shortId(getId(confirmView?.booking))} will be permanently deleted. This can’t be undone.`
              : `Booking #${shortId(getId(confirmView?.booking))} will be marked as “${getStatus(confirmView?.status).label}”.`}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirm(null)} disabled={acting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={confirmDanger ? "error" : "primary"}
            onClick={runConfirmed}
            disabled={acting}
            startIcon={acting ? <CircularProgress size={16} color="inherit" /> : null}
          >
            {confirmIsDelete ? "Delete" : "Confirm"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default BookingList;
