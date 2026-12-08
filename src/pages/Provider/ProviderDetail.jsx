// src/pages/admin/ProviderDetail.jsx
import React, { useEffect, useState, useCallback, useMemo } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  Paper,
  Typography,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  CircularProgress,
  Alert,
  Card,
  CardContent,
  Avatar,
  Rating,
  IconButton,
  Tooltip,
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
  Badge,
  alpha
} from "@mui/material";
import {
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Block as BlockIcon,
  Verified as VerifiedIcon,
  Phone as PhoneIcon,
  Email as EmailIcon,
  LocationOn as LocationIcon,
  Work as WorkIcon,
  Star as StarIcon,
  Refresh as RefreshIcon,
  Description as DescriptionIcon,
  AttachMoney as MoneyIcon,
  TrendingUp as TrendingUpIcon,
  Schedule as ScheduleIcon,
  History as HistoryIcon,
  Edit as EditIcon,
  Send as SendIcon,
  Download as DownloadIcon,
  Visibility as VisibilityIcon,
  Warning as WarningIcon,
  Business as BusinessIcon,
  Group as GroupIcon,
  Assessment as AssessmentIcon
} from "@mui/icons-material";
import { useParams, useNavigate } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import api from "../../api/api";
import toast from "react-hot-toast";

// ==========================================================
// CONSTANTS & HELPERS
// ==========================================================
const STATUS_CONFIG = {
  APPROVED: { label: "Approved", color: "success", icon: CheckCircleIcon },
  PENDING: { label: "Pending", color: "warning", icon: ScheduleIcon },
  REJECTED: { label: "Rejected", color: "error", icon: CancelIcon },
  SUSPENDED: { label: "Suspended", color: "error", icon: BlockIcon },
  BANNED: { label: "Banned", color: "error", icon: BlockIcon },
  ACTIVE: { label: "Active", color: "success", icon: CheckCircleIcon },
  INACTIVE: { label: "Inactive", color: "default", icon: ScheduleIcon },
  ON_BREAK: { label: "On Break", color: "info", icon: ScheduleIcon }
};

const TAB_VALUES = {
  OVERVIEW: 0,
  BOOKINGS: 1,
  REVIEWS: 2,
  DOCUMENTS: 3,
  FINANCES: 4,
  ACTIVITY: 5
};

const CLOSED_CONFIRM = { open: false, type: null, title: "", message: "" };
const CLOSED_NOTE = { open: false, mode: "reject", note: "" };

const safeFormat = (value, fmt, fallback = "N/A") => {
  if (!value) return fallback;
  const d = new Date(value);
  return isNaN(d.getTime()) ? fallback : format(d, fmt);
};

const safeAgo = (value, fallback = "N/A") => {
  if (!value) return fallback;
  const d = new Date(value);
  return isNaN(d.getTime()) ? fallback : formatDistanceToNow(d, { addSuffix: true });
};

const money = (n) => `₹${Number(n || 0).toLocaleString()}`;

// ==========================================================
// STATS CARD
// ==========================================================
const StatsCard = ({ title, value, icon: Icon, color = "primary", subtitle, trend }) => (
  <Card sx={{ height: "100%", transition: "transform 0.2s", "&:hover": { transform: "translateY(-4px)" } }}>
    <CardContent>
      <Box display="flex" justifyContent="space-between" alignItems="flex-start">
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom>
            {title}
          </Typography>
          <Typography variant="h5" fontWeight="bold">
            {value}
          </Typography>
          {subtitle && (
            <Typography variant="caption" color="text.secondary" display="block">
              {subtitle}
            </Typography>
          )}
          {trend !== undefined && (
            <Box display="flex" alignItems="center" gap={0.5} mt={0.5}>
              <TrendingUpIcon sx={{ fontSize: 12, color: trend >= 0 ? "success.main" : "error.main" }} />
              <Typography variant="caption" color={trend >= 0 ? "success.main" : "error.main"}>
                {Math.abs(trend)}% from last month
              </Typography>
            </Box>
          )}
        </Box>
        <Box
          sx={{
            bgcolor: (t) => alpha(t.palette[color]?.main || t.palette.grey[500], 0.12),
            p: 1,
            borderRadius: 2
          }}
        >
          <Icon sx={{ color: color === "default" ? "text.secondary" : `${color}.main` }} />
        </Box>
      </Box>
    </CardContent>
  </Card>
);

// ==========================================================
// BOOKING CARD
// ==========================================================
const BookingCard = ({ booking, onView }) => {
  const statusConfig = STATUS_CONFIG[booking.status] || STATUS_CONFIG.PENDING;
  const StatusIcon = statusConfig.icon;
  const bookingRef = String(booking.bookingId || booking._id || "").slice(-8).toUpperCase();

  return (
    <Card
      variant="outlined"
      sx={{ mb: 2, cursor: "pointer", "&:hover": { bgcolor: "action.hover" } }}
      onClick={() => onView(booking)}
    >
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography variant="subtitle2" fontWeight="bold">
              #{bookingRef || "N/A"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {booking.serviceType}
            </Typography>
            <Stack direction="row" spacing={1} mt={1}>
              <Chip
                icon={<StatusIcon sx={{ fontSize: 14 }} />}
                label={statusConfig.label}
                size="small"
                color={statusConfig.color}
              />
              <Chip label={money(booking.totalAmount || booking.amount)} size="small" variant="outlined" />
            </Stack>
          </Box>
          <Box textAlign="right">
            <Typography variant="caption" color="text.secondary">
              {safeFormat(booking.scheduledAt, "MMM dd, yyyy", "Date TBD")}
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              {safeFormat(booking.scheduledAt, "hh:mm a", "")}
            </Typography>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

// ==========================================================
// REVIEW CARD
// ==========================================================
const ReviewCard = ({ review }) => (
  <Card variant="outlined" sx={{ mb: 2 }}>
    <CardContent>
      <Box display="flex" alignItems="center" gap={2} mb={1}>
        <Avatar sx={{ bgcolor: "primary.main" }}>{review.customerName?.charAt(0) || "C"}</Avatar>
        <Box flex={1}>
          <Typography variant="subtitle2" fontWeight="bold">
            {review.customerName || "Anonymous Customer"}
          </Typography>
          <Rating value={Number(review.rating) || 0} readOnly size="small" />
        </Box>
        <Typography variant="caption" color="text.secondary">
          {safeAgo(review.createdAt, "Recently")}
        </Typography>
      </Box>
      {review.comment && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, pl: 7 }}>
          {review.comment}
        </Typography>
      )}
      {review.providerResponse && (
        <Box sx={{ mt: 2, ml: 7, bgcolor: "action.hover", p: 1.5, borderRadius: 1 }}>
          <Typography variant="caption" color="primary.main" fontWeight="bold">
            Provider Response:
          </Typography>
          <Typography variant="body2">{review.providerResponse}</Typography>
        </Box>
      )}
    </CardContent>
  </Card>
);

// ==========================================================
// DOCUMENT CARD
// ==========================================================
const DocumentCard = ({ doc, onView, onDownload }) => (
  <Card variant="outlined">
    <CardContent>
      <Box display="flex" justifyContent="space-between" alignItems="center">
        <Box display="flex" alignItems="center" gap={2}>
          <Avatar sx={{ bgcolor: "info.light" }}>
            <DescriptionIcon />
          </Avatar>
          <Box>
            <Typography variant="subtitle2" fontWeight="bold">
              {doc.name || doc.type || "Document"}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Uploaded: {safeFormat(doc.uploadedAt, "PPP")}
            </Typography>
            {doc.verified && <Chip label="Verified" size="small" color="success" sx={{ ml: 1, height: 20 }} />}
          </Box>
        </Box>
        <Box>
          <Tooltip title="View">
            <span>
              <IconButton size="small" onClick={() => onView(doc)} disabled={!doc.url}>
                <VisibilityIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Download">
            <span>
              <IconButton size="small" onClick={() => onDownload(doc)} disabled={!doc.url}>
                <DownloadIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      </Box>
    </CardContent>
  </Card>
);

// ==========================================================
// ACTIVITY ITEM
// ==========================================================
const ActivityItem = ({ activity }) => (
  <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, mb: 2 }}>
    <Avatar sx={{ bgcolor: "primary.light", width: 32, height: 32 }}>
      <HistoryIcon sx={{ fontSize: 16 }} />
    </Avatar>
    <Box flex={1}>
      <Typography variant="body2">{activity.description}</Typography>
      <Typography variant="caption" color="text.secondary">
        {safeAgo(activity.createdAt, "Recently")}
      </Typography>
    </Box>
  </Box>
);

// ==========================================================
// MAIN COMPONENT
// ==========================================================
const ProviderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState(TAB_VALUES.OVERVIEW);
  const [confirmDialog, setConfirmDialog] = useState(CLOSED_CONFIRM);
  const [noteDialog, setNoteDialog] = useState(CLOSED_NOTE);

  // ---------- Fetch ----------
  const fetchProvider = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const response = await api.get(`/admin/providers/${id}`);
        const data = response.data?.data || response.data;
        setProvider(data || null);
      } catch (err) {
        console.error("Fetch error:", err);
        const message =
          err.response?.status === 404
            ? "Provider not found"
            : err.response?.data?.message || "Failed to load provider details";
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    if (id) fetchProvider();
  }, [id, fetchProvider]);

  // ---------- Actions ----------
  const updateStatus = useCallback(
    async (newStatus, reason = "") => {
      setUpdating(true);
      try {
        await api.patch(`/admin/providers/${id}/status`, { status: newStatus, reason });
        const label = STATUS_CONFIG[newStatus]?.label?.toLowerCase() || newStatus.toLowerCase();
        toast.success(`Provider ${label} successfully`);
        await fetchProvider(true);
      } catch (err) {
        console.error("Update error:", err);
        toast.error(err.response?.data?.message || "Failed to update status");
      } finally {
        setUpdating(false);
        setConfirmDialog(CLOSED_CONFIRM);
        setNoteDialog(CLOSED_NOTE);
      }
    },
    [id, fetchProvider]
  );

  const toggleSuspension = useCallback(
    async (suspend) => {
      setUpdating(true);
      try {
        await api.patch(`/admin/providers/${id}/suspension`, { suspended: suspend });
        toast.success(suspend ? "Provider suspended successfully" : "Provider activated successfully");
        await fetchProvider(true);
      } catch (err) {
        console.error("Suspension error:", err);
        toast.error(err.response?.data?.message || "Failed to toggle suspension");
      } finally {
        setUpdating(false);
        setConfirmDialog(CLOSED_CONFIRM);
      }
    },
    [id, fetchProvider]
  );

  const sendNotification = useCallback(async () => {
    if (!noteDialog.note.trim()) {
      toast.error("Please enter a message");
      return;
    }
    setUpdating(true);
    try {
      await api.post(`/admin/providers/${id}/notify`, { message: noteDialog.note.trim() });
      toast.success("Notification sent to provider");
      setNoteDialog(CLOSED_NOTE);
    } catch (err) {
      console.error("Notification error:", err);
      toast.error(err.response?.data?.message || "Failed to send notification");
    } finally {
      setUpdating(false);
    }
  }, [id, noteDialog.note]);

  // Opens the right dialog for each action
  const handleAction = (type) => {
    const configs = {
      approve: {
        title: "Approve Provider",
        message: "Are you sure you want to approve this provider? They will be able to accept bookings immediately."
      },
      suspend: {
        title: "Suspend Provider",
        message: "Are you sure you want to suspend this provider? They will not be able to accept new bookings."
      },
      activate: {
        title: "Activate Provider",
        message: "Are you sure you want to activate this provider?"
      },
      ban: {
        title: "Ban Provider",
        message: "Are you sure you want to permanently ban this provider? This action cannot be undone."
      }
    };

    if (type === "reject") {
      setNoteDialog({ open: true, mode: "reject", note: "" });
      return;
    }
    if (configs[type]) {
      setConfirmDialog({ open: true, type, ...configs[type] });
    }
  };

  const handleConfirmAction = () => {
    switch (confirmDialog.type) {
      case "approve":
        updateStatus("APPROVED");
        break;
      case "ban":
        updateStatus("BANNED");
        break;
      case "suspend":
        toggleSuspension(true);
        break;
      case "activate":
        toggleSuspension(false);
        break;
      default:
        setConfirmDialog(CLOSED_CONFIRM);
    }
  };

  const handleNoteSubmit = () => {
    if (noteDialog.mode === "notify") {
      sendNotification();
      return;
    }
    if (!noteDialog.note.trim()) {
      toast.error("Please provide a rejection reason");
      return;
    }
    updateStatus("REJECTED", noteDialog.note.trim());
  };

  const closeNoteDialog = () => {
    if (!updating) setNoteDialog(CLOSED_NOTE);
  };

  const closeConfirmDialog = () => {
    if (!updating) setConfirmDialog(CLOSED_CONFIRM);
  };

  // ---------- Memoized ----------
  const stats = useMemo(() => {
    if (!provider) return [];
    const s = provider.stats || {};
    return [
      { title: "Total Bookings", value: s.totalBookings || 0, icon: WorkIcon, color: "primary" },
      { title: "Completed Jobs", value: s.completedJobs || 0, icon: CheckCircleIcon, color: "success" },
      { title: "Completion Rate", value: `${s.completionRate || 0}%`, icon: TrendingUpIcon, color: "info" },
      { title: "Total Earnings", value: money(s.totalEarnings), icon: MoneyIcon, color: "warning" },
      { title: "Active Jobs", value: s.activeJobs || 0, icon: ScheduleIcon, color: "secondary" },
      { title: "Response Time", value: `${s.avgResponseTime || 0} min`, icon: ScheduleIcon, color: "default" }
    ];
  }, [provider]);

  const statusConfig = useMemo(() => STATUS_CONFIG[provider?.status] || STATUS_CONFIG.PENDING, [provider?.status]);

  // ---------- Render states ----------
  if (loading) {
    return (
      <AdminLayout>
        <Box display="flex" flexDirection="column" justifyContent="center" alignItems="center" minHeight="60vh">
          <CircularProgress size={48} />
          <Typography sx={{ mt: 2 }}>Loading provider details...</Typography>
        </Box>
      </AdminLayout>
    );
  }

  if (error) {
    return (
      <AdminLayout>
        <Box p={4}>
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => fetchProvider()}>
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
          <Button variant="contained" onClick={() => navigate("/admin/providers")}>
            Back to Providers
          </Button>
        </Box>
      </AdminLayout>
    );
  }

  if (!provider) {
    return (
      <AdminLayout>
        <Box p={4}>
          <Alert severity="warning">Provider not found</Alert>
          <Button sx={{ mt: 2 }} variant="contained" onClick={() => navigate("/admin/providers")}>
            Back to Providers
          </Button>
        </Box>
      </AdminLayout>
    );
  }

  const StatusIcon = statusConfig.icon;
  const isApproved = provider.status === "APPROVED" || provider.status === "ACTIVE";
  const displayName = provider.fullName || provider.name || "Provider";

  return (
    <AdminLayout>
      <Box p={3}>
        {/* Header */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
          <Typography variant="h4" fontWeight="bold">
            Provider Details
          </Typography>
          <Box display="flex" gap={1}>
            <Tooltip title="Refresh">
              <span>
                <IconButton onClick={() => fetchProvider(true)} disabled={updating}>
                  <RefreshIcon />
                </IconButton>
              </span>
            </Tooltip>
            <Button
              variant="outlined"
              startIcon={<SendIcon />}
              onClick={() => setNoteDialog({ open: true, mode: "notify", note: "" })}
              disabled={updating}
            >
              Notify
            </Button>
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={() => navigate(`/admin/providers/${id}/edit`)}
            >
              Edit Provider
            </Button>
          </Box>
        </Box>

        {/* Provider Info */}
        <Paper sx={{ p: 3, mb: 3 }}>
          <Box display="flex" alignItems="center" flexWrap="wrap" gap={3}>
            <Badge
              overlap="circular"
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              badgeContent={
                provider.verified ? (
                  <VerifiedIcon sx={{ bgcolor: "white", borderRadius: "50%", color: "success.main" }} />
                ) : null
              }
            >
              <Avatar sx={{ width: 100, height: 100, bgcolor: "primary.main", fontSize: 40 }}>
                {displayName.charAt(0)}
              </Avatar>
            </Badge>

            <Box flex={1}>
              <Typography variant="h5" fontWeight="bold">
                {displayName}
              </Typography>
              <Box display="flex" alignItems="center" gap={1} mt={1} flexWrap="wrap">
                <Chip
                  icon={<StatusIcon sx={{ fontSize: 16 }} />}
                  label={statusConfig.label}
                  color={statusConfig.color}
                  size="small"
                />
                {provider.verified && <Chip icon={<VerifiedIcon />} label="Verified" color="success" size="small" />}
                {provider.suspended && <Chip icon={<BlockIcon />} label="Suspended" color="error" size="small" />}
                {provider.topRated && <Chip icon={<StarIcon />} label="Top Rated" color="warning" size="small" />}
              </Box>
              <Box display="flex" alignItems="center" gap={3} mt={2} flexWrap="wrap">
                <Box display="flex" alignItems="center" gap={0.5}>
                  <StarIcon sx={{ color: "warning.main", fontSize: 20 }} />
                  <Typography variant="h6">{Number(provider.rating || 0).toFixed(1)}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    ({provider.totalReviews || 0} reviews)
                  </Typography>
                </Box>
                <Box display="flex" alignItems="center" gap={0.5}>
                  <WorkIcon sx={{ color: "primary.main", fontSize: 20 }} />
                  <Typography variant="body2">{provider.serviceType || "Service Provider"}</Typography>
                </Box>
              </Box>
            </Box>
          </Box>

          <Divider sx={{ my: 3 }} />

          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="primary" gutterBottom>
                Contact Information
              </Typography>
              <Stack spacing={1.5}>
                <Box display="flex" alignItems="center" gap={1}>
                  <EmailIcon color="action" fontSize="small" />
                  <Typography variant="body2">{provider.email || "N/A"}</Typography>
                </Box>
                <Box display="flex" alignItems="center" gap={1}>
                  <PhoneIcon color="action" fontSize="small" />
                  <Typography variant="body2">{provider.phone || provider.phoneNumber || "N/A"}</Typography>
                </Box>
                <Box display="flex" alignItems="center" gap={1}>
                  <LocationIcon color="action" fontSize="small" />
                  <Typography variant="body2">{provider.address || provider.area || "Not specified"}</Typography>
                </Box>
              </Stack>
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="primary" gutterBottom>
                Business Information
              </Typography>
              <Stack spacing={1.5}>
                <Box display="flex" alignItems="center" gap={1}>
                  <BusinessIcon color="action" fontSize="small" />
                  <Typography variant="body2">
                    <strong>Business Name:</strong> {provider.businessName || provider.name || "N/A"}
                  </Typography>
                </Box>
                <Box display="flex" alignItems="center" gap={1}>
                  <GroupIcon color="action" fontSize="small" />
                  <Typography variant="body2">
                    <strong>Team Size:</strong> {provider.teamSize || "Individual"}
                  </Typography>
                </Box>
                <Box display="flex" alignItems="center" gap={1}>
                  <AssessmentIcon color="action" fontSize="small" />
                  <Typography variant="body2">
                    <strong>GST Number:</strong> {provider.gstNumber || "Not provided"}
                  </Typography>
                </Box>
              </Stack>
            </Grid>
          </Grid>

          {provider.bio && (
            <>
              <Divider sx={{ my: 3 }} />
              <Typography variant="subtitle2" color="primary" gutterBottom>
                About Provider
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {provider.bio}
              </Typography>
            </>
          )}
        </Paper>

        {/* Stats */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {stats.map((stat) => (
            <Grid item xs={12} sm={6} md={4} lg={2} key={stat.title}>
              <StatsCard {...stat} />
            </Grid>
          ))}
        </Grid>

        {/* Management Actions */}
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Management Actions
          </Typography>
          <Box display="flex" gap={2} flexWrap="wrap">
            {!isApproved && (
              <Button
                variant="contained"
                color="success"
                startIcon={<CheckCircleIcon />}
                onClick={() => handleAction("approve")}
                disabled={updating}
              >
                Approve Provider
              </Button>
            )}
            {provider.status !== "REJECTED" && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<CancelIcon />}
                onClick={() => handleAction("reject")}
                disabled={updating}
              >
                Reject Provider
              </Button>
            )}
            {!provider.suspended ? (
              <Button
                variant="outlined"
                color="warning"
                startIcon={<BlockIcon />}
                onClick={() => handleAction("suspend")}
                disabled={updating}
              >
                Suspend Provider
              </Button>
            ) : (
              <Button
                variant="contained"
                color="primary"
                startIcon={<CheckCircleIcon />}
                onClick={() => handleAction("activate")}
                disabled={updating}
              >
                Activate Provider
              </Button>
            )}
            {provider.status !== "BANNED" && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<WarningIcon />}
                onClick={() => handleAction("ban")}
                disabled={updating}
              >
                Ban Provider
              </Button>
            )}
          </Box>
        </Paper>

        {/* Tabs */}
        <Paper sx={{ mb: 3 }}>
          <Tabs
            value={activeTab}
            onChange={(e, v) => setActiveTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ borderBottom: 1, borderColor: "divider" }}
          >
            <Tab label="Overview" />
            <Tab label="Bookings" />
            <Tab label="Reviews" />
            <Tab label="Documents" />
            <Tab label="Finances" />
            <Tab label="Activity Log" />
          </Tabs>

          <Box p={3}>
            {/* Overview */}
            {activeTab === TAB_VALUES.OVERVIEW && (
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Typography variant="subtitle2" color="primary" gutterBottom>
                    Languages Spoken
                  </Typography>
                  <Box display="flex" gap={1} flexWrap="wrap">
                    {(provider.languages?.length ? provider.languages : ["English"]).map((lang, idx) => (
                      <Chip key={`${lang}-${idx}`} label={lang} size="small" />
                    ))}
                  </Box>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="subtitle2" color="primary" gutterBottom>
                    Certifications
                  </Typography>
                  <Box display="flex" gap={1} flexWrap="wrap">
                    {provider.certifications?.length > 0 ? (
                      provider.certifications.map((cert, idx) => (
                        <Chip key={`${cert}-${idx}`} label={cert} size="small" variant="outlined" />
                      ))
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No certifications listed
                      </Typography>
                    )}
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="subtitle2" color="primary" gutterBottom>
                    Service Areas
                  </Typography>
                  <Box display="flex" gap={1} flexWrap="wrap">
                    {provider.serviceAreas?.length > 0 ? (
                      provider.serviceAreas.map((area, idx) => (
                        <Chip key={`${area}-${idx}`} label={area} size="small" color="primary" variant="outlined" />
                      ))
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No service areas specified
                      </Typography>
                    )}
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="subtitle2" color="primary" gutterBottom>
                    Account Information
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary">
                        Joined
                      </Typography>
                      <Typography variant="body2">{safeFormat(provider.createdAt, "PPP")}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary">
                        Last Active
                      </Typography>
                      <Typography variant="body2">{safeAgo(provider.lastLogin)}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="caption" color="text.secondary">
                        Last Updated
                      </Typography>
                      <Typography variant="body2">{safeAgo(provider.updatedAt)}</Typography>
                    </Grid>
                  </Grid>
                </Grid>
              </Grid>
            )}

            {/* Bookings */}
            {activeTab === TAB_VALUES.BOOKINGS && (
              <Box>
                {provider.recentBookings?.length > 0 ? (
                  provider.recentBookings.map((booking, idx) => (
                    <BookingCard
                      key={booking.bookingId || booking._id || idx}
                      booking={booking}
                      onView={(b) => navigate(`/admin/bookings/${b.bookingId || b._id}`)}
                    />
                  ))
                ) : (
                  <Alert severity="info">No bookings found for this provider</Alert>
                )}
              </Box>
            )}

            {/* Reviews */}
            {activeTab === TAB_VALUES.REVIEWS && (
              <Box>
                {provider.recentReviews?.length > 0 ? (
                  provider.recentReviews.map((review, idx) => (
                    <ReviewCard key={review._id || review.id || idx} review={review} />
                  ))
                ) : (
                  <Alert severity="info">No reviews yet for this provider</Alert>
                )}
              </Box>
            )}

            {/* Documents */}
            {activeTab === TAB_VALUES.DOCUMENTS && (
              <Box>
                {provider.documents?.length > 0 ? (
                  <Grid container spacing={2}>
                    {provider.documents.map((doc, idx) => (
                      <Grid item xs={12} sm={6} key={doc._id || doc.id || idx}>
                        <DocumentCard
                          doc={doc}
                          onView={(d) => window.open(d.url, "_blank", "noopener,noreferrer")}
                          onDownload={(d) => window.open(d.url, "_blank", "noopener,noreferrer")}
                        />
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                  <Alert severity="info">No documents uploaded yet</Alert>
                )}
              </Box>
            )}

            {/* Finances */}
            {activeTab === TAB_VALUES.FINANCES && (
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="subtitle2" color="primary" gutterBottom>
                        Earnings Summary
                      </Typography>
                      <Stack spacing={2}>
                        <Box display="flex" justifyContent="space-between">
                          <Typography variant="body2">Total Earnings</Typography>
                          <Typography variant="body2" fontWeight="bold">
                            {money(provider.stats?.totalEarnings)}
                          </Typography>
                        </Box>
                        <Box display="flex" justifyContent="space-between">
                          <Typography variant="body2">This Month</Typography>
                          <Typography variant="body2">{money(provider.stats?.monthlyEarnings)}</Typography>
                        </Box>
                        <Box display="flex" justifyContent="space-between">
                          <Typography variant="body2">Last Month</Typography>
                          <Typography variant="body2">{money(provider.stats?.lastMonthEarnings)}</Typography>
                        </Box>
                        <Divider />
                        <Box display="flex" justifyContent="space-between">
                          <Typography variant="body2">Pending Payout</Typography>
                          <Typography variant="body2" color="warning.main">
                            {money(provider.stats?.pendingPayout)}
                          </Typography>
                        </Box>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="subtitle2" color="primary" gutterBottom>
                        Payment Information
                      </Typography>
                      <Stack spacing={2}>
                        <Box>
                          <Typography variant="caption" color="text.secondary">
                            Bank Account
                          </Typography>
                          <Typography variant="body2">{provider.bankAccount?.bankName || "Not set"}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            Account:{" "}
                            {provider.bankAccount?.accountNumber
                              ? `****${String(provider.bankAccount.accountNumber).slice(-4)}`
                              : "N/A"}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" color="text.secondary">
                            UPI ID
                          </Typography>
                          <Typography variant="body2">{provider.upiId || "Not set"}</Typography>
                        </Box>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            )}

            {/* Activity */}
            {activeTab === TAB_VALUES.ACTIVITY && (
              <Box>
                {provider.activityLog?.length > 0 ? (
                  provider.activityLog.map((activity, idx) => (
                    <ActivityItem key={activity._id || activity.id || idx} activity={activity} />
                  ))
                ) : (
                  <Alert severity="info">No activity recorded yet</Alert>
                )}
              </Box>
            )}
          </Box>
        </Paper>

        {/* Confirmation Dialog */}
        <Dialog open={confirmDialog.open} onClose={closeConfirmDialog}>
          <DialogTitle>{confirmDialog.title}</DialogTitle>
          <DialogContent>
            <Typography>{confirmDialog.message}</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeConfirmDialog} disabled={updating}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirmAction}
              variant="contained"
              color={confirmDialog.type === "ban" ? "error" : "primary"}
              disabled={updating}
            >
              {updating ? "Please wait..." : "Confirm"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Note Dialog (reject reason / notification message) */}
        <Dialog open={noteDialog.open} onClose={closeNoteDialog} maxWidth="sm" fullWidth>
          <DialogTitle>{noteDialog.mode === "notify" ? "Send Notification" : "Rejection Reason"}</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              margin="dense"
              label={noteDialog.mode === "notify" ? "Message" : "Reason for rejection"}
              fullWidth
              multiline
              rows={3}
              value={noteDialog.note}
              onChange={(e) => setNoteDialog((prev) => ({ ...prev, note: e.target.value }))}
              placeholder={
                noteDialog.mode === "notify"
                  ? "Write the message to send to this provider..."
                  : "Please provide a detailed reason for rejecting this provider..."
              }
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={closeNoteDialog} disabled={updating}>
              Cancel
            </Button>
            <Button
              onClick={handleNoteSubmit}
              variant="contained"
              color={noteDialog.mode === "notify" ? "primary" : "error"}
              disabled={updating}
            >
              {updating ? "Please wait..." : noteDialog.mode === "notify" ? "Send" : "Reject Provider"}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </AdminLayout>
  );
};

export default ProviderDetail;