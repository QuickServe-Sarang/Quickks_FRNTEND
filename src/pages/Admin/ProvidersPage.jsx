
// src/pages/Admin/ProvidersPage.jsx
// COMPLETE UPDATED VERSION
// Provider Management - Fixed API requests, filters, actions and loading states

import React, {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
} from "react";

import {
  Box,
  Typography,
  Grid,
  Alert,
  Tabs,
  Tab,
  TextField,
  MenuItem,
  Stack,
  Button,
  Paper,
  InputAdornment,
  IconButton,
  Tooltip,
  Pagination,
  FormControl,
  InputLabel,
  Select,
  Skeleton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  LinearProgress,
  Chip,
  Card,
  CardContent,
  Avatar,
  Badge,
  Divider,
  Collapse,
  Checkbox,
  CircularProgress,
  Snackbar,
  Fade,
  Grow,
  Zoom,
  Slide,
} from "@mui/material";

import { alpha } from "@mui/material/styles";

import {
  Search as SearchIcon,
  Refresh as RefreshIcon,
  Download as DownloadIcon,
  Clear as ClearIcon,
  Add as AddIcon,
  FilterList as FilterIcon,
  ViewList as ViewListIcon,
  GridView as GridViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Block as BlockIcon,
  CheckCircle as CheckCircleIcon,
  Verified as VerifiedIcon,
  Cancel as CancelIcon,
  Star as StarIcon,
  LocationOn as LocationOnIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  Business as BusinessIcon,
  Event as EventIcon,
  Info as InfoIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  PersonAdd as PersonAddIcon,
  Restore as RestoreIcon,
  WifiOff as WifiOffIcon,
  Wifi as WifiIcon,
  PlayArrow as PlayArrowIcon,
  Pause as PauseIcon,
  SignalCellularConnectedNoInternet0Bar as SignalOffIcon,
  Visibility as VisibilityIcon,
  AttachMoney as AttachMoneyIcon,
} from "@mui/icons-material";

import { useNavigate } from "react-router-dom";
import api from "../../api/api";
import { useWebSocket } from "../../contexts/WebSocketProvider";

// ==========================================================
// CONSTANTS
// ==========================================================

const ITEMS_PER_PAGE_OPTIONS = [9, 12, 18, 24, 36];

const SORT_OPTIONS = [
  { value: "id", label: "ID" },
  { value: "fullName", label: "Name" },
  { value: "rating", label: "Rating" },
  { value: "experienceYears", label: "Experience" },
  { value: "basePrice", label: "Base Price" },
  { value: "completedJobs", label: "Jobs Completed" },
  { value: "acceptanceRate", label: "Acceptance Rate" },
  { value: "createdAt", label: "Join Date" },
  { value: "totalEarnings", label: "Total Earnings" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "ACTIVE", label: "Active" },
  { value: "PENDING", label: "Pending" },
  { value: "REJECTED", label: "Rejected" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "INACTIVE", label: "Inactive" },
];

const STATUS_COLORS = {
  ACTIVE: {
    bg: "#e8f5e9",
    text: "#2e7d32",
    border: "#4caf50",
  },
  PENDING: {
    bg: "#fff3e0",
    text: "#e65100",
    border: "#ff9800",
  },
  REJECTED: {
    bg: "#ffebee",
    text: "#c62828",
    border: "#f44336",
  },
  SUSPENDED: {
    bg: "#ffebee",
    text: "#c62828",
    border: "#f44336",
  },
  INACTIVE: {
    bg: "#f5f5f5",
    text: "#757575",
    border: "#9e9e9e",
  },
};

const SERVICE_TYPE_OPTIONS = [
  { value: "all", label: "All Services", icon: "🔧" },
  { value: "PLUMBING", label: "Plumbing", icon: "🔧" },
  { value: "ELECTRICAL", label: "Electrical", icon: "⚡" },
  { value: "CLEANING", label: "Cleaning", icon: "🧹" },
  { value: "AC_REPAIR", label: "AC Repair", icon: "❄️" },
  { value: "CARPENTRY", label: "Carpentry", icon: "🪚" },
  { value: "PAINTING", label: "Painting", icon: "🎨" },
  { value: "APPLIANCE_REPAIR", label: "Appliance Repair", icon: "🔌" },
  { value: "AC_TECHNICIAN", label: "AC Technician", icon: "❄️" },
];

const VIEW_MODES = {
  GRID: "grid",
  LIST: "list",
};

const TAB_STATUS_MAP = {
  0: "all",
  1: "ACTIVE",
  2: "PENDING",
  3: "SUSPENDED",
  4: "REJECTED",
};

const STATUS_TAB_MAP = {
  all: 0,
  ACTIVE: 1,
  PENDING: 2,
  SUSPENDED: 3,
  REJECTED: 4,
};

// ==========================================================
// HELPER FUNCTIONS
// ==========================================================

const formatCurrency = (amount) => {
  if (amount === null || amount === undefined || amount === "") {
    return "N/A";
  }

  const value = Number(amount);

  if (!Number.isFinite(value)) {
    return "N/A";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

const formatDate = (dateString) => {
  if (!dateString) return "N/A";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return date.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const formatDateTime = (dateString) => {
  if (!dateString) return "N/A";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return date.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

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

const getStatusText = (status) => {
  const texts = {
    ACTIVE: "Active",
    PENDING: "Pending",
    REJECTED: "Rejected",
    SUSPENDED: "Suspended",
    INACTIVE: "Inactive",
  };

  return texts[status] || status || "Unknown";
};

const getStatusStyle = (status) => {
  return STATUS_COLORS[status] || STATUS_COLORS.INACTIVE;
};

const getServiceTypeIcon = (serviceType) => {
  const found = SERVICE_TYPE_OPTIONS.find(
    (option) => option.value === serviceType
  );

  return found?.icon || "🔧";
};

const getProviderId = (provider) => {
  return provider?.id || provider?.providerId;
};

const getErrorMessage = (error, fallback) => {
  const message = error?.response?.data?.message;

  return typeof message === "string" && message.trim()
    ? message
    : fallback;
};

const normalizeProvider = (provider) => {
  const originalStatus = provider.status || "PENDING";

  return {
    ...provider,

    id: provider.id || provider.providerId,
    providerId: provider.providerId || provider.id,

    fullName:
      provider.fullName ||
      provider.full_name ||
      provider.name ||
      "Unknown Provider",

    phone: provider.phone || provider.mobile || "",
    serviceType: provider.serviceType || provider.serviceTypeCode || "",

    rating:
      provider.rating === null || provider.rating === undefined
        ? null
        : Number.isFinite(Number(provider.rating))
          ? Number(provider.rating)
          : null,

    totalReviews: Number(provider.totalReviews) || 0,
    completedJobs:
      Number(provider.completedJobs || provider.completedJobsCount) || 0,

    experienceYears: Number(provider.experienceYears) || 0,
    basePrice: Number(provider.basePrice) || 0,

    status:
      originalStatus === "APPROVED"
        ? "ACTIVE"
        : originalStatus,

    verified: Boolean(provider.verified),
    available: Boolean(provider.available),
    suspended: Boolean(provider.suspended),

    activeJobs: Number(provider.activeJobs) || 0,
    totalEarnings: Number(provider.totalEarnings) || 0,
    monthlyEarnings: Number(provider.monthlyEarnings) || 0,

    strikes: Number(provider.strikes) || 0,
    acceptanceRate:
      provider.acceptanceRate === null ||
      provider.acceptanceRate === undefined
        ? 100
        : Number(provider.acceptanceRate),

    joinedAt: provider.joinedAt || provider.createdAt,
  };
};

// ==========================================================
// LOADING SKELETON
// ==========================================================

const ProviderCardSkeleton = () => (
  <Paper sx={{ p: 2, height: "100%", borderRadius: 2 }}>
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} alignItems="center">
        <Skeleton variant="circular" width={56} height={56} />
        <Box sx={{ flex: 1 }}>
          <Skeleton variant="text" width="60%" height={24} />
          <Skeleton variant="text" width="40%" height={20} />
        </Box>
      </Stack>

      <Skeleton
        variant="rectangular"
        height={100}
        sx={{ borderRadius: 1 }}
      />

      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <Skeleton variant="circular" width={32} height={32} />
        <Skeleton variant="circular" width={32} height={32} />
        <Skeleton variant="circular" width={32} height={32} />
      </Stack>
    </Stack>
  </Paper>
);

// ==========================================================
// PROVIDER ACTION BUTTONS
// ==========================================================

const ProviderActions = ({
  provider,
  onEdit,
  onViewDetails,
  onToggleActive,
  onToggleStatus,
  onDelete,
  loadingActions,
}) => {
  const providerId = getProviderId(provider);
  const status = provider.status;

  const isLoading = (action) =>
    Boolean(loadingActions[`${action}-${providerId}`]);

  const canToggleActive =
    status === "ACTIVE" || status === "INACTIVE";

  return (
    <Stack
      direction="row"
      spacing={0.5}
      justifyContent="flex-end"
      sx={{
        mt: 2,
        pt: 1,
        borderTop: "1px solid",
        borderColor: "divider",
      }}
    >
      <Tooltip title="View Details">
        <IconButton
          size="small"
          onClick={(event) => {
            event.stopPropagation();
            onViewDetails?.(provider);
          }}
          sx={{ color: "#6366f1" }}
        >
          <VisibilityIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      <Tooltip title="Edit">
        <IconButton
          size="small"
          onClick={(event) => {
            event.stopPropagation();
            onEdit?.(provider);
          }}
          sx={{ color: "#3b82f6" }}
        >
          <EditIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      {canToggleActive && (
        <Tooltip title={status === "ACTIVE" ? "Deactivate" : "Activate"}>
          <IconButton
            size="small"
            onClick={(event) => {
              event.stopPropagation();
              onToggleActive?.(provider);
            }}
            sx={{
              color: status === "ACTIVE" ? "#ef4444" : "#22c55e",
            }}
            disabled={isLoading("toggle-active")}
          >
            {isLoading("toggle-active") ? (
              <CircularProgress size={16} />
            ) : status === "ACTIVE" ? (
              <PauseIcon fontSize="small" />
            ) : (
              <PlayArrowIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      )}

      {(status === "PENDING" || status === "INACTIVE") && (
        <>
          <Tooltip title="Approve">
            <IconButton
              size="small"
              onClick={(event) => {
                event.stopPropagation();
                onToggleStatus?.(provider, "approve");
              }}
              sx={{ color: "#22c55e" }}
              disabled={isLoading("approve")}
            >
              {isLoading("approve") ? (
                <CircularProgress size={16} />
              ) : (
                <VerifiedIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title="Reject">
            <IconButton
              size="small"
              onClick={(event) => {
                event.stopPropagation();
                onToggleStatus?.(provider, "reject");
              }}
              sx={{ color: "#ef4444" }}
              disabled={isLoading("reject")}
            >
              {isLoading("reject") ? (
                <CircularProgress size={16} />
              ) : (
                <CancelIcon fontSize="small" />
              )}
            </IconButton>
          </Tooltip>
        </>
      )}

      {status === "ACTIVE" && (
        <Tooltip title="Suspend">
          <IconButton
            size="small"
            onClick={(event) => {
              event.stopPropagation();
              onToggleStatus?.(provider, "suspend");
            }}
            sx={{ color: "#f59e0b" }}
            disabled={isLoading("suspend")}
          >
            {isLoading("suspend") ? (
              <CircularProgress size={16} />
            ) : (
              <BlockIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      )}

      {status === "SUSPENDED" && (
        <Tooltip title="Activate">
          <IconButton
            size="small"
            onClick={(event) => {
              event.stopPropagation();
              onToggleStatus?.(provider, "activate");
            }}
            sx={{ color: "#22c55e" }}
            disabled={isLoading("activate")}
          >
            {isLoading("activate") ? (
              <CircularProgress size={16} />
            ) : (
              <RestoreIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      )}

      {status === "REJECTED" && (
        <Tooltip title="Approve">
          <IconButton
            size="small"
            onClick={(event) => {
              event.stopPropagation();
              onToggleStatus?.(provider, "approve");
            }}
            sx={{ color: "#22c55e" }}
            disabled={isLoading("approve")}
          >
            {isLoading("approve") ? (
              <CircularProgress size={16} />
            ) : (
              <VerifiedIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      )}

      <Tooltip title="Delete">
        <IconButton
          size="small"
          onClick={(event) => {
            event.stopPropagation();
            onDelete?.(provider);
          }}
          sx={{ color: "#ef4444" }}
          disabled={isLoading("delete")}
        >
          {isLoading("delete") ? (
            <CircularProgress size={16} />
          ) : (
            <DeleteIcon fontSize="small" />
          )}
        </IconButton>
      </Tooltip>
    </Stack>
  );
};

// ==========================================================
// PROVIDER CARD
// ==========================================================

const ProviderCard = React.memo(
  ({
    provider,
    onClick,
    onEdit,
    onToggleStatus,
    onDelete,
    onViewDetails,
    onToggleActive,
    showActions = false,
    loadingActions = {},
  }) => {
    const [expanded, setExpanded] = useState(false);
    const [isHovered, setIsHovered] = useState(false);

    const providerId = getProviderId(provider);
    const fullName = provider.fullName || "Unknown Provider";
    const status = provider.status || "PENDING";
    const isActive = status === "ACTIVE";
    const statusStyle = getStatusStyle(status);

    const serviceIcon = getServiceTypeIcon(provider.serviceType);

    return (
      <Grow in timeout={300}>
        <Card
          sx={{
            cursor: "pointer",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            position: "relative",
            transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            borderRadius: 3,
            overflow: "hidden",
            "&:hover": {
              transform: "translateY(-6px)",
              boxShadow: "0 12px 40px rgba(0,0,0,0.12)",
            },
            ...(isActive && {
              border: "2px solid #4caf50",
              boxShadow: "0 4px 20px rgba(76,175,80,0.15)",
            }),
            ...(status === "PENDING" && {
              border: "2px solid #ff9800",
            }),
          }}
          onClick={() => onClick?.(provider)}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <Box
            sx={{
              position: "absolute",
              top: 12,
              right: 12,
              zIndex: 2,
            }}
          >
            <Chip
              label={getStatusText(status)}
              size="small"
              sx={{
                backgroundColor: statusStyle.bg,
                color: statusStyle.text,
                fontWeight: 600,
                fontSize: "0.7rem",
                border: `1px solid ${statusStyle.border}`,
              }}
              icon={
                isActive ? (
                  <CheckCircleIcon sx={{ fontSize: 14 }} />
                ) : undefined
              }
            />
          </Box>

          <Box
            sx={{
              height: 4,
              backgroundColor: statusStyle.border,
              width: "100%",
              position: "absolute",
              top: 0,
              left: 0,
            }}
          />

          <CardContent
            sx={{
              flexGrow: 1,
              p: 3,
              pt: 3.5,
              "&:last-child": { pb: 3 },
            }}
          >
            <Stack
              direction="row"
              spacing={2.5}
              alignItems="center"
              mb={2}
            >
              <Badge
                overlap="circular"
                anchorOrigin={{
                  vertical: "bottom",
                  horizontal: "right",
                }}
                badgeContent={
                  provider.verified ? (
                    <VerifiedIcon
                      sx={{ fontSize: 18, color: "#3b82f6" }}
                    />
                  ) : null
                }
              >
                <Avatar
                  sx={{
                    width: 64,
                    height: 64,
                    bgcolor: "#6366f1",
                    fontSize: "1.4rem",
                    fontWeight: 600,
                    transform: isHovered ? "scale(1.05)" : "scale(1)",
                    transition: "transform 0.3s ease",
                  }}
                >
                  {getInitials(fullName)}
                </Avatar>
              </Badge>

              <Box flex={1} minWidth={0}>
                <Typography
                  variant="h6"
                  fontWeight="bold"
                  noWrap
                  sx={{ fontSize: "1rem" }}
                >
                  {fullName}
                </Typography>

                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                >
                  ID: {providerId}
                </Typography>

                {provider.businessName && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    noWrap
                  >
                    <BusinessIcon
                      sx={{
                        fontSize: 12,
                        mr: 0.5,
                        verticalAlign: "middle",
                      }}
                    />
                    {provider.businessName}
                  </Typography>
                )}
              </Box>
            </Stack>

            <Box
              sx={{
                bgcolor: alpha("#6366f1", 0.04),
                p: 2,
                borderRadius: 2,
                mb: 2,
                border: "1px solid",
                borderColor: alpha("#6366f1", 0.08),
              }}
            >
              <Grid container spacing={1}>
                <Grid item xs={4}>
                  <Typography variant="caption" color="text.secondary">
                    Rating
                  </Typography>

                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={0.5}
                  >
                    <StarIcon
                      sx={{ fontSize: 16, color: "#fbbf24" }}
                    />

                    <Typography variant="body1" fontWeight="bold">
                      {provider.rating === null
                        ? "New"
                        : provider.rating.toFixed(1)}
                    </Typography>
                  </Stack>

                  <Typography variant="caption" color="text.secondary">
                    ({provider.totalReviews || 0})
                  </Typography>
                </Grid>

                <Grid item xs={4}>
                  <Typography variant="caption" color="text.secondary">
                    Jobs
                  </Typography>

                  <Typography variant="body1" fontWeight="bold">
                    {provider.completedJobs.toLocaleString()}
                  </Typography>
                </Grid>

                <Grid item xs={4}>
                  <Typography variant="caption" color="text.secondary">
                    Exp.
                  </Typography>

                  <Typography variant="body1" fontWeight="bold">
                    {provider.experienceYears}y
                  </Typography>
                </Grid>
              </Grid>

              {provider.basePrice > 0 && (
                <Box
                  sx={{
                    mt: 1.5,
                    pt: 1.5,
                    borderTop: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography
                    variant="caption"
                    color="text.secondary"
                  >
                    Base Price
                  </Typography>

                  <Typography
                    variant="body1"
                    fontWeight="bold"
                    color="success.main"
                  >
                    {formatCurrency(provider.basePrice)}
                  </Typography>
                </Box>
              )}

              {provider.area && (
                <Box sx={{ mt: 1 }}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                  >
                    <LocationOnIcon
                      sx={{
                        fontSize: 12,
                        mr: 0.5,
                        verticalAlign: "middle",
                      }}
                    />
                    {provider.area}
                    {provider.city ? `, ${provider.city}` : ""}
                  </Typography>
                </Box>
              )}

              {provider.serviceType && (
                <Box sx={{ mt: 1 }}>
                  <Chip
                    label={`${serviceIcon} ${provider.serviceType.replace(
                      /_/g,
                      " "
                    )}`}
                    size="small"
                    variant="outlined"
                    sx={{ borderRadius: 1 }}
                  />
                </Box>
              )}
            </Box>

            <Button
              size="small"
              onClick={(event) => {
                event.stopPropagation();
                setExpanded((previous) => !previous);
              }}
              sx={{ mb: 1, color: "#6366f1" }}
            >
              {expanded ? "Show Less" : "Show More"}

              {expanded ? (
                <ExpandLessIcon fontSize="small" />
              ) : (
                <ExpandMoreIcon fontSize="small" />
              )}
            </Button>

            <Collapse in={expanded}>
              <Divider sx={{ my: 1 }} />

              <Stack spacing={1}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <EmailIcon fontSize="small" color="action" />
                  <Typography variant="caption">
                    {provider.email || "N/A"}
                  </Typography>
                </Stack>

                <Stack direction="row" alignItems="center" spacing={1}>
                  <PhoneIcon fontSize="small" color="action" />
                  <Typography variant="caption">
                    {provider.phone || "N/A"}
                  </Typography>
                </Stack>

                <Stack direction="row" alignItems="center" spacing={1}>
                  <EventIcon fontSize="small" color="action" />
                  <Typography variant="caption">
                    Joined: {formatDate(provider.joinedAt)}
                  </Typography>
                </Stack>
              </Stack>
            </Collapse>

            {showActions && (
              <ProviderActions
                provider={provider}
                onEdit={onEdit}
                onViewDetails={onViewDetails}
                onToggleActive={onToggleActive}
                onToggleStatus={onToggleStatus}
                onDelete={onDelete}
                loadingActions={loadingActions}
              />
            )}
          </CardContent>
        </Card>
      </Grow>
    );
  }
);

ProviderCard.displayName = "ProviderCard";

// ==========================================================
// PROVIDER LIST ITEM
// ==========================================================

const ProviderListItem = React.memo(
  ({
    provider,
    onClick,
    onEdit,
    onToggleStatus,
    onDelete,
    onViewDetails,
    onToggleActive,
    showActions = false,
    loadingActions = {},
  }) => {
    const status = provider.status || "PENDING";
    const isActive = status === "ACTIVE";
    const statusStyle = getStatusStyle(status);

    return (
      <Slide in direction="up" timeout={300}>
        <Paper
          sx={{
            mb: 1.5,
            p: 2,
            cursor: "pointer",
            transition: "all 0.2s ease",
            borderRadius: 2,
            borderLeft: `4px solid ${statusStyle.border}`,
            "&:hover": {
              boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
              bgcolor: alpha("#6366f1", 0.02),
              transform: "translateX(4px)",
            },
          }}
          onClick={() => onClick?.(provider)}
        >
          <Grid container alignItems="center" spacing={2}>
            <Grid item>
              <Avatar
                sx={{
                  bgcolor: "#6366f1",
                  width: 40,
                  height: 40,
                  fontSize: "0.9rem",
                  fontWeight: 600,
                }}
              >
                {getInitials(provider.fullName)}
              </Avatar>
            </Grid>

            <Grid item xs={12} sm={2}>
              <Typography variant="subtitle2" fontWeight="bold">
                {provider.fullName}
              </Typography>

              <Typography variant="caption" color="text.secondary">
                ID: {getProviderId(provider)}
              </Typography>
            </Grid>

            <Grid item xs={6} sm={1.5}>
              <Chip
                label={getStatusText(status)}
                size="small"
                sx={{
                  backgroundColor: statusStyle.bg,
                  color: statusStyle.text,
                  fontWeight: 600,
                  fontSize: "0.7rem",
                  border: `1px solid ${statusStyle.border}`,
                }}
                icon={
                  isActive ? (
                    <CheckCircleIcon sx={{ fontSize: 14 }} />
                  ) : undefined
                }
              />
            </Grid>

            <Grid item xs={6} sm={1.5}>
              <Stack
                direction="row"
                alignItems="center"
                spacing={0.5}
              >
                <StarIcon sx={{ fontSize: 14, color: "#fbbf24" }} />

                <Typography variant="body2">
                  {provider.rating === null
                    ? "New"
                    : provider.rating.toFixed(1)}
                </Typography>
              </Stack>
            </Grid>

            <Grid item xs={6} sm={1.5}>
              <Typography variant="body2">
                {provider.completedJobs.toLocaleString()} jobs
              </Typography>
            </Grid>

            <Grid item xs={6} sm={1.5}>
              <Typography
                variant="body2"
                color="success.main"
                fontWeight="bold"
              >
                {formatCurrency(provider.basePrice)}
              </Typography>
            </Grid>

            <Grid item xs={6} sm={1.5}>
              <Chip
                label={
                  provider.serviceType?.replace(/_/g, " ") || "N/A"
                }
                size="small"
                variant="outlined"
                icon={<span>{getServiceTypeIcon(provider.serviceType)}</span>}
                sx={{ borderRadius: 1 }}
              />
            </Grid>

            {showActions && (
              <Grid item xs={12} sm={2}>
                <ProviderActions
                  provider={provider}
                  onEdit={onEdit}
                  onViewDetails={onViewDetails}
                  onToggleActive={onToggleActive}
                  onToggleStatus={onToggleStatus}
                  onDelete={onDelete}
                  loadingActions={loadingActions}
                />
              </Grid>
            )}
          </Grid>
        </Paper>
      </Slide>
    );
  }
);

ProviderListItem.displayName = "ProviderListItem";

// ==========================================================
// PROVIDER DETAILS DIALOG
// ==========================================================

const ProviderDetailsDialog = ({
  open,
  onClose,
  provider,
  onAction,
  onToggleActive,
  actionLoading,
}) => {
  const [expandedSection, setExpandedSection] = useState("personal");

  const sections = useMemo(
    () => [
      {
        id: "personal",
        label: "Personal Information",
        icon: <PersonAddIcon />,
      },
      {
        id: "professional",
        label: "Professional Details",
        icon: <BusinessIcon />,
      },
      {
        id: "stats",
        label: "Statistics",
        icon: <StarIcon />,
      },
      {
        id: "location",
        label: "Location",
        icon: <LocationOnIcon />,
      },
    ],
    []
  );

  if (!provider) return null;

  const providerId = getProviderId(provider);
  const status = provider.status || "PENDING";
  const isActive = status === "ACTIVE";

  const isLoading = Object.entries(actionLoading || {}).some(
    ([key, value]) =>
      value && key.endsWith(`-${providerId}`)
  );

  const handleAction = (action) => {
    onAction?.(providerId, action);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          alignItems={{ xs: "flex-start", sm: "center" }}
        >
          <Avatar
            sx={{
              bgcolor: "#6366f1",
              width: 56,
              height: 56,
              fontSize: "1.4rem",
            }}
          >
            {getInitials(provider.fullName)}
          </Avatar>

          <Box flex={1}>
            <Typography variant="h6">
              {provider.fullName}
            </Typography>

            <Typography variant="body2" color="text.secondary">
              ID: {providerId} • {provider.email || "N/A"}
            </Typography>
          </Box>

          <Chip
            label={getStatusText(status)}
            size="small"
            sx={{
              backgroundColor: getStatusStyle(status).bg,
              color: getStatusStyle(status).text,
              fontWeight: 600,
              border: `1px solid ${getStatusStyle(status).border}`,
            }}
          />
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        {sections.map((section) => (
          <Box key={section.id} sx={{ mb: 2 }}>
            <Button
              fullWidth
              onClick={() =>
                setExpandedSection(
                  expandedSection === section.id ? null : section.id
                )
              }
              sx={{
                justifyContent: "space-between",
                textTransform: "none",
                borderRadius: 2,
                "&:hover": {
                  bgcolor: alpha("#6366f1", 0.04),
                },
              }}
            >
              <Stack direction="row" spacing={1} alignItems="center">
                {section.icon}

                <Typography variant="subtitle1" fontWeight="bold">
                  {section.label}
                </Typography>
              </Stack>

              {expandedSection === section.id ? (
                <ExpandLessIcon />
              ) : (
                <ExpandMoreIcon />
              )}
            </Button>

            <Collapse in={expandedSection === section.id}>
              <Box
                sx={{
                  p: 2,
                  bgcolor: "#f8fafc",
                  borderRadius: 2,
                  mt: 1,
                }}
              >
                {section.id === "personal" && (
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Full Name
                      </Typography>

                      <Typography variant="body2">
                        {provider.fullName || "N/A"}
                      </Typography>
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Email
                      </Typography>

                      <Typography variant="body2">
                        {provider.email || "N/A"}
                      </Typography>
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Phone
                      </Typography>

                      <Typography variant="body2">
                        {provider.phone || "N/A"}
                      </Typography>
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Joined
                      </Typography>

                      <Typography variant="body2">
                        {formatDateTime(provider.joinedAt)}
                      </Typography>
                    </Grid>
                  </Grid>
                )}

                {section.id === "professional" && (
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Business Name
                      </Typography>

                      <Typography variant="body2">
                        {provider.businessName || "N/A"}
                      </Typography>
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Service Type
                      </Typography>

                      <Chip
                        label={
                          provider.serviceType?.replace(/_/g, " ") || "N/A"
                        }
                        size="small"
                      />
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Experience
                      </Typography>

                      <Typography variant="body2">
                        {provider.experienceYears} years
                      </Typography>
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Base Price
                      </Typography>

                      <Typography
                        variant="body2"
                        color="success.main"
                        fontWeight="bold"
                      >
                        {formatCurrency(provider.basePrice)}
                      </Typography>
                    </Grid>
                  </Grid>
                )}

                {section.id === "stats" && (
                  <Grid container spacing={2}>
                    <Grid item xs={6} sm={4}>
                      <Typography variant="caption" color="text.secondary">
                        Rating
                      </Typography>

                      <Stack
                        direction="row"
                        alignItems="center"
                        spacing={0.5}
                      >
                        <StarIcon
                          sx={{ fontSize: 18, color: "#fbbf24" }}
                        />

                        <Typography variant="h6">
                          {provider.rating === null
                            ? "New"
                            : provider.rating.toFixed(1)}
                        </Typography>
                      </Stack>
                    </Grid>

                    <Grid item xs={6} sm={4}>
                      <Typography variant="caption" color="text.secondary">
                        Completed Jobs
                      </Typography>

                      <Typography variant="h6">
                        {provider.completedJobs.toLocaleString()}
                      </Typography>
                    </Grid>

                    <Grid item xs={6} sm={4}>
                      <Typography variant="caption" color="text.secondary">
                        Total Earnings
                      </Typography>

                      <Typography variant="h6" color="success.main">
                        {formatCurrency(provider.totalEarnings)}
                      </Typography>
                    </Grid>
                  </Grid>
                )}

                {section.id === "location" && (
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        Area
                      </Typography>

                      <Typography variant="body2">
                        {provider.area || "N/A"}
                      </Typography>
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">
                        City
                      </Typography>

                      <Typography variant="body2">
                        {provider.city || "N/A"}
                      </Typography>
                    </Grid>
                  </Grid>
                )}
              </Box>
            </Collapse>
          </Box>
        ))}
      </DialogContent>

      <DialogActions sx={{ p: 2, flexWrap: "wrap", gap: 1 }}>
        <Button onClick={onClose} disabled={isLoading}>
          Close
        </Button>

        {(status === "ACTIVE" || status === "INACTIVE") && (
          <Button
            variant="contained"
            color={isActive ? "warning" : "success"}
            onClick={() => onToggleActive?.(provider)}
            disabled={isLoading}
            startIcon={
              isLoading ? (
                <CircularProgress size={20} />
              ) : isActive ? (
                <PauseIcon />
              ) : (
                <PlayArrowIcon />
              )
            }
          >
            {isLoading
              ? "Processing..."
              : isActive
                ? "Deactivate"
                : "Activate"}
          </Button>
        )}

        {(status === "PENDING" || status === "INACTIVE") && (
          <>
            <Button
              variant="contained"
              color="success"
              onClick={() => handleAction("approve")}
              disabled={isLoading}
              startIcon={<VerifiedIcon />}
            >
              Approve
            </Button>

            <Button
              variant="contained"
              color="error"
              onClick={() => handleAction("reject")}
              disabled={isLoading}
              startIcon={<CancelIcon />}
            >
              Reject
            </Button>
          </>
        )}

        {status === "ACTIVE" && (
          <Button
            variant="contained"
            color="warning"
            onClick={() => handleAction("suspend")}
            disabled={isLoading}
            startIcon={<BlockIcon />}
          >
            Suspend
          </Button>
        )}

        {status === "SUSPENDED" && (
          <Button
            variant="contained"
            color="success"
            onClick={() => handleAction("activate")}
            disabled={isLoading}
            startIcon={<RestoreIcon />}
          >
            Activate
          </Button>
        )}

        {status === "REJECTED" && (
          <Button
            variant="contained"
            color="success"
            onClick={() => handleAction("approve")}
            disabled={isLoading}
            startIcon={<VerifiedIcon />}
          >
            Approve
          </Button>
        )}

        <Button
          variant="contained"
          color="error"
          onClick={() => handleAction("delete")}
          disabled={isLoading}
          startIcon={<DeleteIcon />}
        >
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ==========================================================
// EXPORT DIALOG
// ==========================================================

const ExportDialog = ({
  open,
  onClose,
  onExport,
  totalRecords,
  exporting,
}) => {
  const [format, setFormat] = useState("csv");

  const [includeFields, setIncludeFields] = useState({
    personal: true,
    professional: true,
    stats: true,
    location: true,
    documents: false,
  });

  const handleFieldChange = (key, checked) => {
    setIncludeFields((previous) => ({
      ...previous,
      [key]: checked,
    }));
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Export Providers</DialogTitle>

      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          Export {totalRecords} provider(s) to the selected format.
        </DialogContentText>

        <FormControl fullWidth sx={{ mb: 2 }}>
          <InputLabel>Format</InputLabel>

          <Select
            value={format}
            label="Format"
            onChange={(event) => setFormat(event.target.value)}
          >
            <MenuItem value="csv">CSV</MenuItem>
            <MenuItem value="excel">Excel (XLSX)</MenuItem>
            <MenuItem value="pdf">PDF</MenuItem>
          </Select>
        </FormControl>

        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Include Fields:
        </Typography>

        <Stack spacing={1}>
          {Object.entries(includeFields).map(([key, value]) => (
            <Stack
              key={key}
              direction="row"
              alignItems="center"
              spacing={1}
            >
              <Checkbox
                checked={value}
                onChange={(event) =>
                  handleFieldChange(key, event.target.checked)
                }
              />

              <Typography variant="body2">
                {key.charAt(0).toUpperCase() +
                  key.slice(1).replace(/([A-Z])/g, " $1")}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={exporting}>
          Cancel
        </Button>

        <Button
          onClick={() => onExport(format, includeFields)}
          variant="contained"
          disabled={exporting}
          startIcon={
            exporting ? (
              <CircularProgress size={18} />
            ) : (
              <DownloadIcon />
            )
          }
        >
          {exporting ? "Exporting..." : "Export"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ==========================================================
// REJECT DIALOG
// ==========================================================

const RejectDialog = ({
  open,
  onClose,
  onConfirm,
  providerName,
  loading,
}) => {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open) setReason("");
  }, [open]);

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose}>
      <DialogTitle>Reject Provider</DialogTitle>

      <DialogContent>
        <DialogContentText>
          Why are you rejecting {providerName || "this provider"}?
        </DialogContentText>

        <TextField
          autoFocus
          margin="dense"
          label="Reason"
          fullWidth
          multiline
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>

        <Button
          onClick={() =>
            onConfirm(reason.trim() || "No reason provided")
          }
          color="error"
          disabled={loading}
          startIcon={
            loading ? <CircularProgress size={18} /> : <CancelIcon />
          }
        >
          Reject
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ==========================================================
// SUSPEND DIALOG
// ==========================================================

const SuspendDialog = ({
  open,
  onClose,
  onConfirm,
  providerName,
  loading,
}) => {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open) setReason("");
  }, [open]);

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose}>
      <DialogTitle>Suspend Provider</DialogTitle>

      <DialogContent>
        <DialogContentText>
          Why are you suspending {providerName || "this provider"}?
        </DialogContentText>

        <TextField
          autoFocus
          margin="dense"
          label="Reason"
          fullWidth
          multiline
          rows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Optional"
        />
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>

        <Button
          onClick={() => onConfirm(reason.trim() || "Admin action")}
          color="warning"
          disabled={loading}
          startIcon={
            loading ? <CircularProgress size={18} /> : <BlockIcon />
          }
        >
          Suspend
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ==========================================================
// MAIN PROVIDERS PAGE
// ==========================================================

const ProvidersPage = () => {
  const navigate = useNavigate();

  const wsContext = useWebSocket();

  const wsConnected = Boolean(wsContext?.isConnected);
  const wsReconnect = wsContext?.reconnect;

  // ========================================================
  // REFS
  // ========================================================

  const mountedRef = useRef(false);
  const abortControllerRef = useRef(null);
  const requestIdRef = useRef(0);
  const searchTimeoutRef = useRef(null);

  // ========================================================
  // STATE
  // ========================================================

  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);

  const [loadingActions, setLoadingActions] = useState({});

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const [viewMode, setViewMode] = useState(VIEW_MODES.GRID);

  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);

  const [rejectDialog, setRejectDialog] = useState({
    open: false,
    provider: null,
  });

  const [suspendDialog, setSuspendDialog] = useState({
    open: false,
    provider: null,
  });

  const [actionDialog, setActionDialog] = useState({
    open: false,
    type: null,
    provider: null,
  });

  const [selectedProviders, setSelectedProviders] = useState([]);

  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");

  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDirection, setSortDirection] = useState("DESC");

  const [statusFilter, setStatusFilter] = useState("all");
  const [serviceTypeFilter, setServiceTypeFilter] = useState("all");

  const [minRating, setMinRating] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  const [page, setPage] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(9);

  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    suspended: 0,
    pending: 0,
    rejected: 0,
    inactive: 0,
    verified: 0,
    totalStrikes: 0,
    avgRating: 0,
    totalEarnings: 0,
    totalJobs: 0,
  });

  // ========================================================
  // SNACKBAR HELPER
  // ========================================================

  const showSnackbar = useCallback((message, severity = "success") => {
    if (!mountedRef.current) return;

    setSnackbar({
      open: true,
      message,
      severity,
    });
  }, []);

  // ========================================================
  // MOUNT / UNMOUNT
  // ========================================================

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      requestIdRef.current += 1;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // ========================================================
  // DEBOUNCED SEARCH
  // ========================================================

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      if (mountedRef.current) {
        setSearchDebounced(search.trim());
        setPage(0);
      }
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [search]);

  // ========================================================
  // LOAD PROVIDERS
  // ========================================================

  const loadProviders = useCallback(
    async (showSuccessMessage = false) => {
      if (!mountedRef.current) return;

      const currentRequestId = ++requestIdRef.current;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLoading(true);

      const params = {
        page,
        size: Number(itemsPerPage),
        sortBy,
        sortDir: sortDirection.toLowerCase(),
      };

      if (searchDebounced) {
        params.search = searchDebounced;
      }

      if (statusFilter !== "all") {
        params.status = statusFilter;
      } else {
        const tabStatus = TAB_STATUS_MAP[tab];

        if (tabStatus && tabStatus !== "all") {
          params.status = tabStatus;
        }
      }

      if (serviceTypeFilter !== "all") {
        params.serviceType = serviceTypeFilter;
      }

      if (minRating > 0) {
        params.minRating = minRating;
      }

      try {
        const response = await api.get("/api/v1/providers", {
          params,
          signal: controller.signal,
        });

        if (
          !mountedRef.current ||
          currentRequestId !== requestIdRef.current
        ) {
          return;
        }

        let providersData = [];
        let totalElementsValue = 0;
        let totalPagesValue = 0;

        const responseData = response.data;
        const data = responseData?.data;

        if (Array.isArray(data?.content)) {
          providersData = data.content;
          totalElementsValue = Number(data.totalElements) || 0;
          totalPagesValue = Number(data.totalPages) || 0;
        } else if (Array.isArray(responseData?.content)) {
          providersData = responseData.content;
          totalElementsValue = Number(responseData.totalElements) || 0;
          totalPagesValue = Number(responseData.totalPages) || 0;
        } else if (Array.isArray(responseData)) {
          providersData = responseData;
          totalElementsValue = responseData.length;
          totalPagesValue = Math.ceil(
            responseData.length / Number(itemsPerPage)
          );
        } else if (Array.isArray(data)) {
          providersData = data;
          totalElementsValue = data.length;
          totalPagesValue = Math.ceil(
            data.length / Number(itemsPerPage)
          );
        }

        const mappedProviders = providersData.map(normalizeProvider);

        setProviders(mappedProviders);
        setTotalElements(totalElementsValue);
        setTotalPages(totalPagesValue);

        if (showSuccessMessage) {
          showSnackbar("Providers list updated", "success");
        }
      } catch (error) {
        const isCancelled =
          error?.name === "AbortError" ||
          error?.code === "ERR_CANCELED" ||
          error?.name === "CanceledError";

        if (
          !isCancelled &&
          mountedRef.current &&
          currentRequestId === requestIdRef.current
        ) {
          console.error("Load providers error:", error);

          showSnackbar(
            getErrorMessage(error, "Failed to load providers"),
            "error"
          );
        }
      } finally {
        if (
          mountedRef.current &&
          currentRequestId === requestIdRef.current
        ) {
          setLoading(false);
          setInitialLoad(false);
        }
      }
    },
    [
      page,
      itemsPerPage,
      sortBy,
      sortDirection,
      searchDebounced,
      statusFilter,
      tab,
      serviceTypeFilter,
      minRating,
      showSnackbar,
    ]
  );

  // ========================================================
  // LOAD STATISTICS
  // ========================================================

  const loadStats = useCallback(async () => {
    if (!mountedRef.current) return;

    try {
      const response = await api.get(
        "/api/v1/providers/statistics"
      );

      if (!mountedRef.current) return;

      const data = response.data?.data || response.data || {};

      setStats({
        total: Number(data.total || data.totalProviders) || 0,

        active: Number(data.active || data.ACTIVE) || 0,

        pending: Number(data.pending || data.PENDING) || 0,

        suspended: Number(data.suspended || data.SUSPENDED) || 0,

        rejected: Number(data.rejected || data.REJECTED) || 0,

        inactive: Number(data.inactive || data.INACTIVE) || 0,

        verified: Number(data.verified) || 0,

        totalStrikes: Number(data.totalStrikes) || 0,

        avgRating:
          Number(data.avgRating || data.averageRating) || 0,

        totalEarnings: Number(data.totalEarnings) || 0,

        totalJobs:
          Number(data.totalJobs || data.totalCompletedJobs) || 0,
      });
    } catch (error) {
      if (mountedRef.current) {
        console.warn("Could not load provider statistics:", error);
      }
    }
  }, []);

  // ========================================================
  // INITIAL LOAD + FILTER CHANGES
  // ========================================================

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // ========================================================
  // REFRESH AFTER ACTION
  // ========================================================

  const refreshData = useCallback(async () => {
    await Promise.all([
      loadProviders(),
      loadStats(),
    ]);
  }, [loadProviders, loadStats]);

  // ========================================================
  // ACTION LOADING HELPERS
  // ========================================================

  const startAction = useCallback((actionKey) => {
    setLoadingActions((previous) => ({
      ...previous,
      [actionKey]: true,
    }));
  }, []);

  const stopAction = useCallback((actionKey) => {
    setLoadingActions((previous) => ({
      ...previous,
      [actionKey]: false,
    }));
  }, []);

  const isActionLoading = useCallback(
    (providerId, action) => {
      if (!providerId) return false;

      return Boolean(
        loadingActions[`${action}-${providerId}`]
      );
    },
    [loadingActions]
  );

  // ========================================================
  // TOGGLE ACTIVE / INACTIVE
  // ========================================================

  const handleToggleActive = useCallback(
    async (provider) => {
      if (!provider) return;

      const providerId = getProviderId(provider);
      const status = provider.status;

      if (!providerId) {
        showSnackbar("Provider ID is missing", "error");
        return;
      }

      if (status !== "ACTIVE" && status !== "INACTIVE") {
        showSnackbar(
          "This provider cannot be activated or deactivated using this action",
          "warning"
        );
        return;
      }

      const actionKey = `toggle-active-${providerId}`;

      startAction(actionKey);

      try {
        if (status === "ACTIVE") {
          await api.patch(
            `/api/v1/providers/${providerId}/deactivate`
          );

          showSnackbar(
            `${provider.fullName} has been deactivated`,
            "info"
          );
        } else {
          await api.patch(
            `/api/v1/providers/${providerId}/activate`
          );

          showSnackbar(
            `${provider.fullName} is now active`,
            "success"
          );
        }

        await refreshData();

        if (mountedRef.current) {
          setDetailsDialogOpen(false);
          setSelectedProvider(null);
        }
      } catch (error) {
        showSnackbar(
          getErrorMessage(
            error,
            "Failed to update provider status"
          ),
          "error"
        );
      } finally {
        stopAction(actionKey);
      }
    },
    [refreshData, showSnackbar, startAction, stopAction]
  );

  // ========================================================
  // BULK ACTIVATE
  // ========================================================

  const handleBulkActivate = useCallback(async () => {
    if (selectedProviders.length === 0) {
      showSnackbar(
        "Please select providers to activate",
        "warning"
      );
      return;
    }

    if (
      !window.confirm(
        `Activate ${selectedProviders.length} selected provider(s)?`
      )
    ) {
      return;
    }

    setBulkLoading(true);

    try {
      await api.post(
        "/api/v1/providers/bulk/activate",
        selectedProviders
      );

      showSnackbar(
        `${selectedProviders.length} provider(s) activated successfully`,
        "success"
      );

      setSelectedProviders([]);

      await refreshData();
    } catch (error) {
      showSnackbar(
        getErrorMessage(error, "Failed to activate providers"),
        "error"
      );
    } finally {
      if (mountedRef.current) {
        setBulkLoading(false);
      }
    }
  }, [selectedProviders, refreshData, showSnackbar]);

  // ========================================================
  // BULK DEACTIVATE
  // ========================================================

  const handleBulkDeactivate = useCallback(async () => {
    if (selectedProviders.length === 0) {
      showSnackbar(
        "Please select providers to deactivate",
        "warning"
      );
      return;
    }

    if (
      !window.confirm(
        `Deactivate ${selectedProviders.length} selected provider(s)?`
      )
    ) {
      return;
    }

    setBulkLoading(true);

    try {
      await api.post(
        "/api/v1/providers/bulk/deactivate",
        selectedProviders
      );

      showSnackbar(
        `${selectedProviders.length} provider(s) deactivated successfully`,
        "info"
      );

      setSelectedProviders([]);

      await refreshData();
    } catch (error) {
      showSnackbar(
        getErrorMessage(error, "Failed to deactivate providers"),
        "error"
      );
    } finally {
      if (mountedRef.current) {
        setBulkLoading(false);
      }
    }
  }, [selectedProviders, refreshData, showSnackbar]);

  // ========================================================
  // APPROVE PROVIDER
  // ========================================================

  const handleApproveProvider = useCallback(
    async (provider) => {
      if (!provider) return;

      const providerId = getProviderId(provider);

      if (!providerId) {
        showSnackbar("Provider ID is missing", "error");
        return;
      }

      const actionKey = `approve-${providerId}`;

      startAction(actionKey);

      try {
        await api.patch(
          `/api/v1/providers/${providerId}/approve`
        );

        showSnackbar(
          `${provider.fullName} has been approved`,
          "success"
        );

        await refreshData();

        if (mountedRef.current) {
          setDetailsDialogOpen(false);
          setSelectedProvider(null);

          setRejectDialog({
            open: false,
            provider: null,
          });

          setSuspendDialog({
            open: false,
            provider: null,
          });

          setActionDialog({
            open: false,
            type: null,
            provider: null,
          });
        }
      } catch (error) {
        showSnackbar(
          getErrorMessage(error, "Failed to approve provider"),
          "error"
        );
      } finally {
        stopAction(actionKey);
      }
    },
    [refreshData, showSnackbar, startAction, stopAction]
  );

  // ========================================================
  // REJECT PROVIDER
  // ========================================================

  const handleRejectProvider = useCallback(
    async (provider, reason) => {
      if (!provider) return;

      const providerId = getProviderId(provider);

      if (!providerId) {
        showSnackbar("Provider ID is missing", "error");
        return;
      }

      const actionKey = `reject-${providerId}`;

      startAction(actionKey);

      try {
        await api.patch(
          `/api/v1/providers/${providerId}/reject`,
          { reason }
        );

        showSnackbar(
          `${provider.fullName} has been rejected`,
          "success"
        );

        await refreshData();

        if (mountedRef.current) {
          setRejectDialog({
            open: false,
            provider: null,
          });

          setDetailsDialogOpen(false);
          setSelectedProvider(null);

          setActionDialog({
            open: false,
            type: null,
            provider: null,
          });
        }
      } catch (error) {
        showSnackbar(
          getErrorMessage(error, "Failed to reject provider"),
          "error"
        );
      } finally {
        stopAction(actionKey);
      }
    },
    [refreshData, showSnackbar, startAction, stopAction]
  );

  // ========================================================
  // SUSPEND PROVIDER
  // ========================================================

  const handleSuspendProvider = useCallback(
    async (provider, reason) => {
      if (!provider) return;

      const providerId = getProviderId(provider);

      if (!providerId) {
        showSnackbar("Provider ID is missing", "error");
        return;
      }

      const actionKey = `suspend-${providerId}`;

      startAction(actionKey);

      try {
        await api.patch(
          `/api/v1/providers/${providerId}/suspend`,
          { reason }
        );

        showSnackbar(
          `${provider.fullName} has been suspended`,
          "success"
        );

        await refreshData();

        if (mountedRef.current) {
          setSuspendDialog({
            open: false,
            provider: null,
          });

          setDetailsDialogOpen(false);
          setSelectedProvider(null);

          setActionDialog({
            open: false,
            type: null,
            provider: null,
          });
        }
      } catch (error) {
        showSnackbar(
          getErrorMessage(error, "Failed to suspend provider"),
          "error"
        );
      } finally {
        stopAction(actionKey);
      }
    },
    [refreshData, showSnackbar, startAction, stopAction]
  );

  // ========================================================
  // ACTIVATE SUSPENDED PROVIDER
  // ========================================================

  const handleActivateProvider = useCallback(
    async (provider) => {
      if (!provider) return;

      const providerId = getProviderId(provider);

      if (!providerId) {
        showSnackbar("Provider ID is missing", "error");
        return;
      }

      if (provider.status !== "SUSPENDED") {
        showSnackbar(
          "Only suspended providers can use this action",
          "warning"
        );
        return;
      }

      const actionKey = `activate-${providerId}`;

      startAction(actionKey);

      try {
        await api.patch(
          `/api/v1/providers/${providerId}/activate`
        );

        showSnackbar(
          `${provider.fullName} has been activated`,
          "success"
        );

        await refreshData();

        if (mountedRef.current) {
          setDetailsDialogOpen(false);
          setSelectedProvider(null);

          setSuspendDialog({
            open: false,
            provider: null,
          });

          setActionDialog({
            open: false,
            type: null,
            provider: null,
          });
        }
      } catch (error) {
        showSnackbar(
          getErrorMessage(error, "Failed to activate provider"),
          "error"
        );
      } finally {
        stopAction(actionKey);
      }
    },
    [refreshData, showSnackbar, startAction, stopAction]
  );

  // ========================================================
  // DELETE PROVIDER
  // ========================================================

  const handleDeleteProvider = useCallback(
    async (provider) => {
      if (!provider) return;

      const providerId = getProviderId(provider);

      if (!providerId) {
        showSnackbar("Provider ID is missing", "error");
        return;
      }

      if (!provider.userId) {
        showSnackbar(
          "User ID is missing. Provider cannot be deleted.",
          "error"
        );
        return;
      }

      const actionKey = `delete-${providerId}`;

      startAction(actionKey);

      try {
        await api.delete(
          `/api/v1/users/${provider.userId}`
        );

        showSnackbar(
          `${provider.fullName} has been deleted`,
          "success"
        );

        setActionDialog({
          open: false,
          type: null,
          provider: null,
        });

        await refreshData();

        if (mountedRef.current) {
          setDetailsDialogOpen(false);
          setSelectedProvider(null);
        }
      } catch (error) {
        showSnackbar(
          getErrorMessage(error, "Failed to delete provider"),
          "error"
        );
      } finally {
        stopAction(actionKey);
      }
    },
    [refreshData, showSnackbar, startAction, stopAction]
  );

  // ========================================================
  // PROVIDER ACTION ROUTER
  // ========================================================

  const handleProviderAction = useCallback(
    (provider, action) => {
      if (!provider) return;

      switch (action) {
        case "approve":
          if (
            provider.status === "REJECTED" &&
            !window.confirm(
              `Are you sure you want to approve ${provider.fullName}? This will override the previous rejection.`
            )
          ) {
            return;
          }

          handleApproveProvider(provider);
          break;

        case "reject":
          setRejectDialog({
            open: true,
            provider,
          });
          break;

        case "suspend":
          setSuspendDialog({
            open: true,
            provider,
          });
          break;

        case "activate":
          if (
            window.confirm(
              `Are you sure you want to activate ${provider.fullName}?`
            )
          ) {
            handleActivateProvider(provider);
          }
          break;

        case "delete":
          setActionDialog({
            open: true,
            type: "delete",
            provider,
          });
          break;

        default:
          break;
      }
    },
    [
      handleApproveProvider,
      handleActivateProvider,
    ]
  );

  // ========================================================
  // EXPORT PROVIDERS
  // ========================================================

  const handleExport = useCallback(
    async (format, includeFields) => {
      setExporting(true);

      try {
        const response = await api.get(
          "/api/v1/admin/users/export",
          {
            params: {
              format,
              role: "PROVIDER",
              ...includeFields,
            },
            responseType: "blob",
          }
        );

        const blob = new Blob([response.data]);

        const url = window.URL.createObjectURL(blob);

        const link = document.createElement("a");

        const extension =
          format === "excel" ? "xlsx" : format;

        link.href = url;

        link.setAttribute(
          "download",
          `providers_${new Date()
            .toISOString()
            .split("T")[0]}.${extension}`
        );

        document.body.appendChild(link);

        link.click();
        link.remove();

        window.URL.revokeObjectURL(url);

        showSnackbar(
          `Providers exported as ${format.toUpperCase()}`,
          "success"
        );

        setExportDialogOpen(false);
      } catch (error) {
        showSnackbar(
          getErrorMessage(error, "Failed to export providers"),
          "error"
        );
      } finally {
        if (mountedRef.current) {
          setExporting(false);
        }
      }
    },
    [showSnackbar]
  );

  // ========================================================
  // TAB CHANGE
  // ========================================================

  const handleTabChange = useCallback((event, newValue) => {
    setTab(newValue);

    setStatusFilter(
      TAB_STATUS_MAP[newValue] || "all"
    );

    setPage(0);
  }, []);

  // ========================================================
  // STATUS FILTER CHANGE
  // ========================================================

  const handleStatusFilterChange = useCallback((event) => {
    const value = event.target.value;

    setStatusFilter(value);

    setTab(
      STATUS_TAB_MAP[value] !== undefined
        ? STATUS_TAB_MAP[value]
        : 0
    );

    setPage(0);
  }, []);

  // ========================================================
  // CLEAR FILTERS
  // ========================================================

  const handleClearFilters = useCallback(() => {
    setSearch("");
    setSearchDebounced("");

    setStatusFilter("all");
    setServiceTypeFilter("all");

    setTab(0);

    setSortBy("createdAt");
    setSortDirection("DESC");

    setMinRating(0);

    setPage(0);
    setShowFilters(false);
  }, []);

  // ========================================================
  // REFRESH
  // ========================================================

  const handleRefresh = useCallback(() => {
    loadProviders(true);
    loadStats();
  }, [loadProviders, loadStats]);

  // ========================================================
  // PAGINATION
  // ========================================================

  const handlePageChange = useCallback((event, newPage) => {
    setPage(newPage - 1);
  }, []);

  // ========================================================
  // VIEW DETAILS
  // ========================================================

  const handleViewDetails = useCallback((provider) => {
    setSelectedProvider(provider);
    setDetailsDialogOpen(true);
  }, []);

  // ========================================================
  // EDIT PROVIDER
  // ========================================================

  const handleEditProvider = useCallback(
    (provider) => {
      const providerId = getProviderId(provider);

      if (!providerId) {
        showSnackbar("Provider ID is missing", "error");
        return;
      }

      navigate(`/admin/providers/edit/${providerId}`);
    },
    [navigate, showSnackbar]
  );

  // ========================================================
  // WEBSOCKET RECONNECT
  // ========================================================

  const handleWsReconnect = useCallback(() => {
    if (typeof wsReconnect === "function") {
      wsReconnect();

      showSnackbar(
        "Attempting to reconnect WebSocket...",
        "info"
      );
    }
  }, [wsReconnect, showSnackbar]);

  // ========================================================
  // DERIVED DATA
  // ========================================================

  const isWsAvailable = Boolean(wsContext);
  const showWsMessage = !wsConnected && isWsAvailable;

  const selectedCount = selectedProviders.length;

  const statCards = useMemo(
    () => [
      {
        label: "Total",
        value: stats.total,
        color: "#6366f1",
        icon: <BusinessIcon />,
      },
      {
        label: "Active",
        value: stats.active,
        color: "#22c55e",
        icon: <CheckCircleIcon />,
      },
      {
        label: "Pending",
        value: stats.pending,
        color: "#f59e0b",
        icon: <InfoIcon />,
      },
      {
        label: "Suspended",
        value: stats.suspended,
        color: "#ef4444",
        icon: <BlockIcon />,
      },
      {
        label: "Avg Rating",
        value: stats.avgRating.toFixed(1),
        color: "#fbbf24",
        icon: <StarIcon />,
      },
      {
        label: "Total Earnings",
        value: formatCurrency(stats.totalEarnings),
        color: "#10b981",
        icon: <AttachMoneyIcon />,
      },
    ],
    [stats]
  );

  // ========================================================
  // INITIAL LOADING UI
  // ========================================================

  if (initialLoad && loading) {
    return (
      <Box sx={{ p: { xs: 2, md: 4 } }}>
        <Paper sx={{ p: 3, mb: 3 }}>
          <Skeleton variant="text" width="40%" height={40} />

          <Skeleton
            variant="text"
            width="60%"
            height={24}
            sx={{ mt: 1 }}
          />
        </Paper>

        <Paper sx={{ p: 3, mb: 3 }}>
          <Grid container spacing={2}>
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <Grid item xs={12} sm={6} md={4} lg={2} key={item}>
                <Skeleton
                  variant="rectangular"
                  height={80}
                  sx={{ borderRadius: 1 }}
                />
              </Grid>
            ))}
          </Grid>
        </Paper>

        <Grid container spacing={3}>
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <Grid item xs={12} md={6} lg={4} key={item}>
              <ProviderCardSkeleton />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  // ========================================================
  // MAIN RENDER
  // ========================================================

  return (
    <Box
      sx={{
        p: { xs: 2, md: 4 },
        maxWidth: "1600px",
        mx: "auto",
      }}
    >
      {/* WEBSOCKET STATUS */}

      {showWsMessage ? (
        <Fade in>
          <Alert
            severity="info"
            sx={{ mb: 3, borderRadius: 2 }}
            icon={<SignalOffIcon />}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={handleWsReconnect}
              >
                Reconnect
              </Button>
            }
          >
            <Stack direction="row" alignItems="center" spacing={1}>
              <WifiOffIcon fontSize="small" />

              <Typography variant="body2">
                Real-time connection is unavailable. Data is still
                loading normally via REST API.
              </Typography>
            </Stack>
          </Alert>
        </Fade>
      ) : wsConnected ? (
        <Fade in>
          <Alert
            severity="success"
            sx={{ mb: 3, borderRadius: 2 }}
            icon={<WifiIcon />}
          >
            <Stack direction="row" alignItems="center" spacing={1}>
              <WifiIcon fontSize="small" />

              <Typography variant="body2">
                WebSocket connected.
              </Typography>
            </Stack>
          </Alert>
        </Fade>
      ) : null}

      {/* SNACKBAR */}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() =>
          setSnackbar((previous) => ({
            ...previous,
            open: false,
          }))
        }
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
      >
        <Alert
          severity={snackbar.severity}
          onClose={() =>
            setSnackbar((previous) => ({
              ...previous,
              open: false,
            }))
          }
          sx={{
            borderRadius: 2,
            boxShadow: 3,
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* HEADER */}

      <Paper sx={{ p: 3, mb: 3, borderRadius: 3 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", sm: "center" }}
          spacing={2}
          mb={3}
        >
          <Box>
            <Typography
              variant="h4"
              fontWeight="bold"
              gutterBottom
              sx={{
                fontSize: {
                  xs: "1.5rem",
                  sm: "2rem",
                },
              }}
            >
              Provider Management
            </Typography>

            <Typography variant="body2" color="text.secondary">
              Monitor and manage all service providers on the platform
            </Typography>
          </Box>

          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            sx={{ gap: 1 }}
          >
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate("/admin/providers/add")}
              sx={{
                borderRadius: 2,
                textTransform: "none",
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              Add Provider
            </Button>

            <Tooltip title="Export Providers">
              <IconButton
                onClick={() => setExportDialogOpen(true)}
                color="primary"
                sx={{ borderRadius: 2 }}
              >
                <DownloadIcon />
              </IconButton>
            </Tooltip>

            <Tooltip title="Refresh">
              <span>
                <IconButton
                  onClick={handleRefresh}
                  color="primary"
                  disabled={loading}
                  sx={{ borderRadius: 2 }}
                >
                  {loading ? (
                    <CircularProgress size={22} />
                  ) : (
                    <RefreshIcon />
                  )}
                </IconButton>
              </span>
            </Tooltip>

            <Tooltip title="Change View">
              <IconButton
                onClick={() =>
                  setViewMode((previous) =>
                    previous === VIEW_MODES.GRID
                      ? VIEW_MODES.LIST
                      : VIEW_MODES.GRID
                  )
                }
                sx={{ borderRadius: 2 }}
              >
                {viewMode === VIEW_MODES.GRID ? (
                  <ViewListIcon />
                ) : (
                  <GridViewIcon />
                )}
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        {/* BULK ACTIONS */}

        {selectedCount > 0 && (
          <Slide direction="down" in>
            <Stack
              direction="row"
              spacing={2}
              sx={{
                mb: 2,
                p: 1.5,
                bgcolor: alpha("#6366f1", 0.06),
                borderRadius: 2,
                border: "1px solid",
                borderColor: alpha("#6366f1", 0.12),
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <Typography
                variant="body2"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  fontWeight: 600,
                }}
              >
                {selectedCount} selected
              </Typography>

              <Button
                size="small"
                variant="outlined"
                color="success"
                startIcon={<PlayArrowIcon />}
                onClick={handleBulkActivate}
                disabled={bulkLoading}
                sx={{
                  borderRadius: 2,
                  textTransform: "none",
                }}
              >
                Activate
              </Button>

              <Button
                size="small"
                variant="outlined"
                color="warning"
                startIcon={<PauseIcon />}
                onClick={handleBulkDeactivate}
                disabled={bulkLoading}
                sx={{
                  borderRadius: 2,
                  textTransform: "none",
                }}
              >
                Deactivate
              </Button>

              {bulkLoading && (
                <CircularProgress size={20} />
              )}
            </Stack>
          </Slide>
        )}

        {/* STATISTICS */}

        <Grid container spacing={2}>
          {statCards.map((stat, index) => (
            <Grid item xs={6} sm={4} md={2} key={stat.label}>
              <Zoom
                in
                style={{
                  transitionDelay: `${index * 50}ms`,
                }}
              >
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    textAlign: "center",
                    borderRadius: 2,
                    borderTop: `3px solid ${stat.color}`,
                    transition: "all 0.3s ease",
                    "&:hover": {
                      boxShadow: `0 4px 20px ${alpha(
                        stat.color,
                        0.15
                      )}`,
                      transform: "translateY(-2px)",
                    },
                  }}
                >
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 0.5,
                    }}
                  >
                    {stat.icon}
                    {stat.label}
                  </Typography>

                  <Typography
                    variant="h5"
                    fontWeight="bold"
                    sx={{ color: stat.color }}
                  >
                    {stat.value}
                  </Typography>
                </Paper>
              </Zoom>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* FILTERS */}

      <Paper sx={{ p: 3, mb: 3, borderRadius: 3 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          mb={2}
        >
          <Typography variant="h6" fontWeight="bold">
            Filters & Search
          </Typography>

          <IconButton
            onClick={() =>
              setShowFilters((previous) => !previous)
            }
            sx={{ borderRadius: 2 }}
          >
            <FilterIcon color={showFilters ? "primary" : "inherit"} />
          </IconButton>
        </Stack>

        <Grid container spacing={2}>
          <Grid item xs={12} md={4}>
            <TextField
              placeholder="Search by name, email, phone..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              fullWidth
              size="small"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                  endAdornment: search ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        onClick={() => setSearch("")}
                      >
                        <ClearIcon />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />
          </Grid>

          <Grid item xs={12} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Sort By</InputLabel>

              <Select
                value={sortBy}
                label="Sort By"
                onChange={(event) => {
                  setSortBy(event.target.value);
                  setPage(0);
                }}
              >
                {SORT_OPTIONS.map((option) => (
                  <MenuItem
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={6} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Direction</InputLabel>

              <Select
                value={sortDirection}
                label="Direction"
                onChange={(event) => {
                  setSortDirection(event.target.value);
                  setPage(0);
                }}
              >
                <MenuItem value="ASC">Ascending</MenuItem>
                <MenuItem value="DESC">Descending</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>

              <Select
                value={statusFilter}
                label="Status"
                onChange={handleStatusFilterChange}
              >
                {STATUS_OPTIONS.map((option) => (
                  <MenuItem
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Grid>

        {showFilters && (
          <Fade in>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} md={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Service Type</InputLabel>

                  <Select
                    value={serviceTypeFilter}
                    label="Service Type"
                    onChange={(event) => {
                      setServiceTypeFilter(event.target.value);
                      setPage(0);
                    }}
                  >
                    {SERVICE_TYPE_OPTIONS.map((option) => (
                      <MenuItem
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} md={4}>
                <TextField
                  type="number"
                  label="Min Rating"
                  value={minRating}
                  onChange={(event) => {
                    const value = Number(event.target.value);

                    setMinRating(
                      Math.min(5, Math.max(0, value))
                    );

                    setPage(0);
                  }}
                  fullWidth
                  size="small"
                  slotProps={{
                    htmlInput: {
                      min: 0,
                      max: 5,
                      step: 0.5,
                    },
                  }}
                />
              </Grid>

              <Grid item xs={12}>
                <Button
                  variant="outlined"
                  onClick={handleClearFilters}
                  startIcon={<ClearIcon />}
                  sx={{
                    borderRadius: 2,
                    textTransform: "none",
                  }}
                >
                  Clear All Filters
                </Button>
              </Grid>
            </Grid>
          </Fade>
        )}
      </Paper>

      {/* TABS */}

      <Paper
        sx={{
          mb: 3,
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <Tabs
          value={tab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            "& .MuiTab-root": {
              textTransform: "none",
              fontWeight: 600,
              minHeight: 48,
              "&.Mui-selected": {
                color: "#6366f1",
              },
            },
            "& .MuiTabs-indicator": {
              backgroundColor: "#6366f1",
              height: 3,
            },
          }}
        >
          <Tab label={`All (${stats.total})`} />
          <Tab label={`Active (${stats.active})`} />
          <Tab label={`Pending (${stats.pending})`} />
          <Tab label={`Suspended (${stats.suspended})`} />
          <Tab label={`Rejected (${stats.rejected})`} />
        </Tabs>
      </Paper>

      {/* RESULTS INFORMATION */}

      <Box
        sx={{
          mb: 2,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Typography variant="body2" color="text.secondary">
          Showing {providers.length} of{" "}
          {totalElements.toLocaleString()} providers
        </Typography>

        <FormControl size="small" sx={{ minWidth: 120 }}>
          <Select
            value={itemsPerPage}
            onChange={(event) => {
              setItemsPerPage(Number(event.target.value));
              setPage(0);
            }}
          >
            {ITEMS_PER_PAGE_OPTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {option} per page
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* PROVIDER LIST */}

      {loading && providers.length === 0 ? (
        <Grid container spacing={3}>
          {[...Array(6)].map((_, index) => (
            <Grid item xs={12} md={6} lg={4} key={index}>
              <ProviderCardSkeleton />
            </Grid>
          ))}
        </Grid>
      ) : providers.length === 0 ? (
        <Paper
          sx={{
            p: 6,
            textAlign: "center",
            borderRadius: 3,
          }}
        >
          <Typography variant="h6" color="text.secondary">
            No providers found
          </Typography>

          <Button
            variant="outlined"
            onClick={handleClearFilters}
            sx={{
              mt: 2,
              borderRadius: 2,
              textTransform: "none",
            }}
          >
            Clear Filters
          </Button>
        </Paper>
      ) : viewMode === VIEW_MODES.GRID ? (
        <Grid container spacing={3}>
          {providers.map((provider) => {
            const providerId = getProviderId(provider);

            return (
              <Grid
                item
                xs={12}
                sm={6}
                md={6}
                lg={4}
                xl={3}
                key={providerId}
              >
                <ProviderCard
                  provider={provider}
                  onClick={handleViewDetails}
                  onEdit={handleEditProvider}
                  onToggleStatus={handleProviderAction}
                  onDelete={(item) =>
                    handleProviderAction(item, "delete")
                  }
                  onViewDetails={handleViewDetails}
                  onToggleActive={handleToggleActive}
                  showActions
                  loadingActions={loadingActions}
                />

                {isActionLoading(providerId, "approve") && (
                  <LinearProgress
                    sx={{ mt: 1, borderRadius: 1 }}
                  />
                )}
              </Grid>
            );
          })}
        </Grid>
      ) : (
        <Box>
          {providers.map((provider) => {
            const providerId = getProviderId(provider);

            return (
              <Box key={providerId}>
                <ProviderListItem
                  provider={provider}
                  onClick={handleViewDetails}
                  onEdit={handleEditProvider}
                  onToggleStatus={handleProviderAction}
                  onDelete={(item) =>
                    handleProviderAction(item, "delete")
                  }
                  onViewDetails={handleViewDetails}
                  onToggleActive={handleToggleActive}
                  showActions
                  loadingActions={loadingActions}
                />

                {isActionLoading(providerId, "approve") && (
                  <LinearProgress
                    sx={{ mt: 0.5, borderRadius: 1 }}
                  />
                )}
              </Box>
            );
          })}
        </Box>
      )}

      {/* PAGINATION */}

      {totalPages > 1 && (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            mt: 4,
          }}
        >
          <Pagination
            count={totalPages}
            page={page + 1}
            onChange={handlePageChange}
            color="primary"
            size="large"
            showFirstButton
            showLastButton
            disabled={loading}
            sx={{
              "& .MuiPaginationItem-root": {
                borderRadius: 2,
              },
              "& .Mui-selected": {
                backgroundColor: "#6366f1 !important",
                color: "white !important",
              },
            }}
          />
        </Box>
      )}

      {loading && providers.length > 0 && (
        <LinearProgress
          sx={{ mt: 2, borderRadius: 1 }}
        />
      )}

      {/* EXPORT DIALOG */}

      <ExportDialog
        open={exportDialogOpen}
        onClose={() => setExportDialogOpen(false)}
        onExport={handleExport}
        totalRecords={totalElements}
        exporting={exporting}
      />

      {/* PROVIDER DETAILS */}

      <ProviderDetailsDialog
        open={detailsDialogOpen}
        onClose={() => {
          setDetailsDialogOpen(false);
          setSelectedProvider(null);
        }}
        provider={selectedProvider}
        onAction={(providerId, action) => {
          const provider = providers.find(
            (item) => getProviderId(item) === providerId
          );

          if (provider) {
            handleProviderAction(provider, action);
          }
        }}
        onToggleActive={handleToggleActive}
        actionLoading={loadingActions}
      />

      {/* REJECT DIALOG */}

      <RejectDialog
        open={rejectDialog.open}
        onClose={() =>
          setRejectDialog({
            open: false,
            provider: null,
          })
        }
        onConfirm={(reason) =>
          handleRejectProvider(
            rejectDialog.provider,
            reason
          )
        }
        providerName={rejectDialog.provider?.fullName}
        loading={Boolean(
          loadingActions[
            `reject-${getProviderId(rejectDialog.provider)}`
          ]
        )}
      />

      {/* SUSPEND DIALOG */}

      <SuspendDialog
        open={suspendDialog.open}
        onClose={() =>
          setSuspendDialog({
            open: false,
            provider: null,
          })
        }
        onConfirm={(reason) =>
          handleSuspendProvider(
            suspendDialog.provider,
            reason
          )
        }
        providerName={suspendDialog.provider?.fullName}
        loading={Boolean(
          loadingActions[
            `suspend-${getProviderId(suspendDialog.provider)}`
          ]
        )}
      />

      {/* DELETE CONFIRMATION */}

      <Dialog
        open={
          actionDialog.open &&
          actionDialog.type === "delete"
        }
        onClose={() =>
          setActionDialog({
            open: false,
            type: null,
            provider: null,
          })
        }
      >
        <DialogTitle>Delete Provider</DialogTitle>

        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete{" "}
            {actionDialog.provider?.fullName}?
            This cannot be undone.
          </DialogContentText>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() =>
              setActionDialog({
                open: false,
                type: null,
                provider: null,
              })
            }
          >
            Cancel
          </Button>

          <Button
            onClick={() =>
              handleDeleteProvider(actionDialog.provider)
            }
            variant="contained"
            color="error"
            disabled={isActionLoading(
              getProviderId(actionDialog.provider),
              "delete"
            )}
          >
            {isActionLoading(
              getProviderId(actionDialog.provider),
              "delete"
            ) ? (
              <CircularProgress size={20} />
            ) : (
              "Delete"
            )}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ProvidersPage;
