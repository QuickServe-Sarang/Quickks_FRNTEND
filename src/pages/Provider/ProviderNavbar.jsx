// src/components/Provider/ProviderNavbar.jsx
// Modern, responsive provider navbar:
//  - Glass top bar that gains a shadow on scroll
//  - Pill-style navigation on large screens (>= lg)
//  - Slide-in drawer on tablet / mobile
//  - Notification panel + account menu
import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  AppBar,
  Toolbar,
  Container,
  Typography,
  IconButton,
  Button,
  ButtonBase,
  Box,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  ListItemIcon,
  Divider,
  Avatar,
  Menu,
  MenuItem,
  Tooltip,
  Badge,
  Chip,
  useMediaQuery,
  useScrollTrigger
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Menu as MenuIcon,
  Close as CloseIcon,
  Dashboard as DashboardIcon,
  Assignment as AssignmentIcon,
  AccountCircle as AccountCircleIcon,
  Logout as LogoutIcon,
  Settings as SettingsIcon,
  Notifications as NotificationsIcon,
  NotificationsNone as NotificationsNoneIcon,
  Help as HelpIcon,
  Work as WorkIcon,
  Payment as PaymentIcon,
  Star as StarIcon,
  FlashOn as FlashOnIcon,
  KeyboardArrowDown as ArrowDownIcon
} from "@mui/icons-material";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";

// ==========================================================
// CONSTANTS
// ==========================================================
const DASHBOARD_PATH = "/dashboard/provider";
const PROFILE_PATH = "/provider/profile";
const SETTINGS_PATH = "/provider/settings";
const HELP_PATH = "/provider/help";

const NAV_ITEMS = [
  { label: "Dashboard", path: DASHBOARD_PATH, icon: DashboardIcon },
  { label: "My Bookings", path: "/provider/my-bookings", icon: AssignmentIcon },
  { label: "Jobs", path: "/provider/jobs", icon: WorkIcon },
  { label: "Earnings", path: "/provider/earnings", icon: PaymentIcon },
  { label: "Reviews", path: "/provider/reviews", icon: StarIcon },
  { label: "Profile", path: PROFILE_PATH, icon: AccountCircleIcon }
];

const BRAND = {
  primary: "#4f46e5",
  purple: "#8b5cf6",
  dark: "#0f172a",
  muted: "#64748b",
  border: "#e2e8f0",
  soft: "#f1f5f9"
};

const BRAND_GRADIENT = `linear-gradient(135deg, ${BRAND.primary} 0%, ${BRAND.purple} 100%)`;

const timeAgo = (value) => {
  if (!value) return "";
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return "";
  const diff = Math.max(0, Date.now() - t);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
};

// ==========================================================
// MAIN COMPONENT
// ==========================================================
const ProviderNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  // 6 nav items need ~1200px, so use the drawer below "lg"
  const isCompact = useMediaQuery(theme.breakpoints.down("lg"));
  const scrolled = useScrollTrigger({ disableHysteresis: true, threshold: 8 });

  const { user, logout } = useAuth();
  const { unreadCount = 0, notifications = [], markAllAsRead } = useNotifications();

  // ---------------- State ----------------
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [notificationAnchor, setNotificationAnchor] = useState(null);

  // ---------------- Derived ----------------
  const userName = user?.fullName || user?.name || "Provider";
  const userEmail = user?.email || "";
  const userAvatar = user?.avatar || undefined;
  const userInitials = useMemo(
    () =>
      userName
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2) || "P",
    [userName]
  );

  // Close the drawer if the screen grows to desktop
  useEffect(() => {
    if (!isCompact) setDrawerOpen(false);
  }, [isCompact]);

  // ---------------- Handlers ----------------
  const handleDrawerToggle = useCallback(() => setDrawerOpen((p) => !p), []);
  const handleDrawerClose = useCallback(() => setDrawerOpen(false), []);

  const handleNavClick = useCallback(
    (path) => {
      setDrawerOpen(false);
      navigate(path);
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    setAnchorEl(null);
    setDrawerOpen(false);
    try {
      await logout();
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      navigate("/login", { replace: true });
    }
  }, [logout, navigate]);

  const handleMenuOpen = (event) => setAnchorEl(event.currentTarget);
  const handleMenuClose = () => setAnchorEl(null);
  const handleNotificationOpen = (event) => setNotificationAnchor(event.currentTarget);
  const handleNotificationClose = () => setNotificationAnchor(null);

  const goFromMenu = (path) => {
    handleMenuClose();
    navigate(path);
  };

  const handleNotificationClick = (n) => {
    handleNotificationClose();
    const target = n?.link || n?.url;
    if (target) navigate(target);
  };

  const handleMarkAllRead = () => {
    if (typeof markAllAsRead === "function") markAllAsRead();
  };

  // exact match for dashboard, segment match for others
  const isActive = useCallback(
    (path) => {
      const current = location.pathname;
      if (path === DASHBOARD_PATH) return current === path;
      return current === path || current.startsWith(`${path}/`);
    },
    [location.pathname]
  );

  // ==========================================================
  // BRAND / LOGO
  // ==========================================================
  const renderLogo = () => (
    <ButtonBase
      onClick={() => navigate(DASHBOARD_PATH)}
      aria-label="Go to dashboard"
      sx={{ display: "flex", alignItems: "center", gap: 1.25, borderRadius: 2, p: 0.5, textAlign: "left" }}
    >
      <Box
        sx={{
          width: 38,
          height: 38,
          display: "grid",
          placeItems: "center",
          borderRadius: "12px",
          color: "#fff",
          background: BRAND_GRADIENT,
          boxShadow: `0 6px 14px ${alpha(BRAND.primary, 0.35)}`
        }}
      >
        <FlashOnIcon fontSize="small" />
      </Box>
      <Box sx={{ lineHeight: 1 }}>
        <Typography sx={{ fontWeight: 800, fontSize: 18, color: BRAND.dark, letterSpacing: "-0.3px", lineHeight: 1.1 }}>
          Quickks<Box component="span" sx={{ color: "#f97316" }}>.</Box>
        </Typography>
        <Typography sx={{ fontSize: 11, fontWeight: 600, color: BRAND.muted, letterSpacing: "0.6px", textTransform: "uppercase" }}>
          Provider
        </Typography>
      </Box>
    </ButtonBase>
  );

  // ==========================================================
  // DESKTOP NAV (pill group)
  // ==========================================================
  const renderDesktopNav = () => (
    <Box
      component="nav"
      aria-label="Provider navigation"
      sx={{
        display: { xs: "none", lg: "flex" },
        alignItems: "center",
        gap: 0.25,
        p: 0.5,
        borderRadius: "999px",
        bgcolor: BRAND.soft,
        border: `1px solid ${BRAND.border}`
      }}
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.path);

        return (
          <Button
            key={item.path}
            startIcon={<Icon sx={{ fontSize: 18 }} />}
            onClick={() => navigate(item.path)}
            aria-current={active ? "page" : undefined}
            sx={{
              minHeight: 36,
              px: 1.75,
              py: 0.5,
              borderRadius: "999px",
              textTransform: "none",
              whiteSpace: "nowrap",
              fontSize: 14,
              fontWeight: active ? 700 : 600,
              color: active ? BRAND.primary : BRAND.muted,
              bgcolor: active ? "#fff" : "transparent",
              boxShadow: active ? "0 1px 4px rgba(15,23,42,0.14)" : "none",
              transition: "all .2s ease",
              "&:hover": {
                bgcolor: active ? "#fff" : alpha(BRAND.primary, 0.08),
                color: BRAND.primary
              }
            }}
          >
            {item.label}
          </Button>
        );
      })}
    </Box>
  );

  // ==========================================================
  // MOBILE / TABLET DRAWER
  // ==========================================================
  const renderDrawerContent = () => (
    <Box
      role="presentation"
      sx={{ width: { xs: "min(86vw, 320px)", sm: 320 }, height: "100%", display: "flex", flexDirection: "column", bgcolor: "#fff" }}
    >
      {/* Gradient header */}
      <Box
        sx={{
          position: "relative",
          overflow: "hidden",
          p: 2.5,
          pt: 3,
          color: "#fff",
          background: `linear-gradient(135deg, ${BRAND.dark} 0%, ${BRAND.primary} 100%)`,
          "&::after": {
            content: '""',
            position: "absolute",
            right: -40,
            top: -40,
            width: 150,
            height: 150,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.08)"
          }
        }}
      >
        <IconButton
          onClick={handleDrawerClose}
          aria-label="Close menu"
          size="small"
          sx={{ position: "absolute", top: 10, right: 10, color: "#fff", bgcolor: "rgba(255,255,255,0.15)", zIndex: 1, "&:hover": { bgcolor: "rgba(255,255,255,0.25)" } }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>

        <Box sx={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 1.75 }}>
          <Avatar
            src={userAvatar}
            alt={userName}
            sx={{ width: 56, height: 56, fontWeight: 800, bgcolor: "rgba(255,255,255,0.2)", border: "2px solid rgba(255,255,255,0.8)" }}
          >
            {userInitials}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 800, fontSize: 17 }}>{userName}</Typography>
            <Typography noWrap sx={{ fontSize: 12.5, opacity: 0.85 }}>{userEmail}</Typography>
            <Chip
              label="Service Provider"
              size="small"
              sx={{ mt: 0.75, height: 20, fontSize: 11, fontWeight: 700, color: "#fff", bgcolor: "rgba(255,255,255,0.18)" }}
            />
          </Box>
        </Box>
      </Box>

      {/* Navigation */}
      <List sx={{ flex: 1, px: 1.5, py: 2, overflowY: "auto" }}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                onClick={() => handleNavClick(item.path)}
                aria-current={active ? "page" : undefined}
                sx={{
                  borderRadius: "12px",
                  px: 2,
                  py: 1.1,
                  bgcolor: active ? alpha(BRAND.primary, 0.1) : "transparent",
                  "&:hover": { bgcolor: active ? alpha(BRAND.primary, 0.14) : BRAND.soft }
                }}
              >
                <ListItemIcon sx={{ minWidth: 40, color: active ? BRAND.primary : BRAND.muted }}>
                  <Icon />
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{ fontWeight: active ? 700 : 600, color: active ? BRAND.primary : BRAND.dark, fontSize: 15 }}
                />
                {active && <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: BRAND.primary }} />}
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      {/* Footer */}
      <Box sx={{ p: 1.5, borderTop: `1px solid ${BRAND.border}` }}>
        <ListItemButton onClick={() => handleNavClick(SETTINGS_PATH)} sx={{ borderRadius: "12px", mb: 0.5 }}>
          <ListItemIcon sx={{ minWidth: 40, color: BRAND.muted }}><SettingsIcon /></ListItemIcon>
          <ListItemText primary="Settings" primaryTypographyProps={{ fontWeight: 600, fontSize: 15 }} />
        </ListItemButton>
        <ListItemButton onClick={() => handleNavClick(HELP_PATH)} sx={{ borderRadius: "12px", mb: 0.5 }}>
          <ListItemIcon sx={{ minWidth: 40, color: BRAND.muted }}><HelpIcon /></ListItemIcon>
          <ListItemText primary="Help & Support" primaryTypographyProps={{ fontWeight: 600, fontSize: 15 }} />
        </ListItemButton>
        <ListItemButton
          onClick={handleLogout}
          sx={{ borderRadius: "12px", color: "#dc2626", "&:hover": { bgcolor: "#fee2e2" } }}
        >
          <ListItemIcon sx={{ minWidth: 40, color: "inherit" }}><LogoutIcon /></ListItemIcon>
          <ListItemText primary="Logout" primaryTypographyProps={{ fontWeight: 700, fontSize: 15 }} />
        </ListItemButton>
      </Box>
    </Box>
  );

  // ==========================================================
  // RENDER
  // ==========================================================
  const hasNotifications = Array.isArray(notifications) && notifications.length > 0;

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          color: BRAND.dark,
          bgcolor: alpha("#ffffff", scrolled ? 0.92 : 0.8),
          backdropFilter: "saturate(180%) blur(14px)",
          WebkitBackdropFilter: "saturate(180%) blur(14px)",
          borderBottom: `1px solid ${scrolled ? BRAND.border : "transparent"}`,
          boxShadow: scrolled ? "0 8px 24px rgba(15,23,42,0.06)" : "none",
          transition: "all .25s ease",
          zIndex: theme.zIndex.appBar
        }}
      >
        <Container maxWidth="xl" disableGutters sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
          <Toolbar disableGutters sx={{ minHeight: { xs: 60, md: 68 }, display: "flex", justifyContent: "space-between", gap: 1.5 }}>
            {/* Left */}
            <Box display="flex" alignItems="center" gap={0.5} sx={{ minWidth: 0 }}>
              <IconButton
                edge="start"
                onClick={handleDrawerToggle}
                aria-label="Open navigation menu"
                sx={{ display: { lg: "none" }, color: BRAND.dark, mr: 0.5 }}
              >
                <MenuIcon />
              </IconButton>
              {renderLogo()}
            </Box>

            {/* Center */}
            {renderDesktopNav()}

            {/* Right */}
            <Box display="flex" alignItems="center" gap={1}>
              <Tooltip title="Notifications">
                <IconButton
                  onClick={handleNotificationOpen}
                  aria-label="Notifications"
                  sx={{ color: BRAND.dark, bgcolor: BRAND.soft, border: `1px solid ${BRAND.border}`, "&:hover": { bgcolor: alpha(BRAND.primary, 0.1) } }}
                >
                  <Badge badgeContent={unreadCount} color="error" max={99}>
                    <NotificationsIcon fontSize="small" />
                  </Badge>
                </IconButton>
              </Tooltip>

              <ButtonBase
                onClick={handleMenuOpen}
                aria-label="Account menu"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  pl: 0.5,
                  pr: { xs: 0.5, md: 1.25 },
                  py: 0.5,
                  borderRadius: "999px",
                  bgcolor: "#fff",
                  border: `1px solid ${BRAND.border}`,
                  transition: "box-shadow .2s ease",
                  "&:hover": { boxShadow: "0 4px 14px rgba(15,23,42,0.1)" }
                }}
              >
                <Avatar src={userAvatar} alt={userName} sx={{ width: 34, height: 34, fontSize: 14, fontWeight: 800, background: BRAND_GRADIENT }}>
                  {userInitials}
                </Avatar>
                <Box sx={{ display: { xs: "none", md: "block" }, textAlign: "left", maxWidth: 140 }}>
                  <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.2 }}>{userName}</Typography>
                  <Typography noWrap sx={{ fontSize: 11.5, color: BRAND.muted, lineHeight: 1.2 }}>Provider</Typography>
                </Box>
                <ArrowDownIcon sx={{ display: { xs: "none", md: "block" }, fontSize: 18, color: BRAND.muted }} />
              </ButtonBase>
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      {/* Account menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        PaperProps={{
          sx: { width: 250, mt: 1.25, borderRadius: "16px", border: `1px solid ${BRAND.border}`, boxShadow: "0 16px 40px rgba(15,23,42,0.14)" }
        }}
        MenuListProps={{ sx: { p: 0.75 } }}
      >
        <Box sx={{ p: 1.75, mb: 0.75, borderRadius: "12px", background: `linear-gradient(135deg, ${alpha(BRAND.primary, 0.1)}, ${alpha(BRAND.purple, 0.1)})` }}>
          <Box display="flex" alignItems="center" gap={1.25}>
            <Avatar src={userAvatar} alt={userName} sx={{ width: 40, height: 40, fontWeight: 800, background: BRAND_GRADIENT }}>
              {userInitials}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 800, fontSize: 14.5 }}>{userName}</Typography>
              <Typography noWrap sx={{ fontSize: 12, color: BRAND.muted }}>{userEmail}</Typography>
            </Box>
          </Box>
        </Box>
        <MenuItem onClick={() => goFromMenu(PROFILE_PATH)} sx={{ borderRadius: "10px", py: 1 }}>
          <AccountCircleIcon fontSize="small" sx={{ mr: 1.5, color: BRAND.muted }} /> Profile
        </MenuItem>
        <MenuItem onClick={() => goFromMenu(SETTINGS_PATH)} sx={{ borderRadius: "10px", py: 1 }}>
          <SettingsIcon fontSize="small" sx={{ mr: 1.5, color: BRAND.muted }} /> Settings
        </MenuItem>
        <MenuItem onClick={() => goFromMenu(HELP_PATH)} sx={{ borderRadius: "10px", py: 1 }}>
          <HelpIcon fontSize="small" sx={{ mr: 1.5, color: BRAND.muted }} /> Help & Support
        </MenuItem>
        <Divider sx={{ my: 0.75 }} />
        <MenuItem onClick={handleLogout} sx={{ borderRadius: "10px", py: 1, color: "#dc2626", fontWeight: 700, "&:hover": { bgcolor: "#fee2e2" } }}>
          <LogoutIcon fontSize="small" sx={{ mr: 1.5 }} /> Logout
        </MenuItem>
      </Menu>

      {/* Notifications panel */}
      <Menu
        anchorEl={notificationAnchor}
        open={Boolean(notificationAnchor)}
        onClose={handleNotificationClose}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        PaperProps={{
          sx: {
            width: { xs: "min(92vw, 360px)", sm: 360 },
            maxHeight: 440,
            mt: 1.25,
            borderRadius: "16px",
            border: `1px solid ${BRAND.border}`,
            boxShadow: "0 16px 40px rgba(15,23,42,0.14)"
          }
        }}
        MenuListProps={{ sx: { p: 0 } }}
      >
        <Box sx={{ px: 2, py: 1.5, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${BRAND.border}` }}>
          <Typography sx={{ fontWeight: 800, fontSize: 16 }}>
            Notifications{unreadCount > 0 && (
              <Chip label={unreadCount} size="small" color="error" sx={{ ml: 1, height: 20, fontWeight: 700 }} />
            )}
          </Typography>
          {typeof markAllAsRead === "function" && unreadCount > 0 && (
            <Button size="small" onClick={handleMarkAllRead} sx={{ textTransform: "none", fontWeight: 700 }}>
              Mark all read
            </Button>
          )}
        </Box>

        {hasNotifications ? (
          notifications.slice(0, 10).map((n, idx) => (
            <MenuItem
              key={n.id ?? idx}
              onClick={() => handleNotificationClick(n)}
              sx={{
                whiteSpace: "normal",
                alignItems: "flex-start",
                gap: 1.5,
                px: 2,
                py: 1.5,
                bgcolor: n.read ? "transparent" : alpha(BRAND.primary, 0.05),
                borderBottom: `1px solid ${BRAND.soft}`
              }}
            >
              <Box
                sx={{
                  mt: 0.25,
                  width: 34,
                  height: 34,
                  flexShrink: 0,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: "10px",
                  color: BRAND.primary,
                  bgcolor: alpha(BRAND.primary, 0.1)
                }}
              >
                <NotificationsIcon sx={{ fontSize: 18 }} />
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontSize: 14, fontWeight: n.read ? 600 : 800 }}>
                  {n.title || "Notification"}
                </Typography>
                {n.message && (
                  <Typography sx={{ fontSize: 12.5, color: BRAND.muted, mt: 0.25 }}>
                    {n.message}
                  </Typography>
                )}
                {timeAgo(n.createdAt || n.timestamp) && (
                  <Typography sx={{ fontSize: 11.5, color: "#94a3b8", mt: 0.5 }}>
                    {timeAgo(n.createdAt || n.timestamp)}
                  </Typography>
                )}
              </Box>
              {!n.read && <Box sx={{ width: 8, height: 8, mt: 1, borderRadius: "50%", bgcolor: BRAND.primary, flexShrink: 0 }} />}
            </MenuItem>
          ))
        ) : (
          <Box sx={{ py: 5, px: 2, textAlign: "center" }}>
            <Box sx={{ width: 56, height: 56, mx: "auto", mb: 1.5, display: "grid", placeItems: "center", borderRadius: "50%", bgcolor: BRAND.soft, color: BRAND.muted }}>
              <NotificationsNoneIcon />
            </Box>
            <Typography sx={{ fontWeight: 700 }}>You're all caught up</Typography>
            <Typography variant="body2" sx={{ color: BRAND.muted }}>No new notifications</Typography>
          </Box>
        )}
      </Menu>

      {/* Drawer for mobile / tablet */}
      {isCompact && (
        <Drawer
          anchor="left"
          open={drawerOpen}
          onClose={handleDrawerClose}
          ModalProps={{ keepMounted: true }}
          PaperProps={{ sx: { borderTopRightRadius: 24, borderBottomRightRadius: 24, overflow: "hidden" } }}
        >
          {renderDrawerContent()}
        </Drawer>
      )}
    </>
  );
};

export default React.memo(ProviderNavbar);
