// src/pages/Admin/UsersPage.jsx
// Updated version: preserves the existing fields, UI, filters and features.
// Fixes request races, status mapping, stale selected-user data and export handling.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Box, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, Chip, IconButton, Button, TextField,
  InputAdornment, Menu, MenuItem, Dialog, DialogTitle, DialogContent,
  DialogContentText, DialogActions, Typography, CircularProgress, Tooltip,
  Avatar, Stack, FormControl, InputLabel, Select, Grid, Card, CardContent,
  LinearProgress, Alert, Snackbar, Switch, FormControlLabel, Skeleton,
  Accordion, AccordionSummary, AccordionDetails, useMediaQuery, useTheme
} from "@mui/material";
import {
  Search as SearchIcon, Refresh as RefreshIcon, MoreVert as MoreVertIcon,
  Edit as EditIcon, Delete as DeleteIcon, Block as BlockIcon,
  CheckCircle as CheckCircleIcon, Visibility as VisibilityIcon,
  PersonAdd as PersonAddIcon, Email as EmailIcon, Phone as PhoneIcon,
  AdminPanelSettings as AdminPanelSettingsIcon, Person as PersonIcon,
  Business as BusinessIcon, CalendarToday as CalendarTodayIcon,
  TrendingUp as TrendingUpIcon, TrendingDown as TrendingDownIcon,
  Close as CloseIcon, Clear as ClearIcon, Verified as VerifiedIcon,
  Pending as PendingIcon, Warning as WarningIcon,
  CloudDownload as CloudDownloadIcon, ExpandMore as ExpandMoreIcon,
  People as PeopleIcon
} from "@mui/icons-material";
import { format, formatDistanceToNow } from "date-fns";
import { useAuth } from "../../contexts/AuthContext";
import { adminService } from "../../api/api";
import { motion, AnimatePresence } from "framer-motion";

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100];
const DEBOUNCE_DELAY = 500;
const AUTO_REFRESH_INTERVAL = 30000;

const USER_ROLES = {
  ADMIN: { label: "Admin", color: "error", icon: AdminPanelSettingsIcon },
  PROVIDER: { label: "Provider", color: "primary", icon: BusinessIcon },
  CUSTOMER: { label: "Customer", color: "success", icon: PersonIcon },
  SUPER_ADMIN: { label: "Super Admin", color: "secondary", icon: AdminPanelSettingsIcon }
};

const USER_STATUS = {
  ACTIVE: { label: "Active", color: "success", icon: VerifiedIcon },
  SUSPENDED: { label: "Suspended", color: "error", icon: WarningIcon },
  PENDING: { label: "Pending", color: "warning", icon: PendingIcon },
  DELETED: { label: "Deleted", color: "default", icon: CloseIcon },
  INACTIVE: { label: "Inactive", color: "default", icon: PersonIcon }
};

const getUserId = (user) => user?.id ?? user?.userId ?? null;
const getUserName = (user) => user?.fullName || user?.name || "Unknown User";

// Supports both existing `enabled` DTOs and entity-style `isActive` fields.
const isUserEnabled = (user) => {
  if (typeof user?.enabled === "boolean") return user.enabled;
  if (typeof user?.isActive === "boolean") return user.isActive;
  return true;
};

const getStatusConfig = (user) => {
  if (user?.deleted) return USER_STATUS.DELETED;
  if (user?.status === "PENDING") return USER_STATUS.PENDING;
  if (user?.enabled === false || user?.isActive === false) {
    return user?.enabled === false ? USER_STATUS.SUSPENDED : USER_STATUS.INACTIVE;
  }
  return USER_STATUS.ACTIVE;
};

const getRoleConfig = (role) =>
  USER_ROLES[String(role || "").toUpperCase()] || USER_ROLES.CUSTOMER;

const formatDate = (value) => {
  if (!value) return "N/A";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "N/A" : format(date, "MMM dd, yyyy");
};

const formatDateTime = (value) => {
  if (!value) return "N/A";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "N/A" : format(date, "MMM dd, yyyy HH:mm");
};

const getRelativeTime = (value) => {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Never" : formatDistanceToNow(date, { addSuffix: true });
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.response?.data?.error || error?.message || fallback;

const extractUsers = (response) => {
  const payload = response?.data ?? response;
  if (Array.isArray(payload)) return { users: payload, total: payload.length };
  if (Array.isArray(payload?.content)) {
    return {
      users: payload.content,
      total: Number(payload.totalElements ?? payload.total ?? payload.content.length)
    };
  }
  if (Array.isArray(payload?.data)) {
    return {
      users: payload.data,
      total: Number(payload.totalElements ?? payload.total ?? payload.data.length)
    };
  }
  if (Array.isArray(payload?.users)) {
    return {
      users: payload.users,
      total: Number(payload.totalElements ?? payload.total ?? payload.users.length)
    };
  }
  return { users: [], total: 0 };
};

const StatCard = ({ title, value, icon, color, trend, onClick, loading }) => (
  <motion.div whileHover={{ y: -4 }} transition={{ duration: 0.2 }}>
    <Card
      sx={{
        height: "100%",
        cursor: onClick ? "pointer" : "default",
        transition: "all 0.2s",
        "&:hover": onClick ? { boxShadow: 6 } : {}
      }}
      onClick={onClick}
    >
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
              {title}
            </Typography>
            {loading ? <Skeleton width={60} height={40} /> : (
              <Typography variant="h4" fontWeight="bold">
                {Number(value || 0).toLocaleString()}
              </Typography>
            )}
            {trend !== undefined && trend !== null && !loading && (
              <Box display="flex" alignItems="center" gap={0.5} mt={0.5}>
                {trend >= 0
                  ? <TrendingUpIcon sx={{ fontSize: 12, color: "success.main" }} />
                  : <TrendingDownIcon sx={{ fontSize: 12, color: "error.main" }} />}
                <Typography variant="caption" color={trend >= 0 ? "success.main" : "error.main"}>
                  {Math.abs(trend)}% from last month
                </Typography>
              </Box>
            )}
          </Box>
          <Avatar sx={{ bgcolor: `${color}.100`, color: `${color}.main` }}>{icon}</Avatar>
        </Box>
      </CardContent>
    </Card>
  </motion.div>
);

const UserDetailsModal = ({
  user, open, onClose, onEdit, onToggleStatus, onDelete, updating
}) => {
  if (!user) return null;

  const userId = getUserId(user);
  const fullName = getUserName(user);
  const roleConfig = getRoleConfig(user.role);
  const statusConfig = getStatusConfig(user);
  const StatusIcon = statusConfig.icon;
  const RoleIcon = roleConfig.icon;
  const enabled = isUserEnabled(user);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">User Details</Typography>
          <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
        </Box>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={3}>
          <Grid item xs={12} display="flex" justifyContent="center">
            <Box textAlign="center">
              <Avatar sx={{ width: 100, height: 100, bgcolor: "primary.main", fontSize: 40, mb: 2 }}>
                {fullName.charAt(0).toUpperCase()}
              </Avatar>
              <Typography variant="h6" gutterBottom>{fullName}</Typography>
              <Stack direction="row" spacing={1} justifyContent="center">
                <Chip icon={<StatusIcon />} label={statusConfig.label} color={statusConfig.color} size="small" />
                <Chip icon={<RoleIcon />} label={user.role || "CUSTOMER"} color={roleConfig.color} size="small" variant="outlined" />
              </Stack>
            </Box>
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" color="primary" gutterBottom>Basic Information</Typography>
            <Stack spacing={1.5}>
              <Typography variant="body2"><PersonIcon fontSize="small" /> <strong>Name:</strong> {fullName}</Typography>
              <Typography variant="body2"><EmailIcon fontSize="small" /> <strong>Email:</strong> {user.email || "N/A"}</Typography>
              <Typography variant="body2"><PhoneIcon fontSize="small" /> <strong>Phone:</strong> {user.phone || user.mobile || "N/A"}</Typography>
              <Typography variant="body2"><RoleIcon fontSize="small" /> <strong>Role:</strong> {user.role || "CUSTOMER"}</Typography>
              <Typography variant="body2"><PeopleIcon fontSize="small" /> <strong>User ID:</strong> {userId ?? "N/A"}</Typography>
            </Stack>
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" color="primary" gutterBottom>Account Information</Typography>
            <Stack spacing={1.5}>
              <Typography variant="body2"><CalendarTodayIcon fontSize="small" /> <strong>Joined:</strong> {formatDateTime(user.createdAt)}</Typography>
              {user.lastLoginAt && <Typography variant="body2"><CalendarTodayIcon fontSize="small" /> <strong>Last Login:</strong> {getRelativeTime(user.lastLoginAt)}</Typography>}
              {user.lastActivityAt && <Typography variant="body2"><CalendarTodayIcon fontSize="small" /> <strong>Last Activity:</strong> {getRelativeTime(user.lastActivityAt)}</Typography>}
              {user.deleted && user.deletedAt && <Typography variant="body2" color="error"><CloseIcon fontSize="small" /> <strong>Deleted:</strong> {formatDateTime(user.deletedAt)}</Typography>}
              {user.isVerified !== undefined && <Typography variant="body2"><VerifiedIcon fontSize="small" /> <strong>Verified:</strong> {user.isVerified ? "Yes" : "No"}</Typography>}
              {user.isEmailVerified !== undefined && <Typography variant="body2"><VerifiedIcon fontSize="small" /> <strong>Email Verified:</strong> {user.isEmailVerified ? "Yes" : "No"}</Typography>}
            </Stack>
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {!user.deleted && (
          <>
            <Button onClick={() => onEdit(user)} variant="outlined" startIcon={<EditIcon />}>Edit User</Button>
            <Button
              onClick={() => onToggleStatus(userId, enabled)}
              variant="contained"
              color={enabled ? "warning" : "success"}
              startIcon={enabled ? <BlockIcon /> : <CheckCircleIcon />}
              disabled={updating || !userId}
            >
              {enabled ? "Suspend" : "Activate"}
            </Button>
          </>
        )}
        <Button
          onClick={() => onDelete(userId)}
          variant="contained"
          color="error"
          startIcon={<DeleteIcon />}
          disabled={updating || user.deleted || !userId}
        >
          {user.deleted ? "Deleted" : "Delete"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const EditUserModal = ({ user, open, onClose, onSave, saving }) => {
  const [formData, setFormData] = useState({
    fullName: "", email: "", phone: "", role: "CUSTOMER", enabled: true, isVerified: false
  });

  useEffect(() => {
    if (!user) return;
    setFormData({
      fullName: user.fullName || user.name || "",
      email: user.email || "",
      phone: user.phone || user.mobile || "",
      role: user.role || "CUSTOMER",
      enabled: isUserEnabled(user),
      isVerified: user.isVerified ?? false
    });
  }, [user]);

  const handleChange = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setFormData((previous) => ({ ...previous, [field]: value }));
  };

  const handleSubmit = () => {
    const userId = getUserId(user);
    if (userId) onSave(userId, formData);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Edit User</Typography>
          <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 2 }}>
          <TextField label="Full Name" value={formData.fullName} onChange={handleChange("fullName")} fullWidth required />
          <TextField label="Email" type="email" value={formData.email} onChange={handleChange("email")} fullWidth required />
          <TextField label="Phone Number" value={formData.phone} onChange={handleChange("phone")} fullWidth />
          <FormControl fullWidth>
            <InputLabel>Role</InputLabel>
            <Select value={formData.role} onChange={handleChange("role")} label="Role">
              <MenuItem value="CUSTOMER">Customer</MenuItem>
              <MenuItem value="PROVIDER">Provider</MenuItem>
              <MenuItem value="ADMIN">Admin</MenuItem>
              <MenuItem value="SUPER_ADMIN">Super Admin</MenuItem>
            </Select>
          </FormControl>
          <FormControlLabel control={<Switch checked={formData.enabled} onChange={handleChange("enabled")} />} label="Account Active" />
          <FormControlLabel control={<Switch checked={formData.isVerified} onChange={handleChange("isVerified")} />} label="Email Verified" />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={saving || !getUserId(user)}>
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const DebugSection = ({ apiResponse, usersCount, error }) => {
  const [expanded, setExpanded] = useState(false);
  if (!apiResponse && !error) return null;

  return (
    <Accordion expanded={expanded} onChange={(_, value) => setExpanded(value)} sx={{ mb: 3 }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle2" color="warning.main">
          🔍 Debug Information {usersCount > 0 ? `(Users: ${usersCount})` : "(No Users Found)"}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Box sx={{ bgcolor: "#1e1e2f", color: "#fff", p: 2, borderRadius: 1, overflow: "auto", maxHeight: 400 }}>
          <Typography variant="caption" component="pre" sx={{ fontSize: 11, whiteSpace: "pre-wrap" }}>
            {JSON.stringify({
              timestamp: new Date().toISOString(),
              usersCount,
              hasError: !!error,
              errorMessage: error,
              responseStructure: apiResponse ? Object.keys(apiResponse) : "No response",
              totalElements: apiResponse?.totalElements ?? "Unknown",
              totalPages: apiResponse?.totalPages ?? "Unknown"
            }, null, 2)}
          </Typography>
        </Box>
      </AccordionDetails>
    </Accordion>
  );
};

export default function UsersPage() {
  const { addNotification } = useAuth();
  const theme = useTheme();
  useMediaQuery(theme.breakpoints.down("sm")); // Keep responsive breakpoint subscription.

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedUser, setSelectedUser] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [actionMenuAnchor, setActionMenuAnchor] = useState(null);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const [exportAnchor, setExportAnchor] = useState(null);
  const [apiResponse, setApiResponse] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [stats, setStats] = useState({
    total: 0, admins: 0, providers: 0, customers: 0,
    active: 0, suspended: 0, newThisMonth: 0, verified: 0
  });

  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);
  const autoRefreshTimerRef = useRef(null);
  const searchTimeoutRef = useRef(null);
  const loadUsersRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm.trim());
      setPage(0);
    }, DEBOUNCE_DELAY);
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchTerm]);

  const loadUsers = useCallback(async (showLoading = true) => {
    const requestId = ++requestIdRef.current;
    if (showLoading) setLoading(true);
    setError(null);

    try {
      const params = {
        search: debouncedSearchTerm || undefined,
        role: roleFilter !== "all" ? roleFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        page, size, sortBy: "createdAt", sortDir: "desc"
      };

      if (typeof adminService.getAllUsers !== "function") {
        throw new Error("adminService.getAllUsers is not available");
      }

      const response = await adminService.getAllUsers(params);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      const result = extractUsers(response);
      setApiResponse(response);
      setUsers(result.users);
      setTotalElements(result.total);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      const message = getErrorMessage(err, "Failed to load users");
      setError(message);
      setSnackbar({ open: true, message, severity: "error" });
      addNotification?.({ type: "error", title: "Loading Failed", message });
    } finally {
      // Only the latest request may change the loading indicator.
      if (mountedRef.current && requestId === requestIdRef.current) setLoading(false);
    }
  }, [page, size, debouncedSearchTerm, roleFilter, statusFilter, addNotification]);

  loadUsersRef.current = loadUsers;

  const loadStats = useCallback(async () => {
    try {
      if (typeof adminService.getUserStatistics !== "function") return;
      const response = await adminService.getUserStatistics();
      const statsData = response?.data ?? response;
      if (!statsData || !mountedRef.current) return;

      setStats({
        total: statsData.totalUsers ?? statsData.total ?? 0,
        admins: statsData.admins ?? statsData.adminCount ?? 0,
        providers: statsData.providers ?? statsData.providerCount ?? 0,
        customers: statsData.customers ?? statsData.customerCount ?? 0,
        active: statsData.activeUsers ?? statsData.active ?? 0,
        suspended: statsData.inactiveUsers ?? statsData.suspended ?? 0,
        newThisMonth: statsData.newUsersThisMonth ?? statsData.newThisMonth ?? 0,
        verified: statsData.verifiedUsers ?? statsData.verified ?? 0
      });
    } catch (err) {
      console.warn("Could not load user statistics:", getErrorMessage(err, "Statistics unavailable"));
    }
  }, []);

  useEffect(() => {
    loadUsers(true);
  }, [loadUsers]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (!autoRefresh) {
      if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current);
      return undefined;
    }
    autoRefreshTimerRef.current = setInterval(() => {
      loadUsersRef.current?.(false);
      loadStats();
    }, AUTO_REFRESH_INTERVAL);
    return () => {
      if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current);
    };
  }, [autoRefresh, loadStats]);

  const handleToggleStatus = async (userId, currentStatus) => {
    if (!userId || updating) return;
    const previousUsers = users;
    const nextStatus = !Boolean(currentStatus);

    setUpdating(true);
    setUsers((previous) => previous.map((item) =>
      getUserId(item) === userId
        ? { ...item, enabled: nextStatus, isActive: nextStatus }
        : item
    ));
    setSelectedUser((previous) => previous && getUserId(previous) === userId
      ? { ...previous, enabled: nextStatus, isActive: nextStatus }
      : previous);

    try {
      if (typeof adminService.toggleUserStatus === "function") {
        await adminService.toggleUserStatus(userId);
      } else if (typeof adminService.updateUser === "function") {
        await adminService.updateUser(userId, { enabled: nextStatus });
      } else {
        throw new Error("No method available to toggle user status");
      }

      const action = currentStatus ? "suspended" : "activated";
      setSnackbar({ open: true, message: `User ${action} successfully`, severity: "success" });
      addNotification?.({ type: "success", title: "Status Updated", message: `User ${action} successfully` });
      await Promise.all([loadStats(), loadUsers(false)]);
    } catch (err) {
      setUsers(previousUsers);
      setSelectedUser((previous) => previous && getUserId(previous) === userId
        ? previousUsers.find((item) => getUserId(item) === userId) || previous
        : previous);
      const message = getErrorMessage(err, "Failed to update user status");
      setSnackbar({ open: true, message, severity: "error" });
      addNotification?.({ type: "error", title: "Update Failed", message });
    } finally {
      setUpdating(false);
      setActionMenuAnchor(null);
    }
  };

  const handleUpdateUser = async (userId, userData) => {
    if (!userId || updating) return;
    setUpdating(true);
    try {
      if (typeof adminService.updateUser !== "function") {
        throw new Error("adminService.updateUser is not available");
      }
      await adminService.updateUser(userId, userData);
      setSnackbar({ open: true, message: "User updated successfully", severity: "success" });
      addNotification?.({ type: "success", title: "User Updated", message: "User information has been updated" });
      setEditModalOpen(false);
      setSelectedUser(null);
      await Promise.all([loadUsers(true), loadStats()]);
    } catch (err) {
      const message = getErrorMessage(err, "Failed to update user");
      setSnackbar({ open: true, message, severity: "error" });
      addNotification?.({ type: "error", title: "Update Failed", message });
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete || updating) return;
    setUpdating(true);
    try {
      if (typeof adminService.deleteUser !== "function") {
        throw new Error("adminService.deleteUser is not available");
      }
      await adminService.deleteUser(userToDelete);
      setSnackbar({ open: true, message: "User deleted successfully", severity: "success" });
      addNotification?.({ type: "success", title: "User Deleted", message: "User has been deleted" });
      setDeleteDialogOpen(false);
      setUserToDelete(null);
      setDetailsModalOpen(false);
      setSelectedUser(null);
      await Promise.all([loadUsers(true), loadStats()]);
    } catch (err) {
      const message = getErrorMessage(err, "Failed to delete user");
      setSnackbar({ open: true, message, severity: "error" });
      addNotification?.({ type: "error", title: "Delete Failed", message });
    } finally {
      setUpdating(false);
      setActionMenuAnchor(null);
    }
  };

  const handleExport = async (fileFormat) => {
    setExportAnchor(null);
    try {
      if (typeof adminService.exportUsers !== "function") {
        throw new Error("Export API is not available");
      }

      const response = await adminService.exportUsers({
        search: debouncedSearchTerm,
        role: roleFilter !== "all" ? roleFilter : "",
        status: statusFilter !== "all" ? statusFilter : "",
        format: fileFormat
      });

      const payload = response?.data ?? response;
      if (!payload) throw new Error("The export API returned an empty response");

      const mimeTypes = {
        csv: "text/csv;charset=utf-8;",
        excel: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        pdf: "application/pdf"
      };
      const blob = payload instanceof Blob ? payload : new Blob([payload], { type: mimeTypes[fileFormat] || "application/octet-stream" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      const extension = fileFormat === "excel" ? "xlsx" : fileFormat;
      link.href = url;
      link.download = `users_${new Date().toISOString().split("T")[0]}.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      setSnackbar({ open: true, message: `Users exported as ${fileFormat.toUpperCase()}`, severity: "success" });
    } catch (err) {
      const message = getErrorMessage(err, "Failed to export users");
      setSnackbar({ open: true, message, severity: "error" });
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setDebouncedSearchTerm("");
    setRoleFilter("all");
    setStatusFilter("all");
    setPage(0);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, minHeight: "100vh", bgcolor: "background.default" }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} mb={3}>
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom>User Management</Typography>
          <Typography variant="body2" color="text.secondary">Manage system users, roles, and permissions</Typography>
        </Box>
        <Box display="flex" gap={1} flexWrap="wrap">
          <FormControlLabel
            control={<Switch checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} size="small" />}
            label="Auto-refresh"
            sx={{ mr: 1 }}
          />
          <Button variant="contained" startIcon={<PersonAddIcon />} onClick={() => setSnackbar({
            open: true, message: "Add User is not connected to a form yet.", severity: "info"
          })}>Add User</Button>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={() => loadUsers(true)} disabled={loading}>Refresh</Button>
          <Button variant="outlined" startIcon={<CloudDownloadIcon />} onClick={(event) => setExportAnchor(event.currentTarget)}>Export</Button>
          <Menu anchorEl={exportAnchor} open={Boolean(exportAnchor)} onClose={() => setExportAnchor(null)}>
            <MenuItem onClick={() => handleExport("csv")}>Export as CSV</MenuItem>
            <MenuItem onClick={() => handleExport("excel")}>Export as Excel</MenuItem>
            <MenuItem onClick={() => handleExport("pdf")}>Export as PDF</MenuItem>
          </Menu>
        </Box>
      </Box>

      <DebugSection apiResponse={apiResponse} usersCount={users.length} error={error} />

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" size="small" onClick={() => loadUsers(true)}>Retry</Button>}>
          {error}
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={4} md={2}><StatCard title="Total Users" value={stats.total} icon={<PersonIcon />} color="primary" loading={loading} /></Grid>
        <Grid item xs={6} sm={4} md={2}><StatCard title="Admins" value={stats.admins} icon={<AdminPanelSettingsIcon />} color="error" onClick={() => { setRoleFilter("ADMIN"); setPage(0); }} loading={loading} /></Grid>
        <Grid item xs={6} sm={4} md={2}><StatCard title="Providers" value={stats.providers} icon={<BusinessIcon />} color="primary" onClick={() => { setRoleFilter("PROVIDER"); setPage(0); }} loading={loading} /></Grid>
        <Grid item xs={6} sm={4} md={2}><StatCard title="Customers" value={stats.customers} icon={<PersonIcon />} color="success" onClick={() => { setRoleFilter("CUSTOMER"); setPage(0); }} loading={loading} /></Grid>
        <Grid item xs={6} sm={4} md={2}><StatCard title="Active" value={stats.active} icon={<VerifiedIcon />} color="success" onClick={() => { setStatusFilter("active"); setPage(0); }} loading={loading} /></Grid>
        <Grid item xs={6} sm={4} md={2}><StatCard title="New This Month" value={stats.newThisMonth} icon={<CalendarTodayIcon />} color="info" loading={loading} /></Grid>
      </Grid>

      <Paper sx={{ p: 2, mb: 3, borderRadius: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={4}>
            <TextField
              placeholder="Search by name, email, or ID..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              fullWidth size="small"
              InputProps={{
                startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
                endAdornment: searchTerm ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setSearchTerm("")}><ClearIcon /></IconButton>
                  </InputAdornment>
                ) : null
              }}
            />
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Role</InputLabel>
              <Select value={roleFilter} label="Role" onChange={(event) => { setRoleFilter(event.target.value); setPage(0); }}>
                <MenuItem value="all">All Roles</MenuItem>
                <MenuItem value="ADMIN">Admin</MenuItem>
                <MenuItem value="SUPER_ADMIN">Super Admin</MenuItem>
                <MenuItem value="PROVIDER">Provider</MenuItem>
                <MenuItem value="CUSTOMER">Customer</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select value={statusFilter} label="Status" onChange={(event) => { setStatusFilter(event.target.value); setPage(0); }}>
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="suspended">Suspended</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="deleted">Deleted</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={2}>
            <Button fullWidth variant="outlined" onClick={clearFilters} startIcon={<ClearIcon />}>Clear</Button>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ borderRadius: 2, overflow: "hidden" }}>
        {loading ? (
          <Box p={4}><LinearProgress /><Typography align="center" sx={{ mt: 2 }}>Loading users...</Typography></Box>
        ) : users.length === 0 ? (
          <Box p={6} textAlign="center">
            <PersonIcon sx={{ fontSize: 48, color: "text.secondary", mb: 2 }} />
            <Typography variant="h6" color="text.secondary" gutterBottom>No users found</Typography>
            <Typography variant="body2" color="text.secondary">
              {error ? "There was an error loading users. Check the debug section above." : "Try adjusting your filters or search criteria"}
            </Typography>
            <Button variant="contained" onClick={() => loadUsers(true)} sx={{ mt: 2 }} startIcon={<RefreshIcon />}>Refresh</Button>
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: "grey.50" }}>
                    <TableCell>User</TableCell><TableCell>Contact</TableCell><TableCell>Role</TableCell>
                    <TableCell>Status</TableCell><TableCell>Joined</TableCell><TableCell align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.map((user) => {
                    const userId = getUserId(user);
                    const fullName = getUserName(user);
                    const roleConfig = getRoleConfig(user.role);
                    const statusConfig = getStatusConfig(user);
                    const StatusIcon = statusConfig.icon;
                    const RoleIcon = roleConfig.icon;
                    const enabled = isUserEnabled(user);

                    return (
                      <TableRow key={userId ?? `${user.email}-${fullName}`} hover>
                        <TableCell>
                          <Box display="flex" alignItems="center" gap={2}>
                            <Avatar sx={{ width: 40, height: 40, bgcolor: "primary.main" }}>{fullName.charAt(0).toUpperCase()}</Avatar>
                            <Box>
                              <Typography variant="body2" fontWeight="500">{fullName}</Typography>
                              <Typography variant="caption" color="text.secondary">ID: {userId ?? "N/A"}</Typography>
                            </Box>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Stack spacing={0.5}>
                            <Box display="flex" alignItems="center" gap={1}><EmailIcon fontSize="small" color="action" /><Typography variant="body2">{user.email || "N/A"}</Typography></Box>
                            {(user.phone || user.mobile) && <Box display="flex" alignItems="center" gap={1}><PhoneIcon fontSize="small" color="action" /><Typography variant="caption">{user.phone || user.mobile}</Typography></Box>}
                          </Stack>
                        </TableCell>
                        <TableCell><Chip icon={<RoleIcon />} label={user.role || "CUSTOMER"} size="small" color={roleConfig.color} variant="outlined" /></TableCell>
                        <TableCell><Chip icon={<StatusIcon />} label={statusConfig.label} size="small" color={statusConfig.color} /></TableCell>
                        <TableCell><Typography variant="body2">{formatDate(user.createdAt)}</Typography><Typography variant="caption" color="text.secondary">{getRelativeTime(user.createdAt)}</Typography></TableCell>
                        <TableCell align="center">
                          <Tooltip title="View Details">
                            <IconButton size="small" onClick={() => { setSelectedUser(user); setDetailsModalOpen(true); }}><VisibilityIcon /></IconButton>
                          </Tooltip>
                          <Tooltip title="Actions">
                            <IconButton size="small" onClick={(event) => { setSelectedUserId(userId); setActionMenuAnchor(event.currentTarget); }}><MoreVertIcon /></IconButton>
                          </Tooltip>
                          <Menu
                            anchorEl={actionMenuAnchor}
                            open={Boolean(actionMenuAnchor) && selectedUserId === userId}
                            onClose={() => { setActionMenuAnchor(null); setSelectedUserId(null); }}
                          >
                            <MenuItem onClick={() => { setActionMenuAnchor(null); setSelectedUser(user); setDetailsModalOpen(true); }}>
                              <VisibilityIcon fontSize="small" sx={{ mr: 1 }} /> View Details
                            </MenuItem>
                            {!user.deleted && (
                              <>
                                <MenuItem onClick={() => { setActionMenuAnchor(null); setSelectedUser(user); setEditModalOpen(true); }}>
                                  <EditIcon fontSize="small" sx={{ mr: 1 }} /> Edit User
                                </MenuItem>
                                <MenuItem onClick={() => handleToggleStatus(userId, enabled)} disabled={updating || !userId}>
                                  {enabled
                                    ? <><BlockIcon fontSize="small" sx={{ mr: 1, color: "warning.main" }} /> Suspend</>
                                    : <><CheckCircleIcon fontSize="small" sx={{ mr: 1, color: "success.main" }} /> Activate</>}
                                </MenuItem>
                              </>
                            )}
                            <MenuItem
                              onClick={() => { setUserToDelete(userId); setDeleteDialogOpen(true); setActionMenuAnchor(null); }}
                              sx={{ color: "error.main" }}
                              disabled={user.deleted || !userId}
                            >
                              <DeleteIcon fontSize="small" sx={{ mr: 1 }} /> {user.deleted ? "Deleted" : "Delete"}
                            </MenuItem>
                          </Menu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div" count={totalElements} page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              rowsPerPage={size}
              onRowsPerPageChange={(event) => { setSize(parseInt(event.target.value, 10)); setPage(0); }}
              rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
              labelRowsPerPage="Users per page:"
              labelDisplayedRows={({ from, to, count }) => `${from}-${to} of ${count}`}
            />
          </>
        )}
      </Paper>

      <UserDetailsModal
        user={selectedUser}
        open={detailsModalOpen}
        onClose={() => { setDetailsModalOpen(false); setSelectedUser(null); }}
        onEdit={(user) => { setDetailsModalOpen(false); setSelectedUser(user); setEditModalOpen(true); }}
        onToggleStatus={handleToggleStatus}
        onDelete={(userId) => { setDetailsModalOpen(false); setUserToDelete(userId); setDeleteDialogOpen(true); }}
        updating={updating}
      />

      <EditUserModal
        user={selectedUser}
        open={editModalOpen}
        onClose={() => { setEditModalOpen(false); setSelectedUser(null); }}
        onSave={handleUpdateUser}
        saving={updating}
      />

      <Dialog open={deleteDialogOpen} onClose={() => !updating && setDeleteDialogOpen(false)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to permanently delete this user? This action cannot be undone and will remove all associated data including bookings, reviews, and activity logs.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDeleteDialogOpen(false); setUserToDelete(null); }} disabled={updating}>Cancel</Button>
          <Button onClick={handleDeleteUser} variant="contained" color="error" disabled={updating}>
            {updating ? <CircularProgress size={24} /> : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar((previous) => ({ ...previous, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar((previous) => ({ ...previous, open: false }))}>
          {snackbar.message}
        </Alert>
      </Snackbar>

      <AnimatePresence>
        {updating && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{
              position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.35)",
              display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999
            }}
          >
            <CircularProgress />
          </motion.div>
        )}
      </AnimatePresence>
    </Box>
  );
}
