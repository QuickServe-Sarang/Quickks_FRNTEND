// src/components/Provider/ProviderNavbar.jsx
import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Button,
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
  useMediaQuery,
  useTheme,
  Chip
} from "@mui/material";
import {
  Menu as MenuIcon,
  Dashboard as DashboardIcon,
  Assignment as AssignmentIcon,
  AccountCircle as AccountCircleIcon,
  Logout as LogoutIcon,
  Settings as SettingsIcon,
  Notifications as NotificationsIcon,
  Help as HelpIcon,
  Work as WorkIcon,
  Payment as PaymentIcon,
  Star as StarIcon,
  DarkMode as DarkModeIcon,
  LightMode as LightModeIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon
} from "@mui/icons-material";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";

// ==========================================================
// CONSTANTS
// ==========================================================
const DASHBOARD_PATH = "/dashboard/provider";
const PROFILE_PATH = "/provider/create-profile"; // same path everywhere (was inconsistent)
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

const DRAWER_WIDTH = 280;
const COLLAPSED_DRAWER_WIDTH = 72;
const APPBAR_HEIGHT = 64;
const THEME_KEY = "quickks-theme";

const getInitialDarkMode = () => {
  try {
    return localStorage.getItem(THEME_KEY) === "dark";
  } catch {
    return false;
  }
};

// ==========================================================
// MAIN COMPONENT
// ==========================================================
const ProviderNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const { user, logout } = useAuth();
  const { unreadCount = 0, notifications = [] } = useNotifications();

  // ---------------- State ----------------
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const [darkMode, setDarkMode] = useState(getInitialDarkMode);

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

  // ---------------- Theme attribute (synced in an effect, persisted) ----------------
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
    try {
      localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light");
    } catch {
      /* storage unavailable */
    }
  }, [darkMode]);

  // Close the mobile drawer if the screen grows to desktop
  useEffect(() => {
    if (!isMobile) setDrawerOpen(false);
  }, [isMobile]);

  // ---------------- Handlers ----------------
  const handleDrawerToggle = useCallback(() => setDrawerOpen((p) => !p), []);
  const handleDrawerClose = useCallback(() => setDrawerOpen(false), []);
  const handleCollapseToggle = useCallback(() => setCollapsed((p) => !p), []);
  const handleThemeToggle = useCallback(() => setDarkMode((p) => !p), []);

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

  // exact match for dashboard, segment match for others (/provider/job won't match /provider/jobs2)
  const isActive = useCallback(
    (path) => {
      const current = location.pathname;
      if (path === DASHBOARD_PATH) return current === path;
      return current === path || current.startsWith(`${path}/`);
    },
    [location.pathname]
  );

  // ==========================================================
  // DESKTOP TOP NAV
  // ==========================================================
  const renderDesktopNav = () => (
    <Box sx={{ display: { xs: "none", md: "flex" }, alignItems: "center", gap: 1 }}>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.path);

        return (
          <Button
            key={item.path}
            startIcon={<Icon />}
            onClick={() => navigate(item.path)}
            aria-current={active ? "page" : undefined}
            sx={{
              color: active ? "primary.main" : "text.secondary",
              fontWeight: active ? 600 : 400,
              textTransform: "none",
              borderRadius: 2,
              px: 2,
              py: 0.8,
              "&:hover": {
                backgroundColor: active ? "primary.light" : "action.hover",
                color: active ? "primary.dark" : "text.primary"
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
  // DRAWER CONTENT
  // isCollapsed is passed in: the mobile drawer is never collapsed
  // ==========================================================
  const renderFooterItem = ({ label, icon: Icon, onClick, isCollapsed, danger }) => (
    <Tooltip title={isCollapsed ? label : ""} placement="right">
      <ListItemButton
        onClick={onClick}
        sx={{
          borderRadius: 2,
          justifyContent: isCollapsed ? "center" : "flex-start",
          px: isCollapsed ? 1 : 2,
          py: 1,
          mb: 1,
          ...(danger && {
            color: "error.main",
            "&:hover": { backgroundColor: "error.light", color: "error.contrastText" }
          })
        }}
      >
        <ListItemIcon
          sx={{
            minWidth: isCollapsed ? "auto" : 40,
            justifyContent: "center",
            ...(danger && { color: "inherit" })
          }}
        >
          <Icon />
        </ListItemIcon>
        {!isCollapsed && <ListItemText primary={label} />}
      </ListItemButton>
    </Tooltip>
  );

  const renderDrawerContent = (isCollapsed) => (
    <Box
      sx={{
        width: isCollapsed ? COLLAPSED_DRAWER_WIDTH : DRAWER_WIDTH,
        height: "100%",
        display: "flex",
        flexDirection: "column"
      }}
    >
      {/* Header */}
      <Box
        sx={{
          p: isCollapsed ? 2 : 3,
          display: "flex",
          alignItems: "center",
          justifyContent: isCollapsed ? "center" : "space-between",
          borderBottom: 1,
          borderColor: "divider"
        }}
      >
        {!isCollapsed && (
          <Typography variant="h6" fontWeight="bold" color="primary.main">
            Quickks
          </Typography>
        )}
        {!isMobile && (
          <IconButton
            onClick={handleCollapseToggle}
            size="small"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
          </IconButton>
        )}
      </Box>

      {/* User info */}
      {!isCollapsed && user && (
        <Box sx={{ p: 2, display: "flex", alignItems: "center", gap: 2, borderBottom: 1, borderColor: "divider" }}>
          <Avatar src={userAvatar} alt={userName} sx={{ bgcolor: "primary.main", width: 40, height: 40 }}>
            {userInitials}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight="bold" noWrap>
              {userName}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {userEmail}
            </Typography>
            <Chip label="Provider" size="small" color="primary" sx={{ mt: 0.5, height: 20, fontSize: "0.625rem" }} />
          </Box>
        </Box>
      )}

      {/* Navigation */}
      <List sx={{ flex: 1, px: 1, py: 2, overflowY: "auto" }}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
              <Tooltip title={isCollapsed ? item.label : ""} placement="right">
                <ListItemButton
                  selected={active}
                  onClick={() => handleNavClick(item.path)}
                  sx={{
                    borderRadius: 2,
                    justifyContent: isCollapsed ? "center" : "flex-start",
                    px: isCollapsed ? 1 : 2,
                    py: 1,
                    "&.Mui-selected": {
                      backgroundColor: "primary.light",
                      "&:hover": { backgroundColor: "primary.light" }
                    }
                  }}
                >
                  <ListItemIcon sx={{ minWidth: isCollapsed ? "auto" : 40, justifyContent: "center" }}>
                    <Icon sx={{ color: active ? "primary.main" : "inherit" }} />
                  </ListItemIcon>
                  {!isCollapsed && <ListItemText primary={item.label} />}
                </ListItemButton>
              </Tooltip>
            </ListItem>
          );
        })}
      </List>

      {/* Footer */}
      <Box sx={{ p: 2, borderTop: 1, borderColor: "divider" }}>
        {renderFooterItem({ label: "Settings", icon: SettingsIcon, onClick: () => handleNavClick(SETTINGS_PATH), isCollapsed })}
        {renderFooterItem({ label: "Help & Support", icon: HelpIcon, onClick: () => handleNavClick(HELP_PATH), isCollapsed })}
        {renderFooterItem({ label: "Logout", icon: LogoutIcon, onClick: handleLogout, isCollapsed, danger: true })}
      </Box>
    </Box>
  );

  // ==========================================================
  // RENDER
  // ==========================================================
  return (
    <>
      <AppBar
        position="sticky"
        elevation={1}
        sx={{
          bgcolor: "background.paper",
          color: "text.primary",
          borderBottom: 1,
          borderColor: "divider",
          zIndex: theme.zIndex.drawer + 1
        }}
      >
        <Toolbar sx={{ display: "flex", justifyContent: "space-between", minHeight: { xs: 56, sm: APPBAR_HEIGHT } }}>
          {/* Left */}
          <Box display="flex" alignItems="center" gap={1}>
            <IconButton
              edge="start"
              color="inherit"
              onClick={handleDrawerToggle}
              aria-label="Open navigation menu"
              sx={{ display: { md: "none" } }}
            >
              <MenuIcon />
            </IconButton>

            <Typography
              variant="h6"
              component="a"
              onClick={() => navigate(DASHBOARD_PATH)}
              sx={{
                fontWeight: 700,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                backgroundClip: "text",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                cursor: "pointer",
                letterSpacing: "0.5px",
                textDecoration: "none"
              }}
            >
              Quickks Provider
            </Typography>
          </Box>

          {renderDesktopNav()}

          {/* Right */}
          <Box display="flex" alignItems="center" gap={1}>
            <Tooltip title={darkMode ? "Light mode" : "Dark mode"}>
              <IconButton onClick={handleThemeToggle} size="small" aria-label="Toggle theme">
                {darkMode ? <LightModeIcon /> : <DarkModeIcon />}
              </IconButton>
            </Tooltip>

            <Tooltip title="Notifications">
              <IconButton onClick={handleNotificationOpen} size="small" aria-label="Notifications">
                <Badge badgeContent={unreadCount} color="error">
                  <NotificationsIcon />
                </Badge>
              </IconButton>
            </Tooltip>

            <Tooltip title="Account">
              <IconButton onClick={handleMenuOpen} size="small" sx={{ ml: 1 }} aria-label="Account menu">
                <Avatar src={userAvatar} alt={userName} sx={{ width: 32, height: 32, bgcolor: "primary.main" }}>
                  {userInitials}
                </Avatar>
              </IconButton>
            </Tooltip>
          </Box>
        </Toolbar>
      </AppBar>

      {/* User menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        PaperProps={{ sx: { width: 220, mt: 1 } }}
      >
        <Box px={2} py={1.5}>
          <Typography variant="subtitle2" fontWeight="bold">{userName}</Typography>
          <Typography variant="caption" color="text.secondary">{userEmail}</Typography>
          <Box><Chip label="Provider" size="small" color="primary" sx={{ mt: 1, height: 20 }} /></Box>
        </Box>
        <Divider />
        <MenuItem onClick={() => goFromMenu(PROFILE_PATH)}>
          <AccountCircleIcon fontSize="small" sx={{ mr: 1 }} /> Profile
        </MenuItem>
        <MenuItem onClick={() => goFromMenu(SETTINGS_PATH)}>
          <SettingsIcon fontSize="small" sx={{ mr: 1 }} /> Settings
        </MenuItem>
        <MenuItem onClick={() => goFromMenu(HELP_PATH)}>
          <HelpIcon fontSize="small" sx={{ mr: 1 }} /> Help
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout} sx={{ color: "error.main" }}>
          <LogoutIcon fontSize="small" sx={{ mr: 1 }} /> Logout
        </MenuItem>
      </Menu>

      {/* Notifications menu */}
      <Menu
        anchorEl={notificationAnchor}
        open={Boolean(notificationAnchor)}
        onClose={handleNotificationClose}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        PaperProps={{ sx: { width: 320, maxHeight: 400 } }}
      >
        <Box sx={{ p: 2, borderBottom: 1, borderColor: "divider" }}>
          <Typography variant="subtitle1" fontWeight="bold">Notifications</Typography>
        </Box>
        {Array.isArray(notifications) && notifications.length > 0 ? (
          notifications.slice(0, 10).map((n, idx) => (
            <MenuItem key={n.id ?? idx} onClick={handleNotificationClose} sx={{ whiteSpace: "normal" }}>
              <Box>
                <Typography variant="body2" fontWeight={n.read ? 400 : 600}>
                  {n.title || "Notification"}
                </Typography>
                {n.message && (
                  <Typography variant="caption" color="text.secondary">
                    {n.message}
                  </Typography>
                )}
              </Box>
            </MenuItem>
          ))
        ) : (
          <Box sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="body2" color="text.secondary">
              No new notifications
            </Typography>
          </Box>
        )}
      </Menu>

      {/* Mobile drawer (always full width, never collapsed) */}
      {isMobile && (
        <Drawer
          anchor="left"
          open={drawerOpen}
          onClose={handleDrawerClose}
          ModalProps={{ keepMounted: true }}
        >
          {renderDrawerContent(false)}
        </Drawer>
      )}

      {/* Desktop drawer (collapsible) */}
      {!isMobile && (
        <Drawer
          variant="permanent"
          sx={{
            width: collapsed ? COLLAPSED_DRAWER_WIDTH : DRAWER_WIDTH,
            flexShrink: 0,
            "& .MuiDrawer-paper": {
              width: collapsed ? COLLAPSED_DRAWER_WIDTH : DRAWER_WIDTH,
              boxSizing: "border-box",
              top: APPBAR_HEIGHT,
              height: `calc(100% - ${APPBAR_HEIGHT}px)`,
              borderRight: 1,
              borderColor: "divider",
              overflowX: "hidden",
              transition: theme.transitions.create("width", {
                easing: theme.transitions.easing.sharp,
                duration: theme.transitions.duration.enteringScreen
              })
            }
          }}
        >
          {renderDrawerContent(collapsed)}
        </Drawer>
      )}
    </>
  );
};

export default React.memo(ProviderNavbar);
