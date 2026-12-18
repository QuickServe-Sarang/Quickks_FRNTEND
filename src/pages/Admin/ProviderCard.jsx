
// src/components/Provider/ProviderCard.jsx
// Modern, responsive Provider Card
// Existing provider fields, props and actions preserved.

import React, { useState, useMemo, useCallback } from "react";
import PropTypes from "prop-types";

import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Box,
  Chip,
  Stack,
  Avatar,
  LinearProgress,
  Tooltip,
  IconButton,
  Button,
  Divider,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Skeleton,
  Badge,
  Rating,
} from "@mui/material";

import {
  Star,
  LocationOn,
  Verified as VerifiedIcon,
  Warning as WarningIcon,
  Block as BlockIcon,
  Edit,
  Delete,
  Visibility,
  Email,
  Phone,
  Work,
  CalendarToday,
  MoreVert,
  CheckCircle,
  Cancel,
  Pending,
  ReportProblem,
  Speed,
  ThumbUp,
  Assignment,
  Payment,
  Schedule,
  TrendingUp,
  Shield,
} from "@mui/icons-material";

import { format, formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../contexts/NotificationContext";

// --------------------------------------------------
// CONSTANTS
// --------------------------------------------------

const PROVIDER_STATUS = {
  PENDING: {
    label: "Pending",
    color: "warning",
    icon: Pending,
  },
  APPROVED: {
    label: "Approved",
    color: "success",
    icon: CheckCircle,
  },
  SUSPENDED: {
    label: "Suspended",
    color: "error",
    icon: Cancel,
  },
  REJECTED: {
    label: "Rejected",
    color: "error",
    icon: Cancel,
  },
  ACTIVE: {
    label: "Active",
    color: "success",
    icon: CheckCircle,
  },
  INACTIVE: {
    label: "Inactive",
    color: "default",
    icon: BlockIcon,
  },
};

const VERIFICATION_STATUS = {
  VERIFIED: {
    label: "Verified",
    color: "success",
    icon: VerifiedIcon,
  },
  PENDING: {
    label: "Pending Verification",
    color: "warning",
    icon: Pending,
  },
  REJECTED: {
    label: "Verification Failed",
    color: "error",
    icon: Cancel,
  },
};

const STRIKE_THRESHOLDS = {
  WARNING: 1,
  DANGER: 2,
  SUSPEND: 3,
};

// --------------------------------------------------
// HELPER FUNCTIONS
// --------------------------------------------------

const getInitials = (name) => {
  if (!name || typeof name !== "string") return "PR";

  return name
    .trim()
    .split(/\s+/)
    .map((word) => word[0] || "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

const formatCurrency = (amount) => {
  const value = Number(amount);

  if (!Number.isFinite(value)) return "N/A";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
};

const getValidDate = (date) => {
  if (!date) return null;

  const parsedDate = new Date(date);

  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
};

const formatDate = (date) => {
  const validDate = getValidDate(date);

  return validDate ? format(validDate, "MMM yyyy") : "N/A";
};

const formatLastActive = (date) => {
  const validDate = getValidDate(date);

  return validDate
    ? formatDistanceToNow(validDate, { addSuffix: true })
    : "N/A";
};

const getAcceptanceRateColor = (rate) => {
  if (rate >= 80) return "#16a34a";
  if (rate >= 50) return "#f59e0b";
  return "#ef4444";
};

const getProgressValue = (value) => {
  const number = Number(value);

  if (!Number.isFinite(number)) return 0;

  return Math.min(100, Math.max(0, number));
};

// --------------------------------------------------
// SMALL REUSABLE COMPONENTS
// --------------------------------------------------

const InfoItem = ({ icon: Icon, label, value, color = "#64748b" }) => {
  if (value === undefined || value === null || value === "") return null;

  return (
    <Stack
      direction="row"
      spacing={1}
      alignItems="center"
      sx={{ minWidth: 0 }}
    >
      <Box
        sx={{
          width: 32,
          height: 32,
          minWidth: 32,
          borderRadius: "10px",
          bgcolor: "#f1f5f9",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon sx={{ fontSize: 17, color }} />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="caption"
          sx={{ color: "#94a3b8", display: "block", lineHeight: 1.3 }}
        >
          {label}
        </Typography>

        <Typography
          variant="body2"
          sx={{
            color: "#334155",
            fontWeight: 600,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {value}
        </Typography>
      </Box>
    </Stack>
  );
};

InfoItem.propTypes = {
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.number,
  ]),
  color: PropTypes.string,
};

// --------------------------------------------------
// STAT ITEM
// --------------------------------------------------

const StatItem = ({ icon: Icon, label, value, color }) => (
  <Box
    sx={{
      p: 1.5,
      borderRadius: 2.5,
      bgcolor: "#f8fafc",
      border: "1px solid #eef2f7",
      minWidth: 0,
    }}
  >
    <Stack direction="row" spacing={1} alignItems="center" mb={0.8}>
      <Icon sx={{ fontSize: 17, color }} />

      <Typography
        variant="caption"
        sx={{
          color: "#64748b",
          fontWeight: 600,
        }}
      >
        {label}
      </Typography>
    </Stack>

    <Typography
      variant="h6"
      sx={{
        fontWeight: 800,
        color: "#1e293b",
        fontSize: { xs: "1rem", sm: "1.15rem" },
      }}
    >
      {value}
    </Typography>
  </Box>
);

StatItem.propTypes = {
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.number,
  ]),
  color: PropTypes.string,
};

// --------------------------------------------------
// PROVIDER CARD
// --------------------------------------------------

const ProviderCard = ({
  provider,
  onClick,
  onEdit,
  onDelete,
  onToggleStatus,
  onViewDetails,
  onSuspend,
  onActivate,
  onGiveStrike,
  showActions = false,
  variant = "default",
  loading = false,
  compact = false,
}) => {
  const navigate = useNavigate();

  // Call hooks unconditionally.
  // NotificationProvider must be available above this component.
  const notificationContext = useNotifications();
  const addNotification = notificationContext?.addNotification;

  const [anchorEl, setAnchorEl] = useState(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [imageError, setImageError] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // --------------------------------------------------
  // PROVIDER DATA MAPPING
  // --------------------------------------------------

  const providerData = useMemo(() => {
    if (!provider) return null;

    const rawSpecialties =
      provider.specialties || provider.skills || [];

    return {
      id: provider.providerId ?? provider.id,

      name:
        provider.fullName ||
        provider.name ||
        provider.full_name ||
        "Unnamed Provider",

      email: provider.email,

      phone: provider.phone || provider.phoneNumber,

      profileImage: provider.profileImage,

      rating: Number(provider.rating ?? 0),

      totalReviews: Number(
        provider.totalReviews ??
        provider.reviewCount ??
        0
      ),

      activeStrikes: Number(
        provider.activeStrikes ??
        provider.strikes ??
        0
      ),

      isSuspended:
        provider.suspended === true ||
        provider.isSuspended === true,

      jobsCompleted: Number(
        provider.jobsCompleted ??
        provider.completedJobsCount ??
        provider.completedJobs ??
        0
      ),

      acceptanceRate: Number(provider.acceptanceRate ?? 0),

      specialties: Array.isArray(rawSpecialties)
        ? rawSpecialties
        : [],

      location: provider.location || provider.area,

      verified:
        provider.verified === true ||
        provider.status === "APPROVED",

      responseTime: provider.responseTime,

      joinedDate:
        provider.joinedDate ||
        provider.createdAt ||
        provider.joinedAt,

      status: provider.status || "PENDING",

      experienceYears: Number(provider.experienceYears ?? 0),

      basePrice: Number(provider.basePrice ?? 0),

      serviceType: provider.serviceType,

      verificationStatus: provider.verificationStatus,

      totalEarnings: Number(provider.totalEarnings ?? 0),

      completionRate: Number(provider.completionRate ?? 0),

      lastActive: provider.lastActive,
    };
  }, [provider]);

  // --------------------------------------------------
  // STATUS CONFIGURATION
  // --------------------------------------------------

  const statusConfig = useMemo(() => {
    if (!providerData) return PROVIDER_STATUS.PENDING;

    if (
      providerData.isSuspended ||
      providerData.status === "SUSPENDED"
    ) {
      return PROVIDER_STATUS.SUSPENDED;
    }

    if (providerData.status === "PENDING") {
      return PROVIDER_STATUS.PENDING;
    }

    if (providerData.status === "REJECTED") {
      return PROVIDER_STATUS.REJECTED;
    }

    if (
      providerData.status === "INACTIVE" ||
      providerData.status === "INACTIVE_PROVIDER"
    ) {
      return PROVIDER_STATUS.INACTIVE;
    }

    if (providerData.activeStrikes >= STRIKE_THRESHOLDS.DANGER) {
      return {
        ...PROVIDER_STATUS.APPROVED,
        label: "At Risk",
        color: "warning",
      };
    }

    return (
      PROVIDER_STATUS[providerData.status] ||
      PROVIDER_STATUS.APPROVED
    );
  }, [providerData]);

  const verificationConfig = useMemo(() => {
    if (!providerData) return VERIFICATION_STATUS.PENDING;

    return (
      VERIFICATION_STATUS[providerData.verificationStatus] ||
      VERIFICATION_STATUS.PENDING
    );
  }, [providerData]);

  const strikeLevel = useMemo(() => {
    const strikes = providerData?.activeStrikes || 0;

    if (strikes === 0) return "none";
    if (strikes < STRIKE_THRESHOLDS.DANGER) return "warning";

    return "danger";
  }, [providerData]);

  const StatusIcon = statusConfig.icon;
  const VerificationIcon = verificationConfig.icon;

  // --------------------------------------------------
  // CLICK HANDLERS
  // --------------------------------------------------

  const handleClick = useCallback(
    (event) => {
      if (event?.defaultPrevented) return;

      if (onClick) {
        onClick(providerData);
      } else if (onViewDetails) {
        onViewDetails(providerData);
      } else if (providerData?.id !== undefined && providerData?.id !== null) {
        navigate(`/admin/providers/${providerData.id}`);
      }
    },
    [providerData, onClick, onViewDetails, navigate]
  );

  const handleMenuOpen = (event) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleAction = (action, event) => {
    event?.stopPropagation();

    setPendingAction(action);
    setConfirmDialogOpen(true);
    handleMenuClose();
  };

  const handleDialogClose = () => {
    if (actionLoading) return;

    setConfirmDialogOpen(false);
    setPendingAction(null);
  };

  // --------------------------------------------------
  // CONFIRM ACTION
  // --------------------------------------------------

  const confirmAction = async () => {
    if (!pendingAction || actionLoading) return;

    setActionLoading(true);

    try {
      switch (pendingAction) {
        case "edit":
          if (onEdit) onEdit(providerData);
          break;

        case "delete":
          if (onDelete) await onDelete(providerData);
          break;

        case "suspend":
          if (onSuspend) {
            await onSuspend(providerData);
          } else if (onToggleStatus) {
            await onToggleStatus(providerData);
          }
          break;

        case "activate":
          if (onActivate) {
            await onActivate(providerData);
          } else if (onToggleStatus) {
            await onToggleStatus(providerData);
          }
          break;

        case "strike":
          if (onGiveStrike) await onGiveStrike(providerData);
          break;

        default:
          break;
      }

      addNotification?.({
        type: "success",
        title: "Action Completed",
        message: `${pendingAction} action completed successfully`,
      });

      setConfirmDialogOpen(false);
      setPendingAction(null);
    } catch (error) {
      addNotification?.({
        type: "error",
        title: "Action Failed",
        message:
          error?.message ||
          `Failed to ${pendingAction} provider`,
      });
    } finally {
      setActionLoading(false);
    }
  };

  // --------------------------------------------------
  // LOADING STATE
  // --------------------------------------------------

  if (loading) {
    return (
      <Card
        sx={{
          height: "100%",
          borderRadius: 4,
          border: "1px solid #e2e8f0",
          boxShadow: "0 4px 18px rgba(15,23,42,0.05)",
        }}
      >
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction="row" spacing={2} alignItems="center">
            <Skeleton variant="circular" width={64} height={64} />

            <Box flex={1}>
              <Skeleton variant="text" width="70%" height={30} />
              <Skeleton variant="text" width="45%" />
            </Box>
          </Stack>

          <Skeleton
            variant="rounded"
            height={90}
            sx={{ mt: 3, mb: 2 }}
          />

          <Skeleton variant="text" width="100%" />
          <Skeleton variant="text" width="80%" />
        </CardContent>
      </Card>
    );
  }

  if (!providerData) return null;

  // --------------------------------------------------
  // RENDER SPECIALTIES
  // --------------------------------------------------

  const renderSpecialties = () => {
    const specialties = providerData.specialties;

    if (!specialties.length) return null;

    const visibleCount = compact ? 2 : 3;

    return (
      <Box sx={{ mt: 2 }}>
        <Typography
          variant="caption"
          sx={{
            color: "#64748b",
            fontWeight: 700,
            display: "block",
            mb: 1,
          }}
        >
          SKILLS & SPECIALTIES
        </Typography>

        <Stack
          direction="row"
          spacing={0.8}
          flexWrap="wrap"
          useFlexGap
        >
          {specialties.slice(0, visibleCount).map((specialty, index) => (
            <Chip
              key={`${specialty}-${index}`}
              label={specialty}
              size="small"
              sx={{
                bgcolor: "#eef2ff",
                color: "#4338ca",
                fontWeight: 600,
                borderRadius: 2,
                mb: 0.5,
              }}
            />
          ))}

          {specialties.length > visibleCount && (
            <Chip
              label={`+${specialties.length - visibleCount}`}
              size="small"
              variant="outlined"
              sx={{ borderRadius: 2, mb: 0.5 }}
            />
          )}
        </Stack>
      </Box>
    );
  };

  // --------------------------------------------------
  // RENDER STRIKES
  // --------------------------------------------------

  const renderStrikes = () => {
    const strikes = providerData.activeStrikes;

    return (
      <Stack direction="row" spacing={1} alignItems="center">
        <Typography
          variant="caption"
          sx={{ color: "#64748b", fontWeight: 600 }}
        >
          Active Strikes
        </Typography>

        <Stack direction="row" spacing={0.5}>
          {[1, 2, 3].map((number) => (
            <Box
              key={number}
              sx={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                bgcolor:
                  number <= strikes ? "#ef4444" : "#e2e8f0",
              }}
            />
          ))}
        </Stack>

        <Typography
          variant="caption"
          sx={{ color: "#ef4444", fontWeight: 700 }}
        >
          {strikes}/3
        </Typography>
      </Stack>
    );
  };

  // --------------------------------------------------
  // RENDER KPI SECTION
  // --------------------------------------------------

  const renderKPIs = () => (
    <Box sx={{ mt: 2.5 }}>
      <Typography
        variant="caption"
        sx={{
          color: "#64748b",
          fontWeight: 700,
          display: "block",
          mb: 1.2,
        }}
      >
        PERFORMANCE OVERVIEW
      </Typography>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            sm: "repeat(2, minmax(0, 1fr))",
          },
          gap: 1.2,
        }}
      >
        <StatItem
          icon={Assignment}
          label="Jobs Completed"
          value={providerData.jobsCompleted.toLocaleString("en-IN")}
          color="#2563eb"
        />

        {providerData.basePrice > 0 && (
          <StatItem
            icon={Payment}
            label="Base Price"
            value={formatCurrency(providerData.basePrice)}
            color="#16a34a"
          />
        )}

        {providerData.totalEarnings > 0 && (
          <StatItem
            icon={TrendingUp}
            label="Total Earnings"
            value={formatCurrency(providerData.totalEarnings)}
            color="#0d9488"
          />
        )}

        {providerData.completionRate > 0 && (
          <StatItem
            icon={ThumbUp}
            label="Completion Rate"
            value={`${providerData.completionRate}%`}
            color="#7c3aed"
          />
        )}

        {providerData.joinedDate && !compact && (
          <StatItem
            icon={CalendarToday}
            label="Member Since"
            value={formatDate(providerData.joinedDate)}
            color="#0284c7"
          />
        )}

        {providerData.lastActive && !compact && (
          <StatItem
            icon={Schedule}
            label="Last Active"
            value={formatLastActive(providerData.lastActive)}
            color="#d97706"
          />
        )}
      </Box>

      {providerData.acceptanceRate > 0 && (
        <Box
          sx={{
            mt: 1.5,
            p: 1.8,
            border: "1px solid #eef2f7",
            borderRadius: 2.5,
          }}
        >
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            mb={1}
          >
            <Stack direction="row" spacing={0.8} alignItems="center">
              <Speed sx={{ fontSize: 17, color: "#64748b" }} />

              <Typography
                variant="caption"
                sx={{ fontWeight: 700, color: "#64748b" }}
              >
                ACCEPTANCE RATE
              </Typography>
            </Stack>

            <Typography
              variant="body2"
              sx={{
                fontWeight: 800,
                color: getAcceptanceRateColor(
                  providerData.acceptanceRate
                ),
              }}
            >
              {providerData.acceptanceRate}%
            </Typography>
          </Stack>

          <LinearProgress
            variant="determinate"
            value={getProgressValue(providerData.acceptanceRate)}
            sx={{
              height: 8,
              borderRadius: 5,
              bgcolor: "#e2e8f0",
              "& .MuiLinearProgress-bar": {
                borderRadius: 5,
                bgcolor: getAcceptanceRateColor(
                  providerData.acceptanceRate
                ),
              },
            }}
          />
        </Box>
      )}
    </Box>
  );

  // --------------------------------------------------
  // CONTACT INFORMATION
  // --------------------------------------------------

  const renderContactInfo = () => {
    if (compact || (!providerData.email && !providerData.phone)) {
      return null;
    }

    return (
      <Box sx={{ mt: 2.5 }}>
        <Divider sx={{ mb: 2 }} />

        <Typography
          variant="caption"
          sx={{
            color: "#64748b",
            fontWeight: 700,
            display: "block",
            mb: 1.5,
          }}
        >
          CONTACT INFORMATION
        </Typography>

        <Stack spacing={1.5}>
          <InfoItem
            icon={Email}
            label="Email Address"
            value={providerData.email}
          />

          <InfoItem
            icon={Phone}
            label="Phone Number"
            value={providerData.phone}
          />
        </Stack>
      </Box>
    );
  };

  // --------------------------------------------------
  // ACTION MENU
  // --------------------------------------------------

  const renderActions = () => {
    if (!showActions || compact) return null;

    return (
      <>
        <Stack direction="row" spacing={1}>
          <Tooltip title="View Provider Details">
            <IconButton
              size="small"
              color="primary"
              onClick={(event) => {
                event.stopPropagation();
                handleClick(event);
              }}
              sx={{
                bgcolor: "#eff6ff",
                borderRadius: 2,
                "&:hover": { bgcolor: "#dbeafe" },
              }}
            >
              <Visibility fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title="More Actions">
            <IconButton
              size="small"
              onClick={handleMenuOpen}
              sx={{
                bgcolor: "#f1f5f9",
                borderRadius: 2,
                "&:hover": { bgcolor: "#e2e8f0" },
              }}
            >
              <MoreVert fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          onClick={(event) => event.stopPropagation()}
          anchorOrigin={{
            vertical: "bottom",
            horizontal: "right",
          }}
          transformOrigin={{
            vertical: "top",
            horizontal: "right",
          }}
          PaperProps={{
            sx: {
              minWidth: 190,
              borderRadius: 2.5,
              boxShadow: "0 10px 35px rgba(15,23,42,0.12)",
            },
          }}
        >
          <MenuItem onClick={(event) => handleAction("edit", event)}>
            <Edit fontSize="small" sx={{ mr: 1.5 }} />
            Edit Provider
          </MenuItem>

          {providerData.isSuspended ||
          providerData.status === "SUSPENDED" ? (
            <MenuItem
              onClick={(event) => handleAction("activate", event)}
            >
              <CheckCircle
                fontSize="small"
                sx={{ mr: 1.5, color: "success.main" }}
              />
              Activate
            </MenuItem>
          ) : (
            <MenuItem
              onClick={(event) => handleAction("suspend", event)}
            >
              <BlockIcon
                fontSize="small"
                sx={{ mr: 1.5, color: "warning.main" }}
              />
              Suspend
            </MenuItem>
          )}

          {providerData.activeStrikes < STRIKE_THRESHOLDS.DANGER && (
            <MenuItem
              onClick={(event) => handleAction("strike", event)}
            >
              <WarningIcon
                fontSize="small"
                sx={{ mr: 1.5, color: "error.main" }}
              />
              Give Strike
            </MenuItem>
          )}

          <Divider />

          <MenuItem
            onClick={(event) => handleAction("delete", event)}
            sx={{ color: "error.main" }}
          >
            <Delete fontSize="small" sx={{ mr: 1.5 }} />
            Delete Provider
          </MenuItem>
        </Menu>

        {/* Confirmation Dialog */}

        <Dialog
          open={confirmDialogOpen}
          onClose={handleDialogClose}
          onClick={(event) => event.stopPropagation()}
          fullWidth
          maxWidth="xs"
          PaperProps={{
            sx: {
              borderRadius: 3,
              p: 0.5,
            },
          }}
        >
          <DialogTitle sx={{ fontWeight: 800 }}>
            Confirm Action
          </DialogTitle>

          <DialogContent>
            <DialogContentText sx={{ color: "#64748b" }}>
              Are you sure you want to{" "}
              <strong>{pendingAction}</strong>{" "}
              {providerData.name}?

              {pendingAction === "delete" &&
                " This action cannot be undone."}

              {pendingAction === "strike" &&
                " This will add a strike to their account."}
            </DialogContentText>
          </DialogContent>

          <DialogActions sx={{ p: 2 }}>
            <Button
              onClick={handleDialogClose}
              disabled={actionLoading}
              color="inherit"
            >
              Cancel
            </Button>

            <Button
              onClick={confirmAction}
              disabled={actionLoading}
              variant="contained"
              color={pendingAction === "delete" ? "error" : "primary"}
              sx={{
                borderRadius: 2,
                px: 2.5,
                fontWeight: 700,
              }}
            >
              {actionLoading ? "Processing..." : "Confirm"}
            </Button>
          </DialogActions>
        </Dialog>
      </>
    );
  };

  // --------------------------------------------------
  // MAIN CARD UI
  // --------------------------------------------------

  return (
    <Card
      onClick={handleClick}
      sx={{
        width: "100%",
        height: "100%",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "visible",
        borderRadius: 4,
        bgcolor: "#ffffff",
        border: "1px solid #e2e8f0",
        boxShadow: "0 4px 18px rgba(15,23,42,0.045)",
        cursor: onClick || onViewDetails || providerData.id
          ? "pointer"
          : "default",
        transition: "all 0.25s ease",
        "&:hover": {
          transform: compact ? "none" : "translateY(-4px)",
          boxShadow: compact
            ? "0 4px 18px rgba(15,23,42,0.045)"
            : "0 12px 30px rgba(15,23,42,0.10)",
          borderColor: "#cbd5e1",
        },
        borderTop: "4px solid",
        borderTopColor:
          statusConfig.color === "success"
            ? "#16a34a"
            : statusConfig.color === "warning"
              ? "#f59e0b"
              : statusConfig.color === "error"
                ? "#ef4444"
                : "#94a3b8",
      }}
    >
      <CardContent
        sx={{
          p: { xs: 2, sm: 2.5 },
          flex: 1,
          "&:last-child": { pb: 2.5 },
        }}
      >
        {/* TOP STATUS SECTION */}

        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={1}
          sx={{ mb: 2.5 }}
        >
          <Chip
            icon={<StatusIcon sx={{ fontSize: "16px !important" }} />}
            label={statusConfig.label}
            size="small"
            color={statusConfig.color}
            sx={{
              fontWeight: 700,
              borderRadius: 2,
            }}
          />

          <Stack direction="row" spacing={0.7} alignItems="center">
            {strikeLevel === "warning" && (
              <Tooltip title="Provider has active strikes">
                <Chip
                  icon={<WarningIcon />}
                  label={`${providerData.activeStrikes} Strike`}
                  size="small"
                  color="warning"
                  variant="outlined"
                />
              </Tooltip>
            )}

            {strikeLevel === "danger" && (
              <Tooltip title="Provider is at risk of suspension">
                <Chip
                  icon={<ReportProblem />}
                  label="At Risk"
                  size="small"
                  color="error"
                />
              </Tooltip>
            )}

            {providerData.verified && (
              <Tooltip title="Verified Provider">
                <VerifiedIcon
                  sx={{ color: "#16a34a", fontSize: 22 }}
                />
              </Tooltip>
            )}
          </Stack>
        </Stack>

        {/* PROVIDER PROFILE HEADER */}

        <Stack
          direction="row"
          spacing={1.8}
          alignItems="center"
          sx={{ minWidth: 0 }}
        >
          <Badge
            overlap="circular"
            anchorOrigin={{
              vertical: "bottom",
              horizontal: "right",
            }}
            badgeContent={
              providerData.verified ? (
                <VerifiedIcon
                  sx={{
                    fontSize: 18,
                    color: "#16a34a",
                    bgcolor: "#fff",
                    borderRadius: "50%",
                  }}
                />
              ) : null
            }
          >
            <Avatar
              src={
                imageError ? undefined : providerData.profileImage
              }
              alt={providerData.name}
              imgProps={{
                onError: () => setImageError(true),
              }}
              sx={{
                width: compact ? 52 : { xs: 58, sm: 68 },
                height: compact ? 52 : { xs: 58, sm: 68 },
                bgcolor: "#4f46e5",
                background:
                  "linear-gradient(135deg, #6366f1, #4338ca)",
                fontSize: "1.2rem",
                fontWeight: 800,
                border: "3px solid #eef2ff",
              }}
            >
              {getInitials(providerData.name)}
            </Avatar>
          </Badge>

          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant={compact ? "subtitle1" : "h6"}
              component="h3"
              sx={{
                fontWeight: 800,
                color: "#0f172a",
                lineHeight: 1.3,
                overflowWrap: "anywhere",
              }}
            >
              {providerData.name}
            </Typography>

            <Stack
              direction="row"
              alignItems="center"
              spacing={0.7}
              flexWrap="wrap"
              sx={{ mt: 0.6 }}
            >
              <Rating
                value={Math.min(5, Math.max(0, providerData.rating))}
                precision={0.1}
                readOnly
                size="small"
              />

              <Typography
                variant="caption"
                sx={{ color: "#64748b", fontWeight: 600 }}
              >
                {providerData.rating.toFixed(1)} (
                {providerData.totalReviews}{" "}
                {providerData.totalReviews === 1 ? "review" : "reviews"})
              </Typography>
            </Stack>

            {providerData.location && (
              <Stack
                direction="row"
                spacing={0.5}
                alignItems="center"
                sx={{ mt: 0.6, minWidth: 0 }}
              >
                <LocationOn
                  sx={{ fontSize: 15, color: "#94a3b8" }}
                />

                <Typography
                  variant="caption"
                  sx={{
                    color: "#64748b",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {providerData.location}
                </Typography>
              </Stack>
            )}
          </Box>
        </Stack>

        {/* PROVIDER ID */}

        <Box
          sx={{
            mt: 2,
            p: 1.2,
            bgcolor: "#f8fafc",
            border: "1px solid #eef2f7",
            borderRadius: 2,
          }}
        >
          <Typography
            variant="caption"
            sx={{ color: "#64748b", fontWeight: 700 }}
          >
            PROVIDER ID
          </Typography>

          <Typography
            variant="body2"
            sx={{
              color: "#334155",
              fontWeight: 700,
              overflowWrap: "anywhere",
            }}
          >
            {providerData.id ?? "N/A"}
          </Typography>
        </Box>

        {/* SERVICE AND EXPERIENCE */}

        {(providerData.serviceType ||
          providerData.experienceYears > 0) && (
          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
            sx={{ mt: 2 }}
          >
            {providerData.serviceType && (
              <Chip
                icon={<Work />}
                label={String(providerData.serviceType).replace(
                  /_/g,
                  " "
                )}
                size="small"
                variant="outlined"
                sx={{
                  borderRadius: 2,
                  fontWeight: 600,
                  color: "#475569",
                }}
              />
            )}

            {providerData.experienceYears > 0 && (
              <Chip
                label={`${providerData.experienceYears}+ Years Experience`}
                size="small"
                variant="outlined"
                sx={{
                  borderRadius: 2,
                  fontWeight: 600,
                  color: "#475569",
                }}
              />
            )}
          </Stack>
        )}

        {/* SPECIALTIES */}

        {renderSpecialties()}

        {/* VERIFICATION */}

        {providerData.verificationStatus &&
          providerData.verificationStatus !== "VERIFIED" &&
          !compact && (
            <Box sx={{ mt: 2 }}>
              <Chip
                icon={<VerificationIcon />}
                label={verificationConfig.label}
                size="small"
                color={verificationConfig.color}
                variant="outlined"
                sx={{ borderRadius: 2, fontWeight: 600 }}
              />
            </Box>
          )}

        {/* STRIKES */}

        {showActions && providerData.activeStrikes > 0 && (
          <Box
            sx={{
              mt: 2,
              p: 1.3,
              bgcolor: "#fff7ed",
              border: "1px solid #fed7aa",
              borderRadius: 2,
            }}
          >
            {renderStrikes()}
          </Box>
        )}

        {/* PERFORMANCE */}

        {renderKPIs()}

        {/* CONTACT */}

        {renderContactInfo()}
      </CardContent>

      {/* FOOTER ACTIONS */}

      {(showActions ||
        (!showActions && !compact && variant === "detailed")) && (
        <>
          <Divider />

          <CardActions
            sx={{
              px: { xs: 2, sm: 2.5 },
              py: 1.8,
              justifyContent: "space-between",
              gap: 1,
              flexWrap: "wrap",
            }}
          >
            {showActions ? (
              <>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Visibility />}
                  onClick={(event) => {
                    event.stopPropagation();
                    handleClick(event);
                  }}
                  sx={{
                    borderRadius: 2,
                    fontWeight: 700,
                    textTransform: "none",
                  }}
                >
                  View Details
                </Button>

                {renderActions()}
              </>
            ) : (
              <Button
                fullWidth
                variant="outlined"
                onClick={(event) => {
                  event.stopPropagation();
                  handleClick(event);
                }}
                sx={{
                  borderRadius: 2,
                  py: 1,
                  fontWeight: 700,
                  textTransform: "none",
                }}
              >
                View Profile
              </Button>
            )}
          </CardActions>
        </>
      )}
    </Card>
  );
};

// --------------------------------------------------
// PROP TYPES
// --------------------------------------------------

ProviderCard.propTypes = {
  provider: PropTypes.shape({
    providerId: PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.number,
    ]),
    id: PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.number,
    ]),
    fullName: PropTypes.string,
    full_name: PropTypes.string,
    name: PropTypes.string,
    email: PropTypes.string,
    phone: PropTypes.string,
    phoneNumber: PropTypes.string,
    profileImage: PropTypes.string,
    rating: PropTypes.number,
    totalReviews: PropTypes.number,
    reviewCount: PropTypes.number,
    activeStrikes: PropTypes.number,
    strikes: PropTypes.number,
    suspended: PropTypes.bool,
    isSuspended: PropTypes.bool,
    jobsCompleted: PropTypes.number,
    completedJobsCount: PropTypes.number,
    completedJobs: PropTypes.number,
    acceptanceRate: PropTypes.number,
    specialties: PropTypes.array,
    skills: PropTypes.array,
    location: PropTypes.string,
    area: PropTypes.string,
    verified: PropTypes.bool,
    responseTime: PropTypes.string,
    joinedDate: PropTypes.string,
    joinedAt: PropTypes.string,
    createdAt: PropTypes.string,
    status: PropTypes.string,
    experienceYears: PropTypes.number,
    basePrice: PropTypes.number,
    serviceType: PropTypes.string,
    verificationStatus: PropTypes.string,
    totalEarnings: PropTypes.number,
    completionRate: PropTypes.number,
    lastActive: PropTypes.string,
  }),

  onClick: PropTypes.func,
  onEdit: PropTypes.func,
  onDelete: PropTypes.func,
  onToggleStatus: PropTypes.func,
  onViewDetails: PropTypes.func,
  onSuspend: PropTypes.func,
  onActivate: PropTypes.func,
  onGiveStrike: PropTypes.func,

  showActions: PropTypes.bool,

  variant: PropTypes.oneOf([
    "default",
    "compact",
    "detailed",
  ]),

  loading: PropTypes.bool,
  compact: PropTypes.bool,
};

// --------------------------------------------------
// DEFAULT PROPS
// --------------------------------------------------

ProviderCard.defaultProps = {
  provider: null,
  showActions: false,
  variant: "default",
  loading: false,
  compact: false,
};

export default React.memo(ProviderCard);
