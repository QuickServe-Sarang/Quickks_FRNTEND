import React, { useState, useEffect, useCallback, useMemo, useRef, useId } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { formatDistanceToNow } from "date-fns";
import { adminService } from "../../api/api";
import LoadingSpinner from "../LoadingSpinner";
import ErrorBoundary from "../ErrorBoundary";
import useAdminDashboardSocket from "../../hooks/useAdminDashboardSocket";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  Box, Stack, Paper, Typography, Button, IconButton, TextField, InputAdornment, Switch,
  FormControlLabel, Checkbox, Avatar, Badge, Chip, Skeleton, Alert, LinearProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Drawer, Dialog,
  DialogTitle, DialogContent, DialogActions, Menu, MenuItem, Tooltip, ToggleButton,
  ToggleButtonGroup, Divider, List, ListItemButton, ListItemIcon, ListItemText,
  useMediaQuery, useTheme,
} from "@mui/material";
import { styled, alpha } from "@mui/material/styles";
import {
  FaUsers, FaClipboardList, FaRupeeSign, FaCog, FaBolt, FaSync, FaShieldAlt, FaBell, FaSearch,
  FaArrowUp, FaArrowDown, FaFileExport, FaTimes, FaUserCheck, FaSignOutAlt, FaStar, FaBars, FaHome,
} from "react-icons/fa";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from "recharts";

/* ============================== Config ============================== */
const ADMIN_ROLES = new Set(["ADMIN", "SUPER_ADMIN"]);
const ALL_PANELS = ["stats", "providers", "revenue", "bookings", "topProviders", "demand", "activities"];
const REVENUE_RANGES = [7, 30, 90];
const INTERVAL_OPTIONS = [15, 30, 60, 120];
const PREF_KEY = "quickks_admin_prefs";
const SIDEBAR_W = 264;

// Theme tokens - change these to restyle the whole dashboard
const COLORS = {
  primary: "#5b4bdb", primaryDark: "#4a3cc4", accent: "#ff7a45", sidebar: "#16132b", ink: "#16132b",
  text: "#3b3a52", muted: "#6b6a80", secondary: "#55546b", bg: "#f5f4fa", border: "#e6e5ef", borderLight: "#efeef6",
  success: "#12a37f", warning: "#f59e0b", danger: "#e5484d", info: "#2f80ed", purple: "#8b5cf6", pink: "#d6409f",
};
const CHART_COLORS = [COLORS.primary, COLORS.accent, COLORS.success, COLORS.info, COLORS.warning, COLORS.purple, COLORS.pink, COLORS.danger];
const STATUS_COLORS = {
  PENDING: COLORS.warning, CONFIRMED: COLORS.info, ASSIGNED: COLORS.info, IN_PROGRESS: COLORS.primary,
  COMPLETED: COLORS.success, CANCELLED: COLORS.danger, REJECTED: COLORS.danger, REFUNDED: COLORS.muted,
};
// FIX: provider status chart la status pramane colour (order pramane nahi)
const PROVIDER_STATUS_COLORS = {
  VERIFIED: COLORS.success, APPROVED: COLORS.success, ACTIVE: COLORS.success,
  PENDING: COLORS.warning,
  REJECTED: COLORS.danger, SUSPENDED: COLORS.danger, BANNED: COLORS.danger,
};

/* ============================== Helpers ============================== */
const isCanceled = (e) => e?.name === "CanceledError" || e?.name === "AbortError" || e?.code === "ERR_CANCELED";
const normalizeRole = (r) => String(r || "").toUpperCase().replace(/^ROLE_/, "");
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const fmtNum = (n) => new Intl.NumberFormat("en-IN").format(Math.round(num(n)));
const fmtINR = (n) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(num(n));
const fmtCompact = (n) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(num(n));
const safeDistance = (value) => {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : formatDistanceToNow(d, { addSuffix: true });
};

// Handles every backend shape (axios, {data}, paginated, {distribution}, {VERIFIED:5}, ...). Never throws, always returns an array.
const ARRAY_KEYS = ["data", "content", "items", "results", "records", "list", "rows", "bookings", "providers", "activities", "distribution", "trend", "series", "chartData", "chart", "points", "values", "dataPoints", "topProviders", "recentBookings", "recentActivities", "serviceDemand", "revenueTrend", "providerDistribution"];
const toArray = (payload, depth = 0) => {
  if (payload == null) return [];
  if (Array.isArray(payload)) return payload;
  if (typeof payload !== "object" || depth > 6) return [];
  for (const k of ARRAY_KEYS) {
    const v = payload[k];
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") {
      const r = toArray(v, depth + 1);
      if (r.length > 0) return r;
    }
  }
  const keys = Object.keys(payload);
  if (keys.length > 0 && keys.every((k) => !isNaN(Number(k)))) return Object.values(payload);
  return [];
};
// {LABEL: count} objects -> [{label, value}]
const objectToEntries = (obj) => {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  const keys = Object.keys(obj);
  if (keys.some((k) => ["totalUsers", "totalProviders", "totalBookings", "totalRevenue", "success", "message"].includes(k))) return null;
  if (keys.length === 0) return [];
  if (!keys.every((k) => { const v = obj[k]; return typeof v === "number" || (typeof v === "string" && !isNaN(Number(v))); })) return null;
  return keys.map((k) => ({ label: k, name: k, value: num(obj[k]), count: num(obj[k]) }));
};
const STAT_KEYS = ["totalUsers", "activeUsers", "newUsersToday", "userGrowthRate", "totalProviders", "pendingProviders", "verifiedProviders", "totalBookings", "activeBookings", "bookingGrowthRate", "totalRevenue", "revenueGrowthRate"];
const normalizeStats = (raw) => {
  let d = raw;
  for (let i = 0; i < 6 && d && typeof d === "object" && !Array.isArray(d) && d.totalUsers == null; i += 1) {
    if (d.data && typeof d.data === "object") d = d.data;
    else if (d.dashboardStats) d = d.dashboardStats;
    else if (d.stats) d = d.stats;
    else break;
  }
  d = d?.dashboardStats || d?.stats || d || {};
  if (Array.isArray(d)) d = d[0] || {};
  return Object.fromEntries(STAT_KEYS.map((k) => [k, num(d[k])]));
};
const labelFromDate = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};
const mapSeries = (raw) => {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const inner = raw.data ?? raw.trend ?? raw.series ?? raw.revenueTrend ?? raw;
    if (inner && typeof inner === "object" && !Array.isArray(inner)) {
      const entries = objectToEntries(inner);
      if (entries) return entries.map((it, i) => ({ name: labelFromDate(it.label) || it.label || `#${i + 1}`, value: num(it.value) }));
    }
  }
  return toArray(raw).map((it, i) => ({
    name: it?.label || it?.name || it?.day || it?.period || (it?.date && labelFromDate(it.date)) || `#${i + 1}`,
    value: num(it?.value ?? it?.amount ?? it?.revenue ?? it?.total ?? it?.count ?? it?.bookings),
  }));
};
const colorByName = (() => {
  const map = new Map();
  return (name) => { const key = name || "Unknown"; if (!map.has(key)) map.set(key, CHART_COLORS[map.size % CHART_COLORS.length]); return map.get(key); };
})();
// FIX: status la fixed colour, nasel tar fallback
const providerColor = (name) => PROVIDER_STATUS_COLORS[String(name || "").toUpperCase()] || colorByName(name);
const mapDistribution = (raw) => {
  const unwrap = (v) => (v && typeof v === "object" ? (v.data ?? v.distribution ?? v.providerDistribution ?? v) : v);
  const candidate = unwrap(raw);
  if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
    const entries = objectToEntries(candidate);
    if (entries) return entries.map((i) => ({ name: i.name, value: num(i.value), color: providerColor(i.name) }));
  }
  return toArray(raw).map((i) => {
    const name = i?.label || i?.name || i?.status || i?.verificationStatus || "Unknown";
    return { name, value: num(i?.count ?? i?.value ?? i?.total), color: i?.color || providerColor(name) };
  });
};
// FIX: _id support (MongoDB)
const mapBookings = (raw) =>
  toArray(raw).map((b, i) => ({
    key: b?.id ?? b?.bookingId ?? b?._id ?? `row-${i}`,
    id: b?.id ?? b?.bookingId ?? b?._id ?? null,
    customer: b?.customerName || b?.customer?.name || b?.customer?.fullName || b?.user?.name || "Unknown",
    service: b?.serviceType || b?.service?.name || b?.serviceName || b?.service || "-",
    amount: num(b?.totalAmount ?? b?.amount ?? b?.price),
    status: String(b?.status || "PENDING").toUpperCase(),
    createdAt: b?.createdAt || b?.bookingDate || b?.timestamp || null,
  }));
// FIX: _id support (MongoDB)
const mapTopProviders = (raw) =>
  toArray(raw).map((p, i) => ({
    key: p?.id ?? p?.providerId ?? p?._id ?? `prov-${i}`,
    id: p?.id ?? p?.providerId ?? p?._id ?? null,
    name: p?.name || p?.fullName || p?.providerName || p?.user?.name || "Provider",
    rating: num(p?.rating ?? p?.averageRating),
    jobs: num(p?.completedBookings ?? p?.totalBookings ?? p?.bookings ?? p?.jobs ?? p?.completedJobs),
    revenue: num(p?.revenue ?? p?.earnings ?? p?.totalEarnings),
  }));
const mapActivities = (raw) =>
  toArray(raw).map((a, i) => ({
    key: a?.id ?? a?._id ?? `act-${i}`,
    text: a?.title || a?.message || a?.description || a?.action || "Activity",
    at: a?.timestamp || a?.createdAt || a?.time || null,
    type: String(a?.type || a?.severity || "info").toLowerCase(),
  }));
const normAlert = (a) => ({
  ...a,
  _key: a?.id ?? `${a?.timestamp || ""}|${a?.title || a?.message || ""}`,
  _color: { error: COLORS.danger, critical: COLORS.danger, warning: COLORS.warning, success: COLORS.success }[String(a?.severity || a?.type || "").toLowerCase()] || COLORS.info,
});
const notImplemented = () => Promise.reject(Object.assign(new Error("not implemented"), { code: "NOT_IMPLEMENTED" }));
const callOptional = (names, ...args) => {
  const fn = names.map((n) => adminService?.[n]).find((f) => typeof f === "function");
  return fn ? fn.apply(adminService, args) : notImplemented();
};
// adminService methods take (signal) or (params, signal) depending on version
const safeCall = (fn, params, signal) => {
  if (typeof fn !== "function") return notImplemented();
  try { return params && Object.keys(params).length ? fn(params, signal) : fn(signal); } catch (e) { return Promise.reject(e); }
};
const PANELS = {
  stats: { fetch: (s) => safeCall(adminService?.getDashboardStats?.bind(adminService), {}, s), map: normalizeStats, isObject: true },
  providers: { fetch: (s) => safeCall(adminService?.getProviderDistribution?.bind(adminService), {}, s), map: mapDistribution },
  revenue: { fetch: (s, p) => safeCall(adminService?.getRevenueTrend?.bind(adminService), { days: p.days }, s), map: mapSeries },
  bookings: { fetch: (s) => safeCall(adminService?.getRecentBookings?.bind(adminService), { limit: 10 }, s), map: mapBookings },
  topProviders: { fetch: (s) => callOptional(["getTopProviders"], { limit: 5 }, s), map: mapTopProviders },
  demand: { fetch: (s) => callOptional(["getServiceDemand"], { days: 30 }, s), map: mapSeries },
  activities: { fetch: (s) => callOptional(["getRecentActivities"], { limit: 10 }, s), map: mapActivities },
};
const EMPTY_DATA = { stats: normalizeStats({}), providers: [], revenue: [], bookings: [], topProviders: [], demand: [], activities: [] };
const INITIAL_STATUS = Object.fromEntries(ALL_PANELS.map((k) => [k, { state: "loading" }]));
const csvCell = (v) => {
  if (typeof v === "number") return String(v);
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
const downloadCsv = (filename, rows) => {
  const body = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${body}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const loadPrefs = () => { try { return JSON.parse(localStorage.getItem(PREF_KEY) || "{}") || {}; } catch { return {}; } };

/* ============================== UI primitives ============================== */
const Card = styled(Paper)(({ theme }) => ({
  background: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 16, padding: 24, boxShadow: "none", minWidth: 0,
  [theme.breakpoints.down("sm")]: { padding: 16, borderRadius: 12 },
}));

const StatCard = React.memo(function StatCard({ title, value, format = "number", icon: Icon, trend, status, color = "primary", onClick, badge, subtitle }) {
  const main = COLORS[color] || COLORS.primary;
  const t = trend == null ? null : num(trend);
  const state = status?.state || "loading";
  const clickable = Boolean(onClick);
  return (
    <Card
      component={clickable ? "button" : "div"} type={clickable ? "button" : undefined} onClick={onClick}
      aria-label={clickable ? `${title}: open details` : undefined}
      sx={{
        width: "100%", height: "100%", textAlign: "left", font: "inherit", display: "block", padding: { xs: 2, sm: 2.5 },
        cursor: clickable ? "pointer" : "default", transition: "border-color .2s, box-shadow .2s",
        "&:hover": clickable ? { borderColor: alpha(main, 0.5), boxShadow: `0 8px 24px ${alpha(main, 0.12)}` } : undefined,
        "&:focus-visible": { outline: `2px solid ${main}`, outlineOffset: 2 },
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography component="div" sx={{ color: COLORS.muted, fontSize: 13, fontWeight: 500 }}>{title}</Typography>
        <Box sx={{ width: 36, height: 36, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: alpha(main, 0.1), color: main }}>
          {Icon && <Icon size={16} />}
        </Box>
      </Stack>
      {state === "loading" ? <Skeleton width="60%" height={44} /> : state === "error" ? (
        <Typography sx={{ mt: 1, fontSize: "1.8rem", fontWeight: 800, color: COLORS.muted }} title="Could not load">-</Typography>
      ) : (
        <Typography sx={{ mt: 1, fontSize: { xs: "1.55rem", sm: "1.8rem" }, fontWeight: 800, color: COLORS.ink, letterSpacing: -0.5, lineHeight: 1.3 }}>
          {format === "currency" ? fmtINR(value) : fmtNum(value)}
        </Typography>
      )}
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5, minHeight: 24 }}>
        {t != null && state === "ready" && (
          <Chip
            icon={t >= 0 ? <FaArrowUp size={9} /> : <FaArrowDown size={9} />} label={`${Math.abs(t).toFixed(1)}%`} size="small"
            sx={{ height: 22, fontSize: 11, fontWeight: 600, bgcolor: alpha(t >= 0 ? COLORS.success : COLORS.danger, 0.1), color: t >= 0 ? COLORS.success : COLORS.danger, "& .MuiChip-icon": { color: "inherit", ml: "6px" } }}
          />
        )}
        {badge && state === "ready" && <Chip label={badge} size="small" sx={{ height: 22, fontSize: 11, fontWeight: 600, bgcolor: alpha(main, 0.1), color: main }} />}
        {subtitle && state === "ready" && <Typography variant="caption" color={COLORS.muted}>{subtitle}</Typography>}
      </Stack>
    </Card>
  );
});

const Panel = React.memo(function Panel({ title, subtitle, actions, status, onRetry, minHeight = 220, children }) {
  const state = status?.state || "loading";
  return (
    <Card component="section" aria-label={title} sx={{ height: "100%" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" useFlexGap flexWrap="wrap" gap={1.5} mb={2.5}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700} color={COLORS.ink}>{title}</Typography>
          {subtitle && <Typography variant="body2" color={COLORS.muted}>{subtitle}</Typography>}
        </Box>
        {actions}
      </Stack>
      {state === "loading" ? <Skeleton variant="rounded" height={minHeight} /> : state === "error" ? (
        <Box sx={{ minHeight, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1.5, textAlign: "center" }}>
          <Typography variant="body2" color={COLORS.secondary}>{status?.error?.httpStatus === 403 ? "You do not have permission to view this." : "This section could not be loaded."}</Typography>
          <Button size="small" variant="outlined" onClick={onRetry} sx={{ textTransform: "none" }}>Try again</Button>
        </Box>
      ) : children}
      {status?.stale && <Typography variant="caption" sx={{ color: COLORS.warning, display: "block", mt: 1 }}>Showing last loaded data. The latest refresh failed.</Typography>}
    </Card>
  );
});

const EmptyState = ({ text, minHeight = 200 }) => (
  <Box sx={{ minHeight, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", px: 2 }}>
    <Typography variant="body2" color={COLORS.muted}>{text}</Typography>
  </Box>
);

const tooltipStyle = { contentStyle: { border: `1px solid ${COLORS.border}`, borderRadius: 10, boxShadow: "0 8px 24px rgba(22,19,43,.08)", fontSize: 13 } };

const MetricChart = React.memo(function MetricChart({ data, type = "area", height = 260, color = COLORS.primary, currency = false }) {
  const gid = useId().replace(/:/g, "");
  const safeData = Array.isArray(data) ? data : [];
  if (!safeData.length) return <EmptyState text="No data for this period" minHeight={height} />;
  const fmt = (v) => (currency ? fmtINR(v) : fmtNum(v));
  const axis = { tick: { fontSize: 12, fill: COLORS.muted }, tickLine: false, axisLine: false };
  return (
    <ResponsiveContainer width="100%" height={height}>
      {type === "area" ? (
        <AreaChart data={safeData} margin={{ left: 0, right: 8, top: 8 }}>
          <defs><linearGradient id={`g-${gid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={color} stopOpacity={0.25} /><stop offset="95%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid strokeDasharray="3 3" stroke={COLORS.borderLight} vertical={false} />
          <XAxis dataKey="name" interval="preserveStartEnd" {...axis} />
          <YAxis tickFormatter={fmtCompact} width={48} {...axis} />
          <RechartsTooltip {...tooltipStyle} formatter={(v) => [fmt(v), "Value"]} />
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2.5} fill={`url(#g-${gid})`} />
        </AreaChart>
      ) : (
        <BarChart data={safeData} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={COLORS.borderLight} vertical={false} />
          <XAxis dataKey="name" interval="preserveStartEnd" {...axis} />
          <YAxis tickFormatter={fmtCompact} width={48} {...axis} />
          <RechartsTooltip {...tooltipStyle} formatter={(v) => [fmt(v), "Value"]} />
          <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} />
        </BarChart>
      )}
    </ResponsiveContainer>
  );
});

const toggleSx = { px: 1.25, py: 0.25, fontSize: 12, textTransform: "none" };

/* ============================== Page ============================== */
export default function AdminDashboard() {
  const { loading: authLoading, isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const prefs = useMemo(loadPrefs, []);
  const [chartType, setChartType] = useState(prefs.chartType === "bar" ? "bar" : "area");
  const [autoRefresh, setAutoRefresh] = useState(prefs.autoRefresh !== false);
  const [refreshSeconds, setRefreshSeconds] = useState(INTERVAL_OPTIONS.includes(prefs.refreshSeconds) ? prefs.refreshSeconds : 30);
  const [range, setRange] = useState(REVENUE_RANGES.includes(prefs.range) ? prefs.range : 7);
  const [searchQuery, setSearchQuery] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportChoices, setExportChoices] = useState({ summary: true, bookings: true, revenue: false });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [anchorNotif, setAnchorNotif] = useState(null);
  const [anchorUser, setAnchorUser] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdateTime, setLastUpdateTime] = useState(() => new Date());
  const [forbidden, setForbidden] = useState(false);
  const [data, setData] = useState(EMPTY_DATA);
  const [status, setStatus] = useState(INITIAL_STATUS);
  const [alerts, setAlerts] = useState([]);
  const [readKeys, setReadKeys] = useState(() => new Set());
  const mountedRef = useRef(true);
  const controllersRef = useRef(new Set());
  const genRef = useRef({});
  const inflightRef = useRef(0);
  const paramsRef = useRef({ days: range });
  const prevRangeRef = useRef(range);
  const authRedirectRef = useRef(false);
  const deniedRef = useRef(false);
  const role = normalizeRole(user?.role);
  const allowed = !authLoading && isAuthenticated && ADMIN_ROLES.has(role);

  // NOTE: navigate() never throws for a missing route - if a page opens blank, add that route in App.jsx.
  const goTo = useCallback((path) => navigate(path), [navigate]);
  const openUsers = useCallback(() => goTo("/admin/users"), [goTo]);
  const openProviders = useCallback(() => goTo("/admin/providers"), [goTo]);
  const openBookings = useCallback(() => goTo("/admin/bookings"), [goTo]);

  useEffect(() => { try { localStorage.setItem(PREF_KEY, JSON.stringify({ chartType, autoRefresh, refreshSeconds, range })); } catch { /* storage unavailable */ } }, [chartType, autoRefresh, refreshSeconds, range]);
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) { navigate("/login", { replace: true, state: { from: routeLocation } }); return; }
    if (!ADMIN_ROLES.has(role) && !deniedRef.current) { deniedRef.current = true; toast.error("You do not have access to the admin area."); navigate("/", { replace: true }); }
  }, [authLoading, isAuthenticated, role, navigate, routeLocation]);
  useEffect(() => {
    mountedRef.current = true;
    const controllers = controllersRef.current;
    return () => { mountedRef.current = false; controllers.forEach((c) => c.abort()); controllers.clear(); };
  }, []);
  const handleUnauthorized = useCallback(async () => {
    if (authRedirectRef.current) return;
    authRedirectRef.current = true;
    toast.info("Your session has expired. Please sign in again.");
    try { await logout?.(); } catch { /* ignore */ }
    navigate("/login", { replace: true, state: { from: routeLocation } });
  }, [logout, navigate, routeLocation]);

  const loadPanels = useCallback(async (keys) => {
    const controller = new AbortController();
    controllersRef.current.add(controller);
    inflightRef.current += 1;
    const gens = {};
    keys.forEach((k) => { genRef.current[k] = (genRef.current[k] || 0) + 1; gens[k] = genRef.current[k]; });
    const stale = () => controller.signal.aborted || !mountedRef.current;
    const run = async (key) => {
      const cfg = PANELS[key];
      if (!cfg) return { key, skipped: true };
      try {
        const raw = await cfg.fetch(controller.signal, paramsRef.current);
        if (stale() || genRef.current[key] !== gens[key]) return { key, skipped: true };
        const mapped = cfg.map(raw);
        const safeMapped = cfg.isObject ? (mapped && typeof mapped === "object" && !Array.isArray(mapped) ? mapped : normalizeStats({})) : (Array.isArray(mapped) ? mapped : []);
        setData((p) => ({ ...p, [key]: safeMapped }));
        setStatus((p) => ({ ...p, [key]: { state: "ready" } }));
        return { key, ok: true };
      } catch (err) {
        if (isCanceled(err) || stale() || genRef.current[key] !== gens[key]) return { key, skipped: true };
        if (err?.code === "NOT_IMPLEMENTED") { setStatus((p) => ({ ...p, [key]: { state: "unavailable" } })); return { key, skipped: true }; }
        const httpStatus = err?.response?.status || 0;
        const error = { httpStatus, message: err?.response?.data?.message || err?.message };
        console.error(`[AdminDashboard] ${key} failed`, httpStatus || error.message);
        setStatus((p) => { const hadData = p[key]?.state === "ready"; return { ...p, [key]: { state: hadData ? "ready" : "error", stale: hadData, error } }; });
        return { key, ok: false, httpStatus };
      }
    };
    const results = await Promise.all(keys.map(run));
    controllersRef.current.delete(controller);
    inflightRef.current = Math.max(0, inflightRef.current - 1);
    if (mountedRef.current) {
      if (results.some((r) => r.ok)) setLastUpdateTime(new Date());
      if (results.some((r) => r.httpStatus === 401)) handleUnauthorized();
      else if (results.some((r) => r.httpStatus === 403)) setForbidden(true);
      else if (results.some((r) => r.ok)) setForbidden(false);
    }
    return results;
  }, [handleUnauthorized]);

  useEffect(() => { if (allowed) loadPanels(ALL_PANELS); }, [allowed, loadPanels]);
  useEffect(() => {
    if (!allowed || prevRangeRef.current === range) return;
    prevRangeRef.current = range;
    paramsRef.current = { days: range };
    setData((p) => ({ ...p, revenue: [] }));
    setStatus((p) => ({ ...p, revenue: { state: "loading" } }));
    loadPanels(["revenue"]);
  }, [range, allowed, loadPanels]);

  const handleStats = useCallback((d) => {
    const s = d?.data || d?.dashboardStats || d;
    if (s?.totalUsers != null) { setData((p) => ({ ...p, stats: normalizeStats(s) })); setStatus((p) => ({ ...p, stats: { state: "ready" } })); }
    if (d?.revenueTrend && paramsRef.current.days === 7 && toArray(d.revenueTrend).length) {
      setData((p) => ({ ...p, revenue: mapSeries(d.revenueTrend) }));
      setStatus((p) => ({ ...p, revenue: { state: "ready" } }));
    }
    setLastUpdateTime(new Date());
  }, []);
  const handleAlert = useCallback((a) => { const n = normAlert(a); setAlerts((p) => (p.some((x) => x._key === n._key) ? p : [n, ...p].slice(0, 50))); }, []);
  const { connected, alerts: socketAlerts, lastUpdated, markAlertAsRead, markAllAlertsAsRead, reconnect } = useAdminDashboardSocket({ enableRealTime: true, autoConnect: allowed, onStatsUpdate: handleStats, onAlert: handleAlert });
  useEffect(() => {
    if (!socketAlerts?.length) return;
    setAlerts((prev) => { const seen = new Set(prev.map((a) => a._key)); const fresh = socketAlerts.map(normAlert).filter((a) => !seen.has(a._key)); return fresh.length ? [...fresh, ...prev].slice(0, 50) : prev; });
  }, [socketAlerts]);
  useEffect(() => {
    if (!allowed || connected || !autoRefresh) return undefined;
    const tick = () => { if (document.visibilityState === "visible" && inflightRef.current === 0) loadPanels(ALL_PANELS); };
    const id = setInterval(tick, refreshSeconds * 1000);
    const onVisible = () => { if (document.visibilityState === "visible" && Date.now() - lastUpdateTime.getTime() > refreshSeconds * 1000) tick(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [allowed, connected, autoRefresh, refreshSeconds, loadPanels, lastUpdateTime]);
  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    if (!connected) reconnect?.();
    const results = await loadPanels(ALL_PANELS);
    if (mountedRef.current) {
      setRefreshing(false);
      const failed = results.filter((r) => r.ok === false).length;
      if (failed === 0) toast.success("Dashboard refreshed"); else toast.warn(`${failed} section${failed > 1 ? "s" : ""} could not be refreshed`);
    }
  }, [refreshing, connected, reconnect, loadPanels]);
  const handleSignOut = useCallback(async () => { setAnchorUser(null); try { await logout?.(); } catch { /* ignore */ } navigate("/login", { replace: true }); }, [logout, navigate]);

  const stats = data.stats || normalizeStats({});
  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const arr = Array.isArray(data.bookings) ? data.bookings : [];
    if (!q) return arr;
    return arr.filter((b) => [b.id, b.customer, b.service, b.status].some((v) => v != null && String(v).toLowerCase().includes(q)));
  }, [data.bookings, searchQuery]);
  const pieData = useMemo(() => (Array.isArray(data.providers) ? data.providers.filter((d) => d.value > 0) : []), [data.providers]);
  const pieTotal = useMemo(() => pieData.reduce((s, d) => s + d.value, 0), [pieData]);
  const unreadCount = useMemo(() => alerts.filter((a) => !readKeys.has(a._key)).length, [alerts, readKeys]);
  const updatedLabel = safeDistance(lastUpdated) || safeDistance(lastUpdateTime) || "just now";
  const retry = useCallback((key) => { setStatus((p) => ({ ...p, [key]: { state: "loading" } })); loadPanels([key]); }, [loadPanels]);
  const handleExport = useCallback(() => {
    const stamp = new Date().toISOString().slice(0, 10);
    let files = 0;
    if (exportChoices.summary) { downloadCsv(`quickks-summary-${stamp}.csv`, [["Metric", "Value"], ...STAT_KEYS.map((k) => [k, stats[k]])]); files += 1; }
    if (exportChoices.bookings) { const arr = Array.isArray(data.bookings) ? data.bookings : []; downloadCsv(`quickks-bookings-${stamp}.csv`, [["ID", "Customer", "Service", "Amount (INR)", "Status", "Created"], ...arr.map((b) => [b.id ?? "", b.customer, b.service, b.amount, b.status, b.createdAt ?? ""])]); files += 1; }
    if (exportChoices.revenue) { const arr = Array.isArray(data.revenue) ? data.revenue : []; downloadCsv(`quickks-revenue-${range}d-${stamp}.csv`, [["Period", "Revenue (INR)"], ...arr.map((r) => [r.name, r.value])]); files += 1; }
    if (files) toast.success(`Exported ${files} file${files > 1 ? "s" : ""}`);
    setExportOpen(false);
  }, [exportChoices, stats, data.bookings, data.revenue, range]);

  if (authLoading || !allowed) {
    return <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}><LoadingSpinner size="large" text="Loading admin..." /></Box>;
  }

  const showTop = status.topProviders.state !== "unavailable";
  const showDemand = status.demand.state !== "unavailable";
  const showActivity = status.activities.state !== "unavailable";
  const statsStatus = status.stats;
  const statusColor = connected ? COLORS.success : COLORS.warning;
  const displayName = user?.fullName || user?.name || user?.firstName || "Administrator";
  const initial = String(displayName || user?.email || "A")[0].toUpperCase();
  const topProviders = Array.isArray(data.topProviders) ? data.topProviders : [];
  const activities = Array.isArray(data.activities) ? data.activities : [];

  const navItems = [
    { key: "dashboard", label: "Dashboard", icon: FaHome, active: true, onClick: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
    { key: "users", label: "Users", icon: FaUsers, onClick: openUsers, badge: stats.newUsersToday ? `+${stats.newUsersToday}` : null },
    { key: "providers", label: "Providers", icon: FaShieldAlt, onClick: openProviders, badge: stats.pendingProviders ? String(stats.pendingProviders) : null },
    { key: "bookings", label: "Bookings", icon: FaClipboardList, onClick: openBookings, badge: stats.activeBookings ? String(stats.activeBookings) : null },
  ];

  const sidebar = (
    <Box component="nav" aria-label="Admin navigation" sx={{ width: SIDEBAR_W, height: "100%", bgcolor: COLORS.sidebar, color: "#cfcde6", display: "flex", flexDirection: "column" }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 3, py: 3 }}>
        <Box sx={{ width: 38, height: 38, borderRadius: 2, bgcolor: "#fff", display: "grid", placeItems: "center", color: COLORS.accent }}><FaBolt size={17} /></Box>
        <Box>
          <Typography fontWeight={800} color="#fff" lineHeight={1.2}>Quickks<span style={{ color: COLORS.accent }}>.</span></Typography>
          <Typography variant="caption" sx={{ color: "#9a98bd" }}>Admin console</Typography>
        </Box>
      </Stack>
      <List sx={{ px: 1.5, flex: 1 }}>
        {navItems.map((item) => (
          <ListItemButton
            key={item.key} onClick={() => { setMobileNav(false); item.onClick(); }}
            sx={{ borderRadius: 2, mb: 0.5, py: 1.1, bgcolor: item.active ? COLORS.primary : "transparent", color: item.active ? "#fff" : "#cfcde6", "&:hover": { bgcolor: item.active ? COLORS.primary : alpha("#fff", 0.07) } }}
          >
            <ListItemIcon sx={{ minWidth: 34, color: "inherit" }}><item.icon size={15} /></ListItemIcon>
            <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: 14, fontWeight: item.active ? 700 : 500 }} />
            {item.badge && <Chip label={item.badge} size="small" sx={{ height: 20, fontSize: 11, fontWeight: 700, bgcolor: item.active ? alpha("#fff", 0.2) : alpha(COLORS.accent, 0.9), color: "#fff" }} />}
          </ListItemButton>
        ))}
        <ListItemButton onClick={() => { setMobileNav(false); setSettingsOpen(true); }} sx={{ borderRadius: 2, py: 1.1, "&:hover": { bgcolor: alpha("#fff", 0.07) } }}>
          <ListItemIcon sx={{ minWidth: 34, color: "inherit" }}><FaCog size={15} /></ListItemIcon>
          <ListItemText primary="Settings" primaryTypographyProps={{ fontSize: 14, fontWeight: 500 }} />
        </ListItemButton>
      </List>
      <Divider sx={{ borderColor: alpha("#fff", 0.08) }} />
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ p: 2.5 }}>
        <Avatar sx={{ width: 36, height: 36, bgcolor: COLORS.primary, fontSize: 14, fontWeight: 700 }}>{initial}</Avatar>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" fontWeight={600} color="#fff" noWrap>{displayName}</Typography>
          <Typography variant="caption" sx={{ color: "#9a98bd" }} noWrap component="div">{role.replace(/_/g, " ")}</Typography>
        </Box>
        <Tooltip title="Sign out"><IconButton size="small" onClick={handleSignOut} aria-label="Sign out" sx={{ color: "#9a98bd" }}><FaSignOutAlt size={14} /></IconButton></Tooltip>
      </Stack>
    </Box>
  );

  return (
    <ErrorBoundary>
      <Box className="qk-root" sx={{ display: "flex", minHeight: "100vh", bgcolor: COLORS.bg, color: COLORS.text }}>
        {refreshing && <LinearProgress sx={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 2000, height: 3 }} />}

        {isDesktop ? (
          <Drawer variant="permanent" open PaperProps={{ sx: { width: SIDEBAR_W, border: 0 } }} sx={{ width: SIDEBAR_W, flexShrink: 0 }}>{sidebar}</Drawer>
        ) : (
          <Drawer variant="temporary" open={mobileNav} onClose={() => setMobileNav(false)} ModalProps={{ keepMounted: true }} PaperProps={{ sx: { border: 0 } }}>{sidebar}</Drawer>
        )}

        <Box component="main" sx={{ flex: 1, minWidth: 0 }}>
          <Box component="header" sx={{ position: "sticky", top: 0, zIndex: 10, bgcolor: alpha("#fff", 0.92), backdropFilter: "blur(10px)", borderBottom: `1px solid ${COLORS.border}` }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: { xs: 2, md: 4 }, height: 68 }}>
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                {!isDesktop && <IconButton onClick={() => setMobileNav(true)} aria-label="Open menu"><FaBars size={18} /></IconButton>}
                <Box sx={{ minWidth: 0 }}>
                  <Typography component="h1" fontWeight={800} color={COLORS.ink} noWrap sx={{ fontSize: { xs: "1.05rem", sm: "1.25rem" } }}>Dashboard</Typography>
                  <Typography variant="caption" color={COLORS.muted} noWrap component="div">Updated {updatedLabel}</Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Chip size="small" label={connected ? "Live" : "Polling"} sx={{ mr: 1, fontWeight: 600, bgcolor: alpha(statusColor, 0.12), color: statusColor, display: { xs: "none", sm: "inline-flex" } }} />
                <Tooltip title="Refresh"><span><IconButton onClick={handleRefresh} disabled={refreshing} aria-label="Refresh dashboard"><FaSync size={15} className={refreshing ? "qk-spin" : ""} /></IconButton></span></Tooltip>
                <Tooltip title="Notifications"><IconButton onClick={(e) => setAnchorNotif(e.currentTarget)} aria-label={`Notifications, ${unreadCount} unread`}><Badge badgeContent={unreadCount} color="error" max={99}><FaBell size={15} /></Badge></IconButton></Tooltip>
                <Tooltip title="Export"><IconButton onClick={() => setExportOpen(true)} aria-label="Export data"><FaFileExport size={15} /></IconButton></Tooltip>
                <IconButton onClick={(e) => setAnchorUser(e.currentTarget)} aria-label="Account menu" sx={{ ml: 0.5 }}>
                  <Avatar sx={{ width: 34, height: 34, bgcolor: COLORS.primary, fontSize: 13, fontWeight: 700 }}>{initial}</Avatar>
                </IconButton>
              </Stack>
            </Stack>
          </Box>

          <Box sx={{ px: { xs: 2, md: 4 }, py: { xs: 2.5, md: 4 }, maxWidth: 1600, mx: "auto" }}>
            {!connected && (
              <Paper role="status" variant="outlined" sx={{ p: 1.5, mb: 3, borderRadius: 2, borderColor: alpha(COLORS.warning, 0.3), bgcolor: alpha(COLORS.warning, 0.06) }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                  <Typography variant="body2" color={COLORS.secondary}>{autoRefresh ? `Live updates are offline. Refreshing every ${refreshSeconds}s.` : "Live updates are offline and auto-refresh is off."}</Typography>
                  <Button size="small" onClick={() => reconnect?.()} sx={{ textTransform: "none" }}>Reconnect</Button>
                </Stack>
              </Paper>
            )}
            {forbidden && <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }} action={<Button size="small" onClick={handleSignOut}>Sign out</Button>}>The server refused admin access (403). Sign in again, or ask a super admin to confirm that your account has the admin role.</Alert>}
            {stats.pendingProviders > 0 && statsStatus.state === "ready" && <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }} action={<Button size="small" onClick={openProviders}>Review</Button>}>{stats.pendingProviders} provider{stats.pendingProviders > 1 ? "s are" : " is"} waiting for approval.</Alert>}

            <Box sx={{ display: "grid", gap: 2.5, mb: 3, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" } }}>
              <StatCard title="Total users" value={stats.totalUsers} icon={FaUsers} trend={stats.userGrowthRate} status={statsStatus} color="primary" onClick={openUsers} badge={stats.newUsersToday ? `+${stats.newUsersToday} today` : null} subtitle={`${fmtNum(stats.activeUsers)} active`} />
              <StatCard title="Providers" value={stats.totalProviders} icon={FaShieldAlt} status={statsStatus} color="success" onClick={openProviders} badge={stats.pendingProviders ? `${stats.pendingProviders} pending` : null} subtitle={`${fmtNum(stats.verifiedProviders)} verified`} />
              <StatCard title="Bookings" value={stats.totalBookings} icon={FaClipboardList} trend={stats.bookingGrowthRate} status={statsStatus} color="accent" onClick={openBookings} badge={stats.activeBookings ? `${stats.activeBookings} active` : null} />
              <StatCard title="Revenue" value={stats.totalRevenue} format="currency" icon={FaRupeeSign} trend={stats.revenueGrowthRate} status={statsStatus} color="info" />
            </Box>

            <Box sx={{ display: "grid", gap: 3, mb: 3, gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" } }}>
              <Panel
                title={`Revenue, last ${range} days`} subtitle="Daily trend" status={status.revenue} onRetry={() => retry("revenue")} minHeight={260}
                actions={
                  <Stack direction="row" spacing={1}>
                    <ToggleButtonGroup size="small" exclusive value={range} onChange={(_, v) => v && setRange(v)} aria-label="Revenue range">
                      {REVENUE_RANGES.map((d) => <ToggleButton key={d} value={d} sx={toggleSx}>{d}D</ToggleButton>)}
                    </ToggleButtonGroup>
                    <ToggleButtonGroup size="small" exclusive value={chartType} onChange={(_, v) => v && setChartType(v)} aria-label="Chart type">
                      <ToggleButton value="area" sx={toggleSx}>Area</ToggleButton>
                      <ToggleButton value="bar" sx={toggleSx}>Bar</ToggleButton>
                    </ToggleButtonGroup>
                  </Stack>
                }
              >
                <MetricChart data={data.revenue} type={chartType} height={260} currency />
              </Panel>

              <Panel title="Provider status" subtitle="Verification breakdown" status={status.providers} onRetry={() => retry("providers")} minHeight={260}>
                {pieData.length === 0 ? <EmptyState text="No providers yet" minHeight={260} /> : (
                  <>
                    <Box sx={{ height: 190 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" nameKey="name" paddingAngle={3} stroke="none">
                            {pieData.map((e) => <Cell key={e.name} fill={e.color} />)}
                          </Pie>
                          <RechartsTooltip {...tooltipStyle} />
                        </PieChart>
                      </ResponsiveContainer>
                    </Box>
                    <Stack spacing={1} mt={1}>
                      {pieData.map((e) => (
                        <Stack key={e.name} direction="row" justifyContent="space-between" alignItems="center">
                          <Stack direction="row" spacing={1} alignItems="center"><Box sx={{ width: 10, height: 10, borderRadius: "3px", bgcolor: e.color }} /><Typography variant="body2">{e.name}</Typography></Stack>
                          <Typography variant="body2" color={COLORS.muted}>{fmtNum(e.value)} ({pieTotal ? Math.round((e.value / pieTotal) * 100) : 0}%)</Typography>
                        </Stack>
                      ))}
                    </Stack>
                  </>
                )}
              </Panel>
            </Box>

            <Box sx={{ display: "grid", gap: 3, mb: 3, gridTemplateColumns: { xs: "1fr", lg: showTop ? "2fr 1fr" : "1fr" } }}>
              <Panel
                title="Recent bookings" status={status.bookings} onRetry={() => retry("bookings")} minHeight={240}
                actions={
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ width: { xs: "100%", sm: "auto" } }}>
                    <TextField size="small" placeholder="Search bookings" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} inputProps={{ "aria-label": "Search recent bookings" }} sx={{ flex: 1, minWidth: { sm: 220 } }}
                      InputProps={{ startAdornment: <InputAdornment position="start"><FaSearch size={13} color={COLORS.muted} /></InputAdornment> }} />
                    <Button size="small" variant="outlined" onClick={openBookings} sx={{ textTransform: "none", whiteSpace: "nowrap", borderColor: COLORS.border, color: COLORS.text }}>View all</Button>
                  </Stack>
                }
              >
                {filteredBookings.length === 0 ? <EmptyState text={searchQuery ? "No bookings match your search" : "No bookings yet"} minHeight={160} /> : (
                  <TableContainer sx={{ overflowX: "auto" }}>
                    <Table aria-label="Recent bookings" sx={{ minWidth: 620 }}>
                      <TableHead>
                        <TableRow sx={{ "& th": { fontWeight: 600, color: COLORS.muted, bgcolor: "#faf9fd", borderColor: COLORS.border, fontSize: 13 } }}>
                          {["ID", "Customer", "Service", "Amount", "Status", "When"].map((h) => <TableCell key={h} scope="col">{h}</TableCell>)}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {filteredBookings.slice(0, 8).map((b) => {
                          const open = () => b.id != null && goTo(`/admin/bookings/${b.id}`);
                          const c = STATUS_COLORS[b.status] || COLORS.muted;
                          return (
                            <TableRow key={b.key} hover tabIndex={b.id != null ? 0 : -1} onClick={open} onKeyDown={(e) => { if (e.key === "Enter") open(); }} sx={{ cursor: b.id != null ? "pointer" : "default", "& td": { borderColor: COLORS.border, fontSize: 14 } }}>
                              <TableCell sx={{ fontWeight: 600, color: COLORS.ink }}>{b.id != null ? `#${b.id}` : "-"}</TableCell>
                              <TableCell>{b.customer}</TableCell>
                              <TableCell>{b.service}</TableCell>
                              <TableCell sx={{ fontWeight: 600, color: COLORS.ink }}>{fmtINR(b.amount)}</TableCell>
                              <TableCell><Chip label={b.status.replace(/_/g, " ")} size="small" sx={{ height: 22, fontSize: 11, fontWeight: 600, textTransform: "capitalize", bgcolor: alpha(c, 0.12), color: c }} /></TableCell>
                              <TableCell sx={{ color: COLORS.muted, whiteSpace: "nowrap" }}>{safeDistance(b.createdAt) || "-"}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Panel>

              {showTop && (
                <Panel title="Top providers" subtitle="By completed jobs" status={status.topProviders} onRetry={() => retry("topProviders")} minHeight={240}>
                  {topProviders.length === 0 ? <EmptyState text="No provider activity yet" minHeight={160} /> : (
                    <Stack divider={<Divider flexItem />} spacing={1.25}>
                      {topProviders.map((p, i) => (
                        <Stack
                          key={p.key}
                          direction="row"
                          alignItems="center"
                          spacing={1.5}
                          role="button"
                          tabIndex={p.id != null ? 0 : -1}
                          onKeyDown={(e) => { if (e.key === "Enter" && p.id != null) goTo(`/admin/providers/${p.id}`); }}
                          onClick={() => p.id != null && goTo(`/admin/providers/${p.id}`)}
                          sx={{ pt: i ? 1.25 : 0, cursor: p.id != null ? "pointer" : "default" }}
                        >
                          <Avatar sx={{ width: 36, height: 36, fontSize: 14, bgcolor: alpha(CHART_COLORS[i % CHART_COLORS.length], 0.15), color: CHART_COLORS[i % CHART_COLORS.length], fontWeight: 700 }}>{p.name?.[0]?.toUpperCase() || "P"}</Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" noWrap fontWeight={700} color={COLORS.ink}>{p.name}</Typography>
                            <Typography variant="caption" color={COLORS.muted}>{fmtNum(p.jobs)} jobs{p.revenue ? ` | ${fmtINR(p.revenue)}` : ""}</Typography>
                          </Box>
                          {p.rating > 0 && <Stack direction="row" spacing={0.5} alignItems="center"><FaStar size={12} color={COLORS.warning} /><Typography variant="body2" fontWeight={700}>{p.rating.toFixed(1)}</Typography></Stack>}
                        </Stack>
                      ))}
                    </Stack>
                  )}
                </Panel>
              )}
            </Box>

            {(showDemand || showActivity) && (
              <Box sx={{ display: "grid", gap: 3, mb: 3, gridTemplateColumns: { xs: "1fr", lg: showDemand && showActivity ? "1fr 1fr" : "1fr" } }}>
                {showDemand && (
                  <Panel title="Service demand" subtitle="Bookings, last 30 days" status={status.demand} onRetry={() => retry("demand")} minHeight={240}>
                    <MetricChart data={data.demand} type="bar" height={240} color={COLORS.accent} />
                  </Panel>
                )}
                {showActivity && (
                  <Panel title="Recent activity" subtitle="Latest events on the platform" status={status.activities} onRetry={() => retry("activities")} minHeight={240}>
                    {activities.length === 0 ? <EmptyState text="No recent activity" minHeight={160} /> : (
                      <Stack spacing={1.75} sx={{ maxHeight: 300, overflowY: "auto", pr: 1 }}>
                        {activities.map((a) => (
                          <Stack key={a.key} direction="row" spacing={1.5} alignItems="flex-start">
                            <Box sx={{ mt: 0.8, width: 9, height: 9, borderRadius: "50%", flexShrink: 0, bgcolor: { error: COLORS.danger, warning: COLORS.warning, success: COLORS.success }[a.type] || COLORS.info }} />
                            <Box><Typography variant="body2" color={COLORS.ink}>{a.text}</Typography><Typography variant="caption" color={COLORS.muted}>{safeDistance(a.at) || "Just now"}</Typography></Box>
                          </Stack>
                        ))}
                      </Stack>
                    )}
                  </Panel>
                )}
              </Box>
            )}

            <Typography variant="caption" color={COLORS.muted} component="div" sx={{ textAlign: "center", mt: 5 }}>&copy; {new Date().getFullYear()} Quickks Technologies</Typography>
          </Box>
        </Box>

        {/* Notifications */}
        <Menu anchorEl={anchorNotif} open={Boolean(anchorNotif)} onClose={() => setAnchorNotif(null)} PaperProps={{ sx: { width: 380, maxWidth: "calc(100vw - 32px)", maxHeight: 460, borderRadius: 3, border: `1px solid ${COLORS.border}` } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${COLORS.border}` }}>
            <Typography fontWeight={700}>Notifications{unreadCount > 0 ? ` (${unreadCount})` : ""}</Typography>
            {alerts.length > 0 && <Button size="small" sx={{ textTransform: "none" }} onClick={() => { setReadKeys(new Set(alerts.map((a) => a._key))); markAllAlertsAsRead?.(); }}>Mark all read</Button>}
          </Stack>
          <Box sx={{ maxHeight: 360, overflowY: "auto" }}>
            {alerts.length ? alerts.slice(0, 15).map((al) => (
              <MenuItem key={al._key} sx={{ opacity: readKeys.has(al._key) ? 0.6 : 1, whiteSpace: "normal", alignItems: "flex-start", gap: 1.5, py: 1.5 }} onClick={() => { setReadKeys((p) => new Set(p).add(al._key)); markAlertAsRead?.(al.id); }}>
                <Box sx={{ mt: 0.8, width: 9, height: 9, borderRadius: "50%", flexShrink: 0, bgcolor: al._color }} />
                <Box><Typography variant="body2" fontWeight={600}>{al.title || al.message}</Typography><Typography variant="caption" color={COLORS.muted}>{safeDistance(al.timestamp) || "Just now"}</Typography></Box>
              </MenuItem>
            )) : <EmptyState text="You're all caught up" minHeight={120} />}
          </Box>
        </Menu>

        {/* Account */}
        <Menu anchorEl={anchorUser} open={Boolean(anchorUser)} onClose={() => setAnchorUser(null)} PaperProps={{ sx: { width: 220, borderRadius: 3, border: `1px solid ${COLORS.border}` } }}>
          <Box sx={{ px: 2, py: 1 }}><Typography variant="body2" fontWeight={700}>{displayName}</Typography><Typography variant="caption" color={COLORS.muted}>{role.replace(/_/g, " ")}</Typography></Box>
          <Divider />
          <MenuItem onClick={() => { setAnchorUser(null); goTo("/profile"); }}><FaUserCheck style={{ marginRight: 10 }} />Profile</MenuItem>
          <MenuItem onClick={() => { setAnchorUser(null); setSettingsOpen(true); }}><FaCog style={{ marginRight: 10 }} />Settings</MenuItem>
          <MenuItem onClick={handleSignOut} sx={{ color: COLORS.danger }}><FaSignOutAlt style={{ marginRight: 10 }} />Sign out</MenuItem>
        </Menu>

        {/* Settings */}
        <Drawer anchor="right" open={settingsOpen} onClose={() => setSettingsOpen(false)} PaperProps={{ sx: { width: 340, maxWidth: "100vw", p: 3 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
            <Typography variant="h6" fontWeight={700} color={COLORS.ink}>Settings</Typography>
            <IconButton onClick={() => setSettingsOpen(false)} aria-label="Close settings"><FaTimes size={16} /></IconButton>
          </Stack>
          <FormControlLabel control={<Switch checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />} label={<Typography variant="body2">Auto-refresh when live updates are offline</Typography>} />
          <Typography variant="caption" color={COLORS.muted} sx={{ display: "block", mt: 2.5, mb: 1 }}>Refresh interval</Typography>
          <ToggleButtonGroup size="small" exclusive value={refreshSeconds} onChange={(_, v) => v && setRefreshSeconds(v)} disabled={!autoRefresh} aria-label="Refresh interval">
            {INTERVAL_OPTIONS.map((s) => <ToggleButton key={s} value={s} sx={{ px: 1.75, textTransform: "none" }}>{s}s</ToggleButton>)}
          </ToggleButtonGroup>
        </Drawer>

        {/* Export */}
        <Dialog open={exportOpen} onClose={() => setExportOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
          <DialogTitle sx={{ fontWeight: 700 }}>Export data (CSV)</DialogTitle>
          <DialogContent>
            <Stack>
              {[{ id: "summary", label: "Summary (all KPIs)" }, { id: "bookings", label: "Recent bookings" }, { id: "revenue", label: `Revenue trend (${range} days)` }].map((o) => (
                <FormControlLabel key={o.id} label={<Typography variant="body2">{o.label}</Typography>} control={<Checkbox checked={exportChoices[o.id]} onChange={(e) => setExportChoices((p) => ({ ...p, [o.id]: e.target.checked }))} />} />
              ))}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setExportOpen(false)} sx={{ textTransform: "none" }}>Cancel</Button>
            <Button variant="contained" disableElevation onClick={handleExport} disabled={!Object.values(exportChoices).some(Boolean)} sx={{ textTransform: "none", bgcolor: COLORS.primary, "&:hover": { bgcolor: COLORS.primaryDark } }}>Download</Button>
          </DialogActions>
        </Dialog>

        <ToastContainer position="bottom-right" autoClose={3000} />
        <style>{`
          .qk-root, .qk-root *:not(svg) { font-family: 'Outfit', 'Inter', system-ui, sans-serif; }
          .qk-spin { animation: qk-spin 1s linear infinite; }
          @keyframes qk-spin { to { transform: rotate(360deg); } }
          @media (prefers-reduced-motion: reduce) { .qk-spin { animation: none; } }
        `}</style>
      </Box>
    </ErrorBoundary>
  );
}