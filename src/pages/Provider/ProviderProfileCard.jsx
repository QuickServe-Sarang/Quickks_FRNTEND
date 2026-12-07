// src/pages/Provider/ProviderProfileCard.jsx
import React, { useState, useMemo, useEffect } from "react";
import {
  Paper,
  Box,
  Typography,
  Button,
  Chip,
  Avatar,
  Grid,
  Divider,
  IconButton,
  Tooltip,
  Skeleton,
  Alert,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Rating,
  Stack,
  Card,
  CardContent
} from "@mui/material";
import {
  Edit as EditIcon,
  LocationOn as LocationIcon,
  Phone as PhoneIcon,
  Email as EmailIcon,
  Work as WorkIcon,
  School as SchoolIcon,
  Verified as VerifiedIcon,
  Star as StarIcon,
  AccessTime as TimeIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Warning as WarningIcon,
  Share as ShareIcon,
  FileCopy as CopyIcon,
  Print as PrintIcon,
  Refresh as RefreshIcon
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { QRCodeSVG } from "qrcode.react";

// ==========================================================
// CONSTANTS
// ==========================================================
const statusConfig = {
  APPROVED: {
    label: "Approved",
    color: "success",
    severity: "success",
    icon: CheckCircleIcon,
    description: "Provider is verified and active"
  },
  PENDING: {
    label: "Pending Verification",
    color: "warning",
    severity: "warning",
    icon: TimeIcon,
    description: "Provider application is under review"
  },
  REJECTED: {
    label: "Rejected",
    color: "error",
    severity: "error",
    icon: CancelIcon,
    description: "Provider application was rejected"
  },
  SUSPENDED: {
    label: "Suspended",
    color: "error",
    severity: "error",
    icon: WarningIcon,
    description: "Provider account is temporarily suspended"
  },
  ACTIVE: {
    label: "Active",
    color: "success",
    severity: "success",
    icon: CheckCircleIcon,
    description: "Provider is actively accepting bookings"
  },
  INACTIVE: {
    label: "Inactive",
    color: "default",
    severity: "info",
    icon: TimeIcon,
    description: "Provider account is inactive"
  }
};

const SERVICE_TYPES = {
  PLUMBING: "Plumbing",
  ELECTRICAL: "Electrical",
  CARPENTRY: "Carpentry",
  PAINTING: "Painting",
  CLEANING: "Cleaning",
  AC_REPAIR: "AC Repair",
  APPLIANCE_REPAIR: "Appliance Repair",
  PEST_CONTROL: "Pest Control",
  PACKERS_MOVERS: "Packers & Movers",
  HOME_RENOVATION: "Home Renovation"
};

// ==========================================================
// HELPERS
// ==========================================================
const toNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const parseDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const getServiceName = (service) => {
  if (!service) return "";
  if (typeof service === "string") return service;
  return service.name || service.title || "";
};

// ==========================================================
// STATISTICS CARD COMPONENT
// ==========================================================
const StatCard = ({ title, value, icon: Icon, color = "primary", loading }) => (
  <Card sx={{ height: "100%" }}>
    <CardContent>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="caption" color="text.secondary" gutterBottom>
            {title}
          </Typography>
          {loading ? (
            <Skeleton width={80} height={40} />
          ) : (
            <Typography variant="h4" fontWeight="bold">
              {value}
            </Typography>
          )}
        </Box>
        <Box sx={{ color: `${color}.main` }}>
          <Icon sx={{ fontSize: 40, opacity: 0.7 }} />
        </Box>
      </Stack>
    </CardContent>
  </Card>
);

// ==========================================================
// VERIFICATION BADGE COMPONENT
// ==========================================================
const VerificationBadge = ({ verified, type, value }) => {
  if (!verified) return null;

  const badges = {
    email: { label: "Email Verified", icon: EmailIcon },
    phone: { label: "Phone Verified", icon: PhoneIcon },
    id: { label: "ID Verified", icon: VerifiedIcon },
    background: { label: "Background Checked", icon: VerifiedIcon },
    address: { label: "Address Verified", icon: LocationIcon }
  };

  const badge = badges[type] || badges.email;
  const Icon = badge.icon;

  return (
    <Tooltip title={badge.label}>
      <Chip
        icon={<Icon sx={{ fontSize: 14 }} />}
        label={value || badge.label}
        size="small"
        variant="outlined"
        color="success"
        sx={{ height: 24 }}
      />
    </Tooltip>
  );
};

// ==========================================================
// SERVICE CARD COMPONENT
// ==========================================================
const ServiceCard = ({ service, price, duration, isActive }) => (
  <Card variant="outlined" sx={{ p: 2 }}>
    <Stack direction="row" justifyContent="space-between" alignItems="center">
      <Box>
        <Typography variant="body1" fontWeight="600">
          {service}
        </Typography>
        <Stack direction="row" spacing={2} mt={0.5}>
          {price !== undefined && price !== null && price !== "" && (
            <Typography variant="caption" color="primary.main" fontWeight="bold">
              ₹{toNumber(price).toLocaleString()}
            </Typography>
          )}
          {duration && (
            <Typography variant="caption" color="text.secondary">
              ~{duration} mins
            </Typography>
          )}
        </Stack>
      </Box>
      <Chip
        label={isActive ? "Available" : "Unavailable"}
        size="small"
        color={isActive ? "success" : "default"}
      />
    </Stack>
  </Card>
);

// ==========================================================
// REVIEW CARD COMPONENT
// ==========================================================
const ReviewCard = ({ review }) => {
  const createdAt = parseDate(review.createdAt);

  return (
    <Card variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={2}>
        <Avatar sx={{ bgcolor: "primary.main" }}>
          {review.customerName?.charAt(0) || "C"}
        </Avatar>
        <Box flex={1}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="body2" fontWeight="600">
              {review.customerName || "Customer"}
            </Typography>
            <Rating value={toNumber(review.rating)} readOnly size="small" />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {createdAt ? formatDistanceToNow(createdAt, { addSuffix: true }) : "Recently"}
          </Typography>
          {review.comment && (
            <Typography variant="body2" color="text.secondary" mt={1}>
              {review.comment}
            </Typography>
          )}
        </Box>
      </Stack>
    </Card>
  );
};

// ==========================================================
// MAIN PROVIDER PROFILE CARD COMPONENT
// ==========================================================
const ProviderProfileCard = ({
  profile,
  loading = false,
  onEdit = null,
  onShare = null,
  onRefresh = null,
  showStats = true,
  showServices = true,
  showReviews = true,
  compact = false
}) => {
  const navigate = useNavigate();
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Reset image error when the avatar changes
  useEffect(() => {
    setImageError(false);
  }, [profile?.avatar]);

  const status = useMemo(
    () => statusConfig[profile?.status] || statusConfig.PENDING,
    [profile?.status]
  );
  const StatusIcon = status.icon;

  const rating = toNumber(profile?.rating);
  const responseRate = profile?.stats?.responseRate;

  const stats = useMemo(
    () => [
      {
        title: "Total Bookings",
        value: toNumber(profile?.stats?.totalBookings),
        icon: WorkIcon,
        color: "primary"
      },
      {
        title: "Completed Jobs",
        value: toNumber(profile?.stats?.completedJobs),
        icon: CheckCircleIcon,
        color: "success"
      },
      {
        title: "Rating",
        value: rating.toFixed(1),
        icon: StarIcon,
        color: "warning"
      },
      {
        title: "Response Rate",
        value:
          responseRate === undefined || responseRate === null ? "—" : `${toNumber(responseRate)}%`,
        icon: TimeIcon,
        color: "info"
      }
    ],
    [profile, rating, responseRate]
  );

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  const showMessage = (message, severity = "success") =>
    setSnackbar({ open: true, message, severity });

  const closeSnackbar = () => setSnackbar((prev) => ({ ...prev, open: false }));

  // Handlers
  const handleEdit = () => {
    if (onEdit) {
      onEdit(profile);
    } else {
      navigate("/provider/profile/edit");
    }
  };

  const handleShare = async () => {
    if (onShare) {
      onShare(profile);
      return;
    }

    const shareData = {
      title: `${profile?.name} - Service Provider`,
      text: `Check out ${profile?.name}'s profile on Quickks!`,
      url: shareUrl
    };

    if (navigator.share && !compact) {
      try {
        await navigator.share(shareData);
        showMessage("Profile shared successfully!");
      } catch (error) {
        // User cancelled the native share sheet: not an error
        if (error?.name !== "AbortError") {
          console.error("Share failed:", error);
          setShareDialogOpen(true);
        }
      }
    } else {
      setShareDialogOpen(true);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showMessage("Profile link copied to clipboard!");
      setShareDialogOpen(false);
    } catch (error) {
      showMessage("Failed to copy link", "error");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleRefresh = () => {
    if (onRefresh) onRefresh();
  };

  // Loading state
  if (loading) {
    return (
      <Paper sx={{ p: 3, mb: 4 }}>
        <Stack spacing={3}>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Skeleton width={200} height={40} />
            <Skeleton width={120} height={36} />
          </Box>
          <Grid container spacing={2}>
            {[1, 2, 3, 4].map((i) => (
              <Grid item xs={12} sm={6} md={3} key={i}>
                <Skeleton variant="rectangular" height={100} />
              </Grid>
            ))}
          </Grid>
          <Skeleton variant="rectangular" height={200} />
        </Stack>
      </Paper>
    );
  }

  if (!profile) {
    return (
      <Paper sx={{ p: 4, mb: 4, textAlign: "center" }}>
        <Typography variant="h6" color="text.secondary" gutterBottom>
          No Profile Data Available
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Please complete your provider profile to start receiving bookings.
        </Typography>
        <Button variant="contained" onClick={handleEdit} sx={{ mt: 2 }}>
          Complete Profile
        </Button>
      </Paper>
    );
  }

  const firstServiceName = getServiceName(profile.services?.[0]);
  const serviceTypeLabel = profile.serviceType || firstServiceName;
  const contactLine = [profile.email, profile.phone].filter(Boolean).join(" • ");
  const createdAt = parseDate(profile.createdAt);
  const languages =
    Array.isArray(profile.languages) && profile.languages.length > 0
      ? profile.languages.join(", ")
      : "English";
  const avatarSrc = profile.avatar && !imageError ? profile.avatar : undefined;

  // Compact version for sidebars/list views
  if (compact) {
    return (
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <Avatar
            src={avatarSrc}
            imgProps={{ onError: () => setImageError(true) }}
            sx={{ width: 56, height: 56, bgcolor: "primary.main" }}
          >
            {profile.name?.charAt(0) || "P"}
          </Avatar>
          <Box flex={1}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="subtitle1" fontWeight="bold">
                {profile.name}
              </Typography>
              <Chip
                label={status.label}
                color={status.color}
                size="small"
                icon={<StatusIcon sx={{ fontSize: 14 }} />}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {serviceTypeLabel || "Service Provider"}
            </Typography>
            <Stack direction="row" spacing={1} mt={0.5}>
              <Rating value={rating} readOnly size="small" />
              <Typography variant="caption" color="text.secondary">
                ({profile.reviewCount || 0})
              </Typography>
            </Stack>
          </Box>
        </Stack>
      </Paper>
    );
  }

  // Full version
  return (
    <>
      <Paper sx={{ p: 3, mb: 4, borderRadius: 2 }}>
        {/* Header Section */}
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="flex-start"
          flexWrap="wrap"
          gap={2}
        >
          <Box display="flex" gap={2} alignItems="center">
            <Avatar
              src={avatarSrc}
              imgProps={{ onError: () => setImageError(true) }}
              sx={{ width: 80, height: 80, bgcolor: "primary.main", fontSize: 32 }}
            >
              {profile.name?.charAt(0) || "P"}
            </Avatar>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="h5" fontWeight="bold">
                  {profile.name}
                </Typography>
                {profile.verified && (
                  <Tooltip title="Verified Provider">
                    <VerifiedIcon color="primary" fontSize="small" />
                  </Tooltip>
                )}
                <Chip
                  label={status.label}
                  color={status.color}
                  size="small"
                  icon={<StatusIcon sx={{ fontSize: 14 }} />}
                />
              </Stack>
              {contactLine && (
                <Typography variant="body2" color="text.secondary" mt={0.5}>
                  {contactLine}
                </Typography>
              )}
              {profile.address && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="flex"
                  alignItems="center"
                  gap={0.5}
                  mt={0.5}
                >
                  <LocationIcon fontSize="inherit" />
                  {profile.address}
                </Typography>
              )}
            </Box>
          </Box>

          <Box display="flex" gap={1}>
            <Tooltip title="Refresh Profile">
              <IconButton onClick={handleRefresh} size="small">
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Share Profile">
              <IconButton onClick={handleShare} size="small">
                <ShareIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Print Profile">
              <IconButton onClick={handlePrint} size="small">
                <PrintIcon />
              </IconButton>
            </Tooltip>
            <Button variant="contained" startIcon={<EditIcon />} onClick={handleEdit}>
              Edit Profile
            </Button>
          </Box>
        </Box>

        {/* Description/Bio */}
        {profile.bio && (
          <Box mt={3}>
            <Typography variant="body2" color="text.secondary">
              {profile.bio}
            </Typography>
          </Box>
        )}

        <Divider sx={{ my: 3 }} />

        {/* Statistics Section */}
        {showStats && (
          <Box mb={4}>
            <Typography variant="h6" gutterBottom>
              Performance Statistics
            </Typography>
            <Grid container spacing={2}>
              {stats.map((stat) => (
                <Grid item xs={12} sm={6} md={3} key={stat.title}>
                  <StatCard {...stat} />
                </Grid>
              ))}
            </Grid>
          </Box>
        )}

        {/* Services Section */}
        {showServices && profile.services?.length > 0 && (
          <Box mb={4}>
            <Typography variant="h6" gutterBottom>
              Services Offered
            </Typography>
            <Grid container spacing={2}>
              {profile.services.map((service, index) => (
                <Grid item xs={12} sm={6} md={4} key={index}>
                  <ServiceCard
                    service={getServiceName(service)}
                    price={typeof service === "object" ? service.price : undefined}
                    duration={typeof service === "object" ? service.duration : undefined}
                    isActive={typeof service === "object" ? service.isActive !== false : true}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>
        )}

        {/* Details Grid */}
        <Grid container spacing={2} mb={3}>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="caption" color="text.secondary">
              Service Type
            </Typography>
            <Typography variant="body2" fontWeight="500">
              {serviceTypeLabel || "Not specified"}
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="caption" color="text.secondary">
              Experience
            </Typography>
            <Typography variant="body2" fontWeight="500">
              {toNumber(profile.experienceYears)} years
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="caption" color="text.secondary">
              Member Since
            </Typography>
            <Typography variant="body2" fontWeight="500">
              {createdAt ? format(createdAt, "MMM dd, yyyy") : "N/A"}
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="caption" color="text.secondary">
              Languages
            </Typography>
            <Typography variant="body2" fontWeight="500">
              {languages}
            </Typography>
          </Grid>
        </Grid>

        {/* Verification Badges */}
        {profile.verifications && Object.values(profile.verifications).some(Boolean) && (
          <Box mb={3}>
            <Typography variant="caption" color="text.secondary" gutterBottom display="block">
              Verification Status
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {profile.verifications.email && <VerificationBadge verified type="email" />}
              {profile.verifications.phone && <VerificationBadge verified type="phone" />}
              {profile.verifications.id && <VerificationBadge verified type="id" />}
              {profile.verifications.background && <VerificationBadge verified type="background" />}
              {profile.verifications.address && <VerificationBadge verified type="address" />}
            </Stack>
          </Box>
        )}

        {/* Certifications */}
        {profile.certifications?.length > 0 && (
          <Box mb={3}>
            <Typography variant="caption" color="text.secondary" gutterBottom display="block">
              Certifications
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {profile.certifications.map((cert, index) => (
                <Chip
                  key={index}
                  label={typeof cert === "string" ? cert : cert?.name || cert?.title || ""}
                  size="small"
                  variant="outlined"
                  icon={<SchoolIcon />}
                />
              ))}
            </Stack>
          </Box>
        )}

        {/* Reviews Section */}
        {showReviews && profile.reviews?.length > 0 && (
          <Box mt={3}>
            <Typography variant="h6" gutterBottom>
              Customer Reviews
              <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                ({profile.reviewCount || profile.reviews.length} reviews)
              </Typography>
            </Typography>
            <Stack spacing={2}>
              {profile.reviews.slice(0, 3).map((review, index) => (
                <ReviewCard key={review.id || index} review={review} />
              ))}
              {profile.reviews.length > 3 && (
                <Button variant="text" onClick={() => navigate("/provider/reviews")}>
                  View All Reviews
                </Button>
              )}
            </Stack>
          </Box>
        )}

        {/* Status Description */}
        {status.description && (
          <Alert severity={status.severity} sx={{ mt: 3 }}>
            <Typography variant="body2">{status.description}</Typography>
            {profile.status === "PENDING" && (
              <Typography variant="caption" display="block" mt={1}>
                Your application is being reviewed. This usually takes 2-3 business days.
              </Typography>
            )}
            {profile.status === "REJECTED" && profile.rejectionReason && (
              <Typography variant="caption" display="block" mt={1}>
                Reason: {profile.rejectionReason}
              </Typography>
            )}
          </Alert>
        )}
      </Paper>

      {/* Share Dialog */}
      <Dialog
        open={shareDialogOpen}
        onClose={() => setShareDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Share Profile</DialogTitle>
        <DialogContent>
          <Stack spacing={3} alignItems="center" sx={{ py: 2 }}>
            <QRCodeSVG value={shareUrl} size={200} />
            <TextField
              fullWidth
              value={shareUrl}
              InputProps={{
                readOnly: true,
                endAdornment: (
                  <IconButton onClick={handleCopyLink}>
                    <CopyIcon />
                  </IconButton>
                )
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShareDialogOpen(false)}>Close</Button>
          <Button variant="contained" onClick={handleCopyLink}>
            Copy Link
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={closeSnackbar}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity={snackbar.severity} onClose={closeSnackbar}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
};

// ==========================================================
// EXPORTS
// ==========================================================
export default ProviderProfileCard;
export { statusConfig, SERVICE_TYPES };