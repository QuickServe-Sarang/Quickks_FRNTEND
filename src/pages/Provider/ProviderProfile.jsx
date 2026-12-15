// src/pages/Provider/ProviderProfile.jsx
// Updated Provider Profile
// Public profile: /provider/:id
// Own profile: /provider/profile

import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";

import {
  useParams,
  useNavigate,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../../contexts/AuthContext";
import api from "../../api/api";

import { alpha } from "@mui/material/styles";

import {
  Box,
  Container,
  Paper,
  Typography,
  Avatar,
  Chip,
  Button,
  Rating,
  CircularProgress,
  Alert,
  Grid,
  Divider,
  Card,
  CardContent,
  Stack,
  IconButton,
  Tooltip,
  Skeleton,
  Breadcrumbs,
  Link,
  Tab,
  Tabs,
  LinearProgress,
  Snackbar,
} from "@mui/material";

import {
  FaMapMarkerAlt,
  FaPhone,
  FaEnvelope,
  FaTools,
  FaCheckCircle,
  FaExclamationCircle,
  FaArrowLeft,
  FaCalendarAlt,
  FaWhatsapp,
  FaCertificate,
  FaShareAlt,
  FaBookmark,
  FaRegBookmark,
  FaBuilding,
  FaEdit,
  FaClock,
  FaBriefcase,
  FaThumbsUp,
  FaStar,
  FaMapMarkedAlt,
  FaSync,
} from "react-icons/fa";

// ==========================================================
// CONSTANTS
// ==========================================================

const BRAND = {
  primary: "#4f46e5",
  purple: "#8b5cf6",
  success: "#10b981",
  warning: "#f59e0b",
  dark: "#0f172a",
  muted: "#64748b",
  bg: "#f1f5f9",
  border: "#e2e8f0",
};

const PRICE_UNITS = {
  PER_HOUR: "hour",
  PER_DAY: "day",
  PER_VISIT: "visit",
  PER_JOB: "job",
  FIXED: "job",
};

// ==========================================================
// HELPERS
// ==========================================================

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "P";

const certLabel = (cert) =>
  typeof cert === "string"
    ? cert
    : cert?.name || cert?.title || "Certificate";

const cardSx = {
  borderRadius: "20px",
  border: `1px solid ${BRAND.border}`,
  boxShadow: "none",
};

const TabPanel = ({ children, value, index }) => (
  <Box role="tabpanel" hidden={value !== index} sx={{ pt: 2.5 }}>
    {value === index && children}
  </Box>
);

const StatTile = ({ icon, label, value, color }) => (
  <Paper
    elevation={0}
    sx={{
      ...cardSx,
      p: { xs: 1.75, md: 2.25 },
      height: "100%",
      display: "flex",
      alignItems: "center",
      gap: 1.5,
    }}
  >
    <Box
      sx={{
        width: 42,
        height: 42,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
        borderRadius: "12px",
        color,
        bgcolor: alpha(color, 0.12),
      }}
    >
      {icon}
    </Box>

    <Box sx={{ minWidth: 0 }}>
      <Typography
        noWrap
        sx={{
          fontSize: { xs: 17, md: 20 },
          fontWeight: 800,
          color: BRAND.dark,
          lineHeight: 1.2,
        }}
      >
        {value}
      </Typography>

      <Typography
        noWrap
        variant="caption"
        sx={{
          color: BRAND.muted,
          fontWeight: 600,
        }}
      >
        {label}
      </Typography>
    </Box>
  </Paper>
);

const InfoItem = ({ icon, label, children }) => (
  <Box display="flex" alignItems="flex-start" gap={1.5}>
    <Box
      sx={{
        width: 34,
        height: 34,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
        borderRadius: "10px",
        color: BRAND.primary,
        bgcolor: alpha(BRAND.primary, 0.1),
      }}
    >
      {icon}
    </Box>

    <Box sx={{ minWidth: 0 }}>
      <Typography
        variant="caption"
        sx={{
          color: BRAND.muted,
          fontWeight: 600,
          display: "block",
        }}
      >
        {label}
      </Typography>

      <Typography
        variant="body2"
        sx={{
          color: BRAND.dark,
          fontWeight: 600,
          wordBreak: "break-word",
        }}
      >
        {children}
      </Typography>
    </Box>
  </Box>
);

// ==========================================================
// MAIN COMPONENT
// ==========================================================

const ProviderProfile = () => {
  const { id } = useParams();

  const navigate = useNavigate();
  const location = useLocation();

  const {
    user,
    isAuthenticated,
    token,
    refreshToken,
  } = useAuth();

  // ========================================================
  // STATES
  // ========================================================

  const [provider, setProvider] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [isBookmarked, setIsBookmarked] = useState(false);

  const [activeTab, setActiveTab] = useState(0);

  const [reviews, setReviews] = useState([]);

  const [loadingReviews, setLoadingReviews] = useState(false);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  // ========================================================
  // SNACKBAR
  // ========================================================

  const showSnackbar = useCallback(
    (message, severity = "success") => {
      setSnackbar({
        open: true,
        message,
        severity,
      });
    },
    []
  );

  // ========================================================
  // AUTHENTICATED API REQUEST WITH ONE RETRY
  // ========================================================

  const requestWithAuthRetry = useCallback(
    async (requestFunction) => {
      try {
        return await requestFunction();
      } catch (err) {
        if (err.response?.status !== 401) {
          throw err;
        }

        if (!isAuthenticated || !refreshToken) {
          throw err;
        }

        console.log("Access token expired. Refreshing token...");

        const refreshResult = await refreshToken();

        if (!refreshResult?.success) {
          throw err;
        }

        console.log("Token refreshed. Retrying API request...");

        return await requestFunction();
      }
    },
    [isAuthenticated, refreshToken]
  );

  // ========================================================
  // LOAD REVIEWS
  // ========================================================

  const loadReviews = useCallback(
    async (providerId) => {
      if (!providerId) return;

      try {
        setLoadingReviews(true);

        const response = await requestWithAuthRetry(() =>
          api.get(`/api/v1/reviews/provider/${providerId}`)
        );

        const data =
          response.data?.data ||
          response.data ||
          [];

        setReviews(
          Array.isArray(data)
            ? data
            : data?.content || []
        );
      } catch (err) {
        console.error("Error loading reviews:", err);

        setReviews([]);
      } finally {
        setLoadingReviews(false);
      }
    },
    [requestWithAuthRetry]
  );

  // ========================================================
  // LOAD PROVIDER PROFILE
  // ========================================================

  const loadProvider = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      setProvider(null);
      setReviews([]);

      // Own profile requires login.
      if (!id && !isAuthenticated) {
        setError("Please login to view your provider profile.");
        return;
      }

      // Public profile or own profile.
      const url = id
        ? `/api/v1/providers/${id}`
        : "/api/v1/providers/me";

      console.log("Loading provider profile:", url);

      const response = await requestWithAuthRetry(() =>
        api.get(url)
      );

      const d =
        response.data?.data ||
        response.data;

      if (!d || !d.id) {
        throw new Error("Provider not found");
      }

      // ====================================================
      // MAP PROVIDER DATA
      // ====================================================

      const mapped = {
        id: d.id,

        userId: d.userId,

        fullName: d.fullName || "Provider",

        email: d.email,

        phone: d.phone,

        businessName: d.businessName,

        serviceType:
          d.serviceType ||
          d.serviceTypeCode ||
          "Service Provider",

        skills: Array.isArray(d.skills)
          ? d.skills
          : [],

        description: d.description || "",

        experienceYears: d.experienceYears || 0,

        basePrice: d.basePrice || 0,

        priceUnit: d.priceUnit || "PER_HOUR",

        area: d.area,

        addressLine1: d.addressLine1,

        addressLine2: d.addressLine2,

        city: d.city,

        state: d.state,

        pincode: d.pincode,

        latitude: d.latitude,

        longitude: d.longitude,

        status: d.status,

        statusDisplay: d.statusDisplay,

        verified: Boolean(d.verified),

        available: Boolean(d.available),

        suspended: Boolean(d.suspended),

        rating: Number(d.rating) || 0,

        totalReviews: d.totalReviews || 0,

        completedJobs: d.completedJobs || 0,

        acceptanceRate: d.acceptanceRate ?? 100,

        profileImage: d.profileImage,

        certificates: Array.isArray(d.certificates)
          ? d.certificates
          : [],

        createdAt: d.joinedAt || d.createdAt,

        responseTime:
          d.averageResponseTime || "Within 1 hour",
      };

      setProvider(mapped);

      console.log("Provider profile loaded:", mapped);

      // ====================================================
      // LOAD BOOKMARK STATUS
      // ====================================================

      try {
        const bookmarks = JSON.parse(
          localStorage.getItem("bookmarkedProviders") || "[]"
        );

        setIsBookmarked(
          bookmarks.includes(String(mapped.id))
        );
      } catch (bookmarkError) {
        console.error(
          "Bookmark loading error:",
          bookmarkError
        );

        setIsBookmarked(false);
      }

      // ====================================================
      // LOAD REVIEWS IN BACKGROUND
      // ====================================================

      loadReviews(mapped.id);
    } catch (err) {
      console.error("Error loading provider:", err);

      if (err.response?.status === 404) {
        setError(
          id
            ? "Provider not found. They may have been removed or deactivated."
            : "You haven't created a provider profile yet."
        );
      } else if (err.response?.status === 401) {
        setError("Your session has expired. Please login again.");
      } else if (err.response?.status === 403) {
        setError(
          "You don't have permission to view this provider's profile."
        );
      } else if (err.code === "ERR_NETWORK") {
        setError(
          "Unable to connect to server. Please check your internet connection."
        );
      } else {
        setError(
          err.response?.data?.message ||
          err.message ||
          "Unable to load provider details."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [
    id,
    isAuthenticated,
    requestWithAuthRetry,
    loadReviews,
  ]);

  // ========================================================
  // INITIAL LOAD
  // ========================================================

  useEffect(() => {
    loadProvider();
  }, [loadProvider]);

  // ========================================================
  // DERIVED VALUES
  // ========================================================

  const isOwner = useMemo(() => {
    if (!provider) return false;

    if (!id) return true;

    return Boolean(
      user?.id &&
      provider.userId &&
      String(provider.userId) === String(user.id)
    );
  }, [id, provider, user]);

  const displayName =
    provider?.businessName ||
    provider?.fullName ||
    "Provider";

  const displayLocation = useMemo(() => {
    const parts = [
      provider?.area,
      provider?.city,
      provider?.state,
    ].filter(Boolean);

    return parts.join(", ") || "Location not specified";
  }, [provider]);

  const fullAddress = useMemo(
    () =>
      [
        provider?.addressLine1,
        provider?.addressLine2,
        provider?.area,
        provider?.city,
        provider?.state,
        provider?.pincode,
      ]
        .filter(Boolean)
        .join(", "),
    [provider]
  );

  const price = useMemo(() => {
    if (!provider?.basePrice) {
      return {
        main: "Contact for pricing",
        unit: "",
      };
    }

    const unit =
      PRICE_UNITS[provider.priceUnit] ||
      String(provider.priceUnit || "hour")
        .replace(/^PER_/, "")
        .replace(/_/g, " ")
        .toLowerCase();

    return {
      main: `₹${Number(provider.basePrice).toLocaleString("en-IN")}`,
      unit: `per ${unit}`,
    };
  }, [provider]);

  const memberSince = provider?.createdAt
    ? new Date(provider.createdAt).getFullYear()
    : "Recently";

  const averageRating = provider?.rating || 0;

  const totalReviews =
    provider?.totalReviews ||
    reviews.length ||
    0;

  const ratingBreakdown = useMemo(() => {
    const counts = {
      5: 0,
      4: 0,
      3: 0,
      2: 0,
      1: 0,
    };

    reviews.forEach((r) => {
      if (!r.rating) return;

      const k = Math.min(
        5,
        Math.max(1, Math.round(r.rating))
      );

      counts[k] += 1;
    });

    return counts;
  }, [reviews]);

  const canContact =
    Boolean(provider?.phone) &&
    isAuthenticated &&
    !isOwner;

  // ========================================================
  // BOOKMARK HANDLER
  // ========================================================

  const handleBookmark = useCallback(() => {
    if (!provider) return;

    try {
      const key = String(provider.id);

      const bookmarks = JSON.parse(
        localStorage.getItem("bookmarkedProviders") || "[]"
      );

      const next = isBookmarked
        ? bookmarks.filter((b) => b !== key)
        : [...bookmarks, key];

      localStorage.setItem(
        "bookmarkedProviders",
        JSON.stringify(next)
      );

      setIsBookmarked(!isBookmarked);

      showSnackbar(
        isBookmarked
          ? "Removed from bookmarks"
          : "Provider bookmarked!",
        isBookmarked ? "info" : "success"
      );
    } catch {
      showSnackbar(
        "Error updating bookmarks",
        "error"
      );
    }
  }, [
    provider,
    isBookmarked,
    showSnackbar,
  ]);

  // ========================================================
  // BOOK NOW HANDLER
  // ========================================================

  const handleBookNow = useCallback(() => {
    if (!provider) return;

    if (!isAuthenticated) {
      showSnackbar(
        "Please login to book this provider",
        "warning"
      );

      navigate("/login", {
        state: {
          from: location.pathname,
        },
      });

      return;
    }

    const userRole = String(
      user?.role || ""
    ).toUpperCase();

    if (/(^|_)PROVIDER$/.test(userRole)) {
      showSnackbar(
        "Providers cannot book services. Please use a customer account.",
        "warning"
      );

      return;
    }

    navigate(
      `/booking?providerId=${provider.id}`,
      {
        state: {
          providerName: provider.fullName,
          providerId: provider.id,
        },
      }
    );
  }, [
    provider,
    isAuthenticated,
    user,
    navigate,
    location.pathname,
    showSnackbar,
  ]);

  // ========================================================
  // CALL HANDLER
  // ========================================================

  const handleCall = useCallback(() => {
    if (provider?.phone) {
      window.open(`tel:${provider.phone}`);
    }
  }, [provider]);

  // ========================================================
  // WHATSAPP HANDLER
  // ========================================================

  const handleWhatsApp = useCallback(() => {
    if (provider?.phone) {
      window.open(
        `https://wa.me/${provider.phone.replace(/\D/g, "")}`,
        "_blank",
        "noopener"
      );
    }
  }, [provider]);

  // ========================================================
  // SHARE HANDLER
  // ========================================================

  const handleShare = useCallback(async () => {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${displayName} - Quickks`,
          text: `Check out ${displayName} on Quickks! ${provider?.serviceType || ""}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);

        showSnackbar(
          "Link copied to clipboard!",
          "success"
        );
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        showSnackbar(
          "Unable to share. Please copy the link manually.",
          "info"
        );
      }
    }
  }, [
    displayName,
    provider,
    showSnackbar,
  ]);

  // ========================================================
  // MAP HANDLER
  // ========================================================

  const handleOpenMap = useCallback(() => {
    const q =
      provider?.latitude != null &&
      provider?.longitude != null
        ? `${provider.latitude},${provider.longitude}`
        : fullAddress;

    if (q) {
      window.open(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
        "_blank",
        "noopener"
      );
    }
  }, [provider, fullAddress]);

  // ========================================================
  // LOADING STATE
  // ========================================================

  if (loading) {
    return (
      <Box
        sx={{
          bgcolor: BRAND.bg,
          minHeight: "100vh",
          py: { xs: 2, md: 4 },
        }}
      >
        <Container maxWidth="lg">
          <Skeleton
            variant="rounded"
            height={230}
            sx={{
              borderRadius: "24px",
              mb: 3,
            }}
          />

          <Grid container spacing={2} sx={{ mb: 3 }}>
            {[0, 1, 2, 3].map((i) => (
              <Grid item xs={6} md={3} key={i}>
                <Skeleton
                  variant="rounded"
                  height={80}
                  sx={{ borderRadius: "20px" }}
                />
              </Grid>
            ))}
          </Grid>

          <Grid container spacing={3}>
            <Grid item xs={12} md={8}>
              <Skeleton
                variant="rounded"
                height={320}
                sx={{ borderRadius: "20px" }}
              />
            </Grid>

            <Grid item xs={12} md={4}>
              <Skeleton
                variant="rounded"
                height={320}
                sx={{ borderRadius: "20px" }}
              />
            </Grid>
          </Grid>
        </Container>
      </Box>
    );
  }

  // ========================================================
  // ERROR STATE
  // ========================================================

  if (error || !provider) {
    const noProfile =
      !id &&
      error.includes("haven't created");

    return (
      <Container
        maxWidth="sm"
        sx={{ py: { xs: 6, md: 10 } }}
      >
        <Paper
          elevation={0}
          sx={{
            ...cardSx,
            p: { xs: 3, md: 5 },
            textAlign: "center",
          }}
        >
          <Avatar
            sx={{
              width: 72,
              height: 72,
              mx: "auto",
              mb: 2,
              bgcolor: "#fee2e2",
              color: "#dc2626",
            }}
          >
            <FaExclamationCircle size={32} />
          </Avatar>

          <Typography
            variant="h5"
            sx={{
              fontWeight: 800,
              color: BRAND.dark,
            }}
            gutterBottom
          >
            {noProfile
              ? "No Profile Yet"
              : "Couldn't Load Profile"}
          </Typography>

          <Typography
            color="text.secondary"
            sx={{ mb: 3 }}
          >
            {error || "Provider not found"}
          </Typography>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            justifyContent="center"
          >
            <Button
              variant="outlined"
              startIcon={<FaArrowLeft />}
              onClick={() => navigate(-1)}
              sx={{
                textTransform: "none",
                borderRadius: "12px",
                fontWeight: 700,
              }}
            >
              Go Back
            </Button>

            {noProfile ? (
              <Button
                variant="contained"
                disableElevation
                onClick={() =>
                  navigate("/provider/create-profile")
                }
                sx={{
                  textTransform: "none",
                  borderRadius: "12px",
                  fontWeight: 700,
                  bgcolor: BRAND.primary,
                }}
              >
                Create Profile
              </Button>
            ) : (
              <Button
                variant="contained"
                disableElevation
                startIcon={<FaSync />}
                onClick={loadProvider}
                sx={{
                  textTransform: "none",
                  borderRadius: "12px",
                  fontWeight: 700,
                  bgcolor: BRAND.primary,
                }}
              >
                Try Again
              </Button>
            )}
          </Stack>
        </Paper>
      </Container>
    );
  }

  // ========================================================
  // SIDEBAR
  // ========================================================

  const sidebar = (
    <Paper
      elevation={0}
      sx={{
        ...cardSx,
        p: 3,
        position: { md: "sticky" },
        top: { md: 88 },
      }}
    >
      <Typography
        variant="caption"
        sx={{
          color: BRAND.muted,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: 0.6,
        }}
      >
        Starting price
      </Typography>

      <Box
        display="flex"
        alignItems="baseline"
        gap={1}
        flexWrap="wrap"
        sx={{ mb: 2 }}
      >
        <Typography
          sx={{
            fontSize: price.unit ? 32 : 22,
            fontWeight: 800,
            color: BRAND.dark,
            lineHeight: 1.2,
          }}
        >
          {price.main}
        </Typography>

        {price.unit && (
          <Typography
            sx={{
              color: BRAND.muted,
              fontWeight: 600,
            }}
          >
            {price.unit}
          </Typography>
        )}
      </Box>

      <Chip
        icon={
          provider.available
            ? <FaCheckCircle />
            : <FaExclamationCircle />
        }
        label={
          provider.available
            ? "Available now"
            : "Currently unavailable"
        }
        size="small"
        sx={{
          mb: 2.5,
          fontWeight: 700,
          color: provider.available
            ? "#047857"
            : "#b91c1c",
          bgcolor: provider.available
            ? alpha(BRAND.success, 0.12)
            : "#fee2e2",
          "& .MuiChip-icon": {
            color: "inherit",
          },
        }}
      />

      <Stack spacing={1.25}>
        {isOwner ? (
          <>
            <Button
              fullWidth
              variant="contained"
              disableElevation
              startIcon={<FaEdit />}
              onClick={() =>
                navigate("/provider/create-profile")
              }
              sx={{
                py: 1.25,
                borderRadius: "12px",
                textTransform: "none",
                fontWeight: 800,
                bgcolor: BRAND.primary,
                "&:hover": {
                  bgcolor: "#4338ca",
                },
              }}
            >
              Edit Profile
            </Button>

            <Button
              fullWidth
              variant="outlined"
              onClick={() =>
                navigate("/dashboard/provider")
              }
              sx={{
                py: 1.1,
                borderRadius: "12px",
                textTransform: "none",
                fontWeight: 700,
              }}
            >
              Back to Dashboard
            </Button>
          </>
        ) : (
          <>
            <Button
              fullWidth
              variant="contained"
              disableElevation
              onClick={handleBookNow}
              disabled={!provider.available}
              sx={{
                py: 1.25,
                borderRadius: "12px",
                textTransform: "none",
                fontWeight: 800,
                bgcolor: BRAND.primary,
                "&:hover": {
                  bgcolor: "#4338ca",
                },
              }}
            >
              {provider.available
                ? "Book Now"
                : "Unavailable"}
            </Button>

            {canContact && (
              <Stack
                direction="row"
                spacing={1.25}
              >
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<FaPhone />}
                  onClick={handleCall}
                  sx={{
                    borderRadius: "12px",
                    textTransform: "none",
                    fontWeight: 700,
                  }}
                >
                  Call
                </Button>

                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<FaWhatsapp />}
                  onClick={handleWhatsApp}
                  sx={{
                    borderRadius: "12px",
                    textTransform: "none",
                    fontWeight: 700,
                    color: "#128c7e",
                    borderColor: "#25D366",
                    "&:hover": {
                      borderColor: "#1da851",
                      bgcolor: alpha("#25D366", 0.06),
                    },
                  }}
                >
                  WhatsApp
                </Button>
              </Stack>
            )}

            {!isAuthenticated && provider.phone && (
              <Typography
                variant="caption"
                sx={{
                  color: BRAND.muted,
                  textAlign: "center",
                }}
              >
                Login to contact this provider directly.
              </Typography>
            )}
          </>
        )}
      </Stack>

      <Divider sx={{ my: 2.5 }} />

      <Stack spacing={2}>
        <InfoItem
          icon={<FaClock size={14} />}
          label="Response time"
        >
          {provider.responseTime}
        </InfoItem>

        <InfoItem
          icon={<FaCalendarAlt size={14} />}
          label="Member since"
        >
          {memberSince}
        </InfoItem>

        <InfoItem
          icon={<FaMapMarkerAlt size={14} />}
          label="Service area"
        >
          {displayLocation}
        </InfoItem>
      </Stack>
    </Paper>
  );

  // ========================================================
  // MAIN RENDER
  // ========================================================

  return (
    <Box
      sx={{
        bgcolor: BRAND.bg,
        minHeight: "100vh",
        py: { xs: 2, md: 4 },
        pb: { xs: 12, md: 4 },
      }}
    >
      <Container maxWidth="lg">

        {/* BREADCRUMBS */}

        <Breadcrumbs
          sx={{
            mb: 2.5,
            "& .MuiBreadcrumbs-li": {
              fontSize: 14,
            },
          }}
        >
          {isOwner ? (
            <Link
              component="button"
              type="button"
              underline="hover"
              color="inherit"
              onClick={() =>
                navigate("/dashboard/provider")
              }
            >
              Dashboard
            </Link>
          ) : (
            [
              <Link
                key="home"
                component="button"
                type="button"
                underline="hover"
                color="inherit"
                onClick={() => navigate("/")}
              >
                Home
              </Link>,

              <Link
                key="providers"
                component="button"
                type="button"
                underline="hover"
                color="inherit"
                onClick={() => navigate("/search")}
              >
                Providers
              </Link>,
            ]
          )}

          <Typography
            color="text.primary"
            sx={{
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {isOwner ? "My Profile" : displayName}
          </Typography>
        </Breadcrumbs>

        {/* OWNER NOTICE */}

        {isOwner && !provider.verified && (
          <Alert
            severity="info"
            sx={{
              mb: 2.5,
              borderRadius: "14px",
            }}
          >
            Your profile is not verified yet
            {provider.statusDisplay
              ? ` (status: ${provider.statusDisplay})`
              : ""}.
            Verified profiles get more bookings.
          </Alert>
        )}

        {/* HERO */}

        <Paper
          elevation={0}
          sx={{
            ...cardSx,
            overflow: "hidden",
            mb: 3,
          }}
        >
          <Box
            sx={{
              position: "relative",
              height: { xs: 120, md: 160 },
              background: `linear-gradient(135deg, ${BRAND.dark} 0%, ${BRAND.primary} 100%)`,
              "&::before": {
                content: '""',
                position: "absolute",
                right: -50,
                top: -80,
                width: 260,
                height: 260,
                borderRadius: "50%",
                background: "rgba(255,255,255,0.08)",
              },
              "&::after": {
                content: '""',
                position: "absolute",
                left: "30%",
                bottom: -110,
                width: 220,
                height: 220,
                borderRadius: "50%",
                background: "rgba(255,255,255,0.06)",
              },
            }}
          >
            {!isOwner && (
              <Stack
                direction="row"
                spacing={1}
                sx={{
                  position: "absolute",
                  top: 14,
                  right: 14,
                  zIndex: 1,
                }}
              >
                <Tooltip
                  title={
                    isBookmarked
                      ? "Remove bookmark"
                      : "Bookmark"
                  }
                >
                  <IconButton
                    onClick={handleBookmark}
                    aria-label="Bookmark provider"
                    sx={{
                      color: "#fff",
                      bgcolor: "rgba(255,255,255,0.18)",
                      backdropFilter: "blur(6px)",
                      "&:hover": {
                        bgcolor: "rgba(255,255,255,0.3)",
                      },
                    }}
                  >
                    {isBookmarked
                      ? <FaBookmark size={16} />
                      : <FaRegBookmark size={16} />}
                  </IconButton>
                </Tooltip>

                <Tooltip title="Share">
                  <IconButton
                    onClick={handleShare}
                    aria-label="Share profile"
                    sx={{
                      color: "#fff",
                      bgcolor: "rgba(255,255,255,0.18)",
                      backdropFilter: "blur(6px)",
                      "&:hover": {
                        bgcolor: "rgba(255,255,255,0.3)",
                      },
                    }}
                  >
                    <FaShareAlt size={16} />
                  </IconButton>
                </Tooltip>
              </Stack>
            )}
          </Box>

          <Box
            sx={{
              px: { xs: 2, md: 4 },
              pb: { xs: 2.5, md: 3 },
              display: "flex",
              flexDirection: {
                xs: "column",
                md: "row",
              },
              alignItems: {
                xs: "center",
                md: "flex-end",
              },
              gap: {
                xs: 1.5,
                md: 3,
              },
              textAlign: {
                xs: "center",
                md: "left",
              },
            }}
          >
            <Avatar
              src={provider.profileImage || undefined}
              alt={displayName}
              sx={{
                width: {
                  xs: 104,
                  md: 132,
                },
                height: {
                  xs: 104,
                  md: 132,
                },
                mt: {
                  xs: -7,
                  md: -8,
                },
                fontSize: {
                  xs: 36,
                  md: 46,
                },
                fontWeight: 800,
                border: "5px solid #fff",
                boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
                background: `linear-gradient(135deg, ${BRAND.primary}, ${BRAND.purple})`,
              }}
            >
              {getInitials(displayName)}
            </Avatar>

            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                pt: { md: 1.5 },
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                justifyContent={{
                  xs: "center",
                  md: "flex-start",
                }}
                flexWrap="wrap"
                useFlexGap
              >
                <Typography
                  sx={{
                    fontSize: {
                      xs: 22,
                      md: 28,
                    },
                    fontWeight: 800,
                    color: BRAND.dark,
                    lineHeight: 1.2,
                  }}
                >
                  {displayName}
                </Typography>

                {provider.verified && (
                  <Tooltip title="Verified provider">
                    <Box
                      component="span"
                      sx={{
                        color: BRAND.success,
                        display: "flex",
                      }}
                    >
                      <FaCheckCircle size={20} />
                    </Box>
                  </Tooltip>
                )}
              </Stack>

              <Typography
                sx={{
                  color: BRAND.muted,
                  fontWeight: 600,
                  mt: 0.5,
                }}
              >
                {provider.serviceType}
              </Typography>

              <Stack
                direction="row"
                spacing={1.5}
                alignItems="center"
                justifyContent={{
                  xs: "center",
                  md: "flex-start",
                }}
                flexWrap="wrap"
                useFlexGap
                sx={{ mt: 1 }}
              >
                <Box
                  display="flex"
                  alignItems="center"
                  gap={0.75}
                >
                  <Rating
                    value={averageRating}
                    readOnly
                    precision={0.5}
                    size="small"
                  />

                  <Typography
                    variant="body2"
                    sx={{
                      color: BRAND.muted,
                      fontWeight: 600,
                    }}
                  >
                    {averageRating
                      ? averageRating.toFixed(1)
                      : "New"}{" "}
                    ({totalReviews})
                  </Typography>
                </Box>

                <Box
                  display="flex"
                  alignItems="center"
                  gap={0.75}
                  sx={{ color: BRAND.muted }}
                >
                  <FaMapMarkerAlt
                    size={13}
                    color={BRAND.primary}
                  />

                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 600 }}
                  >
                    {displayLocation}
                  </Typography>
                </Box>
              </Stack>
            </Box>
          </Box>
        </Paper>

        {/* STATS */}

        <Grid
          container
          spacing={{ xs: 1.5, md: 2 }}
          sx={{ mb: 3 }}
        >
          <Grid item xs={6} md={3}>
            <StatTile
              icon={<FaCheckCircle />}
              label="Jobs completed"
              value={provider.completedJobs}
              color={BRAND.success}
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatTile
              icon={<FaBriefcase />}
              label="Experience"
              value={`${provider.experienceYears} yrs`}
              color={BRAND.primary}
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatTile
              icon={<FaThumbsUp />}
              label="Acceptance rate"
              value={`${provider.acceptanceRate}%`}
              color={BRAND.purple}
            />
          </Grid>

          <Grid item xs={6} md={3}>
            <StatTile
              icon={<FaClock />}
              label="Response time"
              value={provider.responseTime}
              color={BRAND.warning}
            />
          </Grid>
        </Grid>

        {/* CONTENT */}

        <Grid
          container
          spacing={3}
          alignItems="flex-start"
        >
          <Grid
            item
            xs={12}
            md={8}
            sx={{
              order: {
                xs: 2,
                md: 1,
              },
            }}
          >
            <Paper
              elevation={0}
              sx={{
                ...cardSx,
                p: {
                  xs: 2,
                  md: 3,
                },
              }}
            >
              <Tabs
                value={activeTab}
                onChange={(e, v) => setActiveTab(v)}
                variant="scrollable"
                scrollButtons="auto"
                allowScrollButtonsMobile
                sx={{
                  borderBottom: `1px solid ${BRAND.border}`,
                  "& .MuiTab-root": {
                    textTransform: "none",
                    fontWeight: 700,
                    minHeight: 46,
                  },
                  "& .MuiTabs-indicator": {
                    height: 3,
                    borderRadius: 3,
                  },
                }}
              >
                <Tab label="About" />

                <Tab
                  label={`Skills (${provider.skills.length})`}
                />

                <Tab
                  label={`Reviews (${totalReviews})`}
                />
              </Tabs>

              {/* ABOUT */}

              <TabPanel
                value={activeTab}
                index={0}
              >
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 800,
                    mb: 1,
                    color: BRAND.dark,
                  }}
                >
                  About{" "}
                  {provider.fullName?.split(" ")[0] ||
                    "provider"}
                </Typography>

                <Typography
                  variant="body1"
                  sx={{
                    whiteSpace: "pre-wrap",
                    color: "#334155",
                    lineHeight: 1.75,
                  }}
                >
                  {provider.description ||
                    "No description provided yet."}
                </Typography>

                <Divider sx={{ my: 3 }} />

                <Grid container spacing={2.5}>
                  <Grid item xs={12} sm={6}>
                    <InfoItem
                      icon={<FaMapMarkerAlt size={14} />}
                      label="Location"
                    >
                      {isOwner && fullAddress
                        ? fullAddress
                        : displayLocation}
                    </InfoItem>
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <InfoItem
                      icon={<FaCalendarAlt size={14} />}
                      label="Member since"
                    >
                      {memberSince}
                    </InfoItem>
                  </Grid>

                  {provider.businessName &&
                    provider.businessName !==
                      provider.fullName && (
                      <Grid item xs={12} sm={6}>
                        <InfoItem
                          icon={<FaBuilding size={14} />}
                          label="Business"
                        >
                          {provider.businessName}
                        </InfoItem>
                      </Grid>
                    )}

                  {(isOwner || canContact) &&
                    provider.phone && (
                      <Grid item xs={12} sm={6}>
                        <InfoItem
                          icon={<FaPhone size={14} />}
                          label="Phone"
                        >
                          {provider.phone}
                        </InfoItem>
                      </Grid>
                    )}

                  {isOwner && provider.email && (
                    <Grid item xs={12} sm={6}>
                      <InfoItem
                        icon={<FaEnvelope size={14} />}
                        label="Email"
                      >
                        {provider.email}
                      </InfoItem>
                    </Grid>
                  )}
                </Grid>

                {isOwner && fullAddress && (
                  <Button
                    startIcon={<FaMapMarkedAlt />}
                    onClick={handleOpenMap}
                    sx={{
                      mt: 2.5,
                      textTransform: "none",
                      fontWeight: 700,
                      borderRadius: "12px",
                    }}
                    variant="outlined"
                  >
                    View on map
                  </Button>
                )}
              </TabPanel>

              {/* SKILLS */}

              <TabPanel
                value={activeTab}
                index={1}
              >
                {provider.skills.length > 0 ? (
                  <Box
                    sx={{
                      display: "flex",
                      gap: 1,
                      flexWrap: "wrap",
                    }}
                  >
                    {provider.skills.map(
                      (skill, index) => (
                        <Chip
                          key={`${typeof skill === "string" ? skill : skill?.name}-${index}`}
                          label={
                            typeof skill === "string"
                              ? skill
                              : skill?.name || "Skill"
                          }
                          icon={<FaTools size={12} />}
                          sx={{
                            fontWeight: 700,
                            color: BRAND.primary,
                            bgcolor: alpha(
                              BRAND.primary,
                              0.08
                            ),
                            "& .MuiChip-icon": {
                              color: BRAND.primary,
                            },
                          }}
                        />
                      )
                    )}
                  </Box>
                ) : (
                  <Typography color="text.secondary">
                    No skills listed.
                  </Typography>
                )}

                {provider.certificates.length > 0 && (
                  <>
                    <Typography
                      variant="h6"
                      sx={{
                        fontWeight: 800,
                        mt: 3.5,
                        mb: 1.5,
                        color: BRAND.dark,
                      }}
                    >
                      Certificates
                    </Typography>

                    <Box
                      sx={{
                        display: "flex",
                        gap: 1,
                        flexWrap: "wrap",
                      }}
                    >
                      {provider.certificates.map(
                        (cert, index) => (
                          <Chip
                            key={index}
                            label={certLabel(cert)}
                            variant="outlined"
                            icon={
                              <FaCertificate size={12} />
                            }
                            sx={{ fontWeight: 600 }}
                          />
                        )
                      )}
                    </Box>
                  </>
                )}
              </TabPanel>

              {/* REVIEWS */}

              <TabPanel
                value={activeTab}
                index={2}
              >
                {loadingReviews ? (
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "center",
                      py: 5,
                    }}
                  >
                    <CircularProgress />
                  </Box>
                ) : reviews.length > 0 ? (
                  <>
                    <Box
                      sx={{
                        display: "flex",
                        flexDirection: {
                          xs: "column",
                          sm: "row",
                        },
                        alignItems: {
                          xs: "stretch",
                          sm: "center",
                        },
                        gap: {
                          xs: 2,
                          sm: 4,
                        },
                        p: 2.5,
                        mb: 2.5,
                        borderRadius: "16px",
                        bgcolor: alpha(
                          BRAND.primary,
                          0.05
                        ),
                      }}
                    >
                      <Box
                        sx={{
                          textAlign: "center",
                          minWidth: 120,
                        }}
                      >
                        <Typography
                          sx={{
                            fontSize: 44,
                            fontWeight: 800,
                            color: BRAND.dark,
                            lineHeight: 1,
                          }}
                        >
                          {averageRating
                            ? averageRating.toFixed(1)
                            : "–"}
                        </Typography>

                        <Rating
                          value={averageRating}
                          readOnly
                          precision={0.5}
                          size="small"
                        />

                        <Typography
                          variant="caption"
                          sx={{
                            color: BRAND.muted,
                            display: "block",
                          }}
                        >
                          {totalReviews} reviews
                        </Typography>
                      </Box>

                      <Box sx={{ flex: 1 }}>
                        {[5, 4, 3, 2, 1].map(
                          (star) => (
                            <Box
                              key={star}
                              display="flex"
                              alignItems="center"
                              gap={1}
                              sx={{ mb: 0.5 }}
                            >
                              <Typography
                                variant="caption"
                                sx={{
                                  width: 22,
                                  fontWeight: 700,
                                }}
                              >
                                {star}★
                              </Typography>

                              <LinearProgress
                                variant="determinate"
                                value={
                                  reviews.length
                                    ? (ratingBreakdown[star] /
                                        reviews.length) *
                                      100
                                    : 0
                                }
                                sx={{
                                  flex: 1,
                                  height: 8,
                                  borderRadius: 4,
                                  bgcolor: BRAND.border,
                                  "& .MuiLinearProgress-bar": {
                                    bgcolor: BRAND.warning,
                                    borderRadius: 4,
                                  },
                                }}
                              />

                              <Typography
                                variant="caption"
                                sx={{
                                  width: 24,
                                  textAlign: "right",
                                  color: BRAND.muted,
                                }}
                              >
                                {ratingBreakdown[star]}
                              </Typography>
                            </Box>
                          )
                        )}
                      </Box>
                    </Box>

                    <Stack spacing={1.5}>
                      {reviews.map(
                        (review, index) => {
                          const reviewer =
                            review.customerName ||
                            review.userName ||
                            "Anonymous";

                          return (
                            <Card
                              key={review.id ?? index}
                              variant="outlined"
                              sx={{
                                borderRadius: "16px",
                                borderColor: BRAND.border,
                              }}
                            >
                              <CardContent sx={{ p: 2 }}>
                                <Box
                                  display="flex"
                                  justifyContent="space-between"
                                  alignItems="flex-start"
                                  gap={1}
                                >
                                  <Box
                                    display="flex"
                                    alignItems="center"
                                    gap={1.25}
                                    sx={{ minWidth: 0 }}
                                  >
                                    <Avatar
                                      sx={{
                                        width: 38,
                                        height: 38,
                                        fontSize: 14,
                                        fontWeight: 800,
                                        bgcolor: alpha(
                                          BRAND.primary,
                                          0.12
                                        ),
                                        color: BRAND.primary,
                                      }}
                                    >
                                      {getInitials(reviewer)}
                                    </Avatar>

                                    <Box sx={{ minWidth: 0 }}>
                                      <Typography
                                        noWrap
                                        variant="subtitle2"
                                        sx={{ fontWeight: 800 }}
                                      >
                                        {reviewer}
                                      </Typography>

                                      <Rating
                                        value={
                                          Number(review.rating) || 0
                                        }
                                        readOnly
                                        size="small"
                                      />
                                    </Box>
                                  </Box>

                                  <Typography
                                    variant="caption"
                                    sx={{
                                      color: BRAND.muted,
                                      flexShrink: 0,
                                    }}
                                  >
                                    {review.createdAt
                                      ? new Date(
                                          review.createdAt
                                        ).toLocaleDateString()
                                      : ""}
                                  </Typography>
                                </Box>

                                <Typography
                                  variant="body2"
                                  sx={{
                                    mt: 1.25,
                                    color: "#334155",
                                    lineHeight: 1.7,
                                  }}
                                >
                                  {review.comment ||
                                    review.review ||
                                    "No comment provided."}
                                </Typography>
                              </CardContent>
                            </Card>
                          );
                        }
                      )}
                    </Stack>
                  </>
                ) : (
                  <Box
                    sx={{
                      textAlign: "center",
                      py: 5,
                    }}
                  >
                    <Box
                      sx={{
                        width: 64,
                        height: 64,
                        mx: "auto",
                        mb: 1.5,
                        display: "grid",
                        placeItems: "center",
                        borderRadius: "50%",
                        bgcolor: alpha(
                          BRAND.warning,
                          0.12
                        ),
                        color: BRAND.warning,
                      }}
                    >
                      <FaStar size={26} />
                    </Box>

                    <Typography sx={{ fontWeight: 800 }}>
                      No reviews yet
                    </Typography>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                    >
                      {isOwner
                        ? "Reviews from your customers will appear here."
                        : "Be the first to review this provider."}
                    </Typography>
                  </Box>
                )}
              </TabPanel>
            </Paper>
          </Grid>

          {/* SIDEBAR */}

          <Grid
            item
            xs={12}
            md={4}
            sx={{
              order: {
                xs: 1,
                md: 2,
              },
            }}
          >
            {sidebar}
          </Grid>
        </Grid>
      </Container>

      {/* MOBILE STICKY BOOKING BAR */}

      {!isOwner && (
        <Box
          sx={{
            display: {
              xs: "flex",
              md: "none",
            },
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 1000,
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
            px: 2,
            py: 1.5,
            bgcolor: "rgba(255,255,255,0.95)",
            backdropFilter: "blur(10px)",
            borderTop: `1px solid ${BRAND.border}`,
            boxShadow: "0 -8px 24px rgba(15,23,42,0.08)",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              noWrap
              sx={{
                fontWeight: 800,
                color: BRAND.dark,
                lineHeight: 1.2,
              }}
            >
              {price.main}
            </Typography>

            {price.unit && (
              <Typography
                variant="caption"
                sx={{ color: BRAND.muted }}
              >
                {price.unit}
              </Typography>
            )}
          </Box>

          <Button
            variant="contained"
            disableElevation
            onClick={handleBookNow}
            disabled={!provider.available}
            sx={{
              px: 4,
              py: 1.1,
              borderRadius: "12px",
              textTransform: "none",
              fontWeight: 800,
              bgcolor: BRAND.primary,
              "&:hover": {
                bgcolor: "#4338ca",
              },
            }}
          >
            {provider.available
              ? "Book Now"
              : "Unavailable"}
          </Button>
        </Box>
      )}

      {/* SNACKBAR */}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() =>
          setSnackbar((p) => ({
            ...p,
            open: false,
          }))
        }
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        sx={{
          mb: {
            xs: 8,
            md: 0,
          },
        }}
      >
        <Alert
          severity={snackbar.severity}
          variant="filled"
          onClose={() =>
            setSnackbar((p) => ({
              ...p,
              open: false,
            }))
          }
          sx={{ borderRadius: "12px" }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ProviderProfile;