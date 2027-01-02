import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  Box, Stack, Paper, Typography, Button, IconButton, TextField, Badge, Chip, Alert, LinearProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Menu, MenuItem,
  ToggleButton, ToggleButtonGroup, GlobalStyles,
} from "@mui/material";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import { FaSync, FaBell, FaFileExport, FaUsers, FaShieldAlt, FaClipboardList, FaRupeeSign } from "react-icons/fa";
import { useAuth } from "../../contexts/AuthContext";
import { adminService } from "../../api/api";
import useAdminDashboardSocket from "../../hooks/useAdminDashboardSocket";
import ErrorBoundary from "../ErrorBoundary";

// File must be in the public/ folder (not dist/)
const LOGO_SRC = "/quickks-logo.png";
const COLORS = { primary: "#6366f1", green: "#12a37f", orange: "#f59e0b", red: "#e5484d", blue: "#2f80ed", purple: "#8b5cf6" };
const PIE_COLORS = [COLORS.green, COLORS.orange, COLORS.red, COLORS.blue, COLORS.purple];
const CARD_SX = {
  boxSizing: "border-box",
  p: { xs: 2, sm: 2.5 },
  border: "1px solid var(--dash-border, #e2e8f0)",
  borderRadius: 3,
  minWidth: 0,
  bgcolor: "var(--dash-card, #fff)",
  color: "var(--dash-text, #1e293b)",
  boxShadow: "0 4px 18px rgba(15, 23, 42, 0.045)",
  transition: "border-color .2s ease, box-shadow .2s ease, transform .2s ease",
  "&:hover": { boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)" },
};
const grid = (min) => ({ display: "grid", width: "100%", gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))`, gap: 2.5, mb: 2.5, minWidth: 0 });

const num = (v) => {
  if (v === null || v === undefined || v === "") return 0;
  const value = Number(v);
  return Number.isFinite(value) ? value : 0;
};
const fmt = (v) => num(v).toLocaleString("en-IN");
const inr = (v) => `₹${fmt(v)}`;
const ago = (v) => {
  const d = new Date(v);
  return !v || Number.isNaN(d.getTime()) ? "-" : formatDistanceToNow(d, { addSuffix: true });
};
const getPayload = (value) => {
  let result = value;
  // Axios responses and the backend may wrap the actual payload in data more than once.
  for (let i = 0; i < 5 && result && !Array.isArray(result)
    && typeof result === "object" && Object.prototype.hasOwnProperty.call(result, "data"); i += 1) {
    result = result.data;
  }
  return result;
};
const LIST_KEYS = [
  "content", "items", "results", "records", "rows", "list", "bookings",
  "providers", "activities", "distribution", "trend", "series", "chartData",
  "chart", "points", "values", "dataPoints", "topProviders",
  "recentBookings", "recentActivities", "serviceDemand", "revenueTrend",
  "providerDistribution",
];

const unwrapKeys = (response, preferredKeys = []) => {
  let value = getPayload(response);
  if (!value || Array.isArray(value) || typeof value !== "object") return value;

  const keys = [...preferredKeys, ...LIST_KEYS];
  for (const key of keys) {
    if (value[key] !== undefined && value[key] !== null) {
      value = getPayload(value[key]);
      if (Array.isArray(value) || typeof value !== "object" || value === null) return value;
      // Continue once more in case the selected property is another API wrapper.
      const nestedKey = keys.find((candidate) => value[candidate] !== undefined && value[candidate] !== null);
      if (nestedKey) return getPayload(value[nestedKey]);
      return value;
    }
  }
  return value;
};
const getList = (response, keys = []) => {
  const v = unwrapKeys(response, keys);
  return Array.isArray(v) ? v : [];
};
const getSeries = (response, keys = []) => {
  const v = unwrapKeys(response, keys);
  if (Array.isArray(v)) {
    return v.map((x, i) => ({
      name: x?.label ?? x?.name ?? x?.date ?? x?.day ?? x?.status ?? `#${i + 1}`,
      value: num(x?.value ?? x?.amount ?? x?.revenue ?? x?.count ?? x?.total),
    }));
  }
  if (!v || typeof v !== "object") return [];
  return Object.entries(v).filter(([, n]) => !Number.isNaN(Number(n))).map(([name, n]) => ({ name, value: num(n) }));
};
const normalizeStats = (response) => {
  let value = getPayload(response);
  if (value && typeof value === "object" && !Array.isArray(value)) {
    value = value.dashboardStats ?? value.stats ?? value;
  }
  value = getPayload(value);
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
};
const statusColor = (status) => {
  const s = String(status || "").toUpperCase();
  if (["ACTIVE", "COMPLETED", "APPROVED", "VERIFIED"].includes(s)) return "success";
  if (["PENDING", "IN_PROGRESS", "PROCESSING"].includes(s)) return "warning";
  if (["REJECTED", "CANCELLED", "SUSPENDED", "FAILED"].includes(s)) return "error";
  return "default";
};
const readPref = (key, fallback) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};

const SOURCES = {
  stats: (signal) => adminService.getDashboardStats(signal),
  revenue: (signal, days) => adminService.getRevenueTrend({ days }, signal),
  providers: (signal) => adminService.getProviderDistribution(signal),
  bookings: (signal) => adminService.getRecentBookings({ limit: 10 }, signal),
  top: (signal) => adminService.getTopProviders({ limit: 5 }, signal),
  demand: (signal) => adminService.getServiceDemand({ days: 30 }, signal),
  activities: (signal) => adminService.getRecentActivities({ limit: 10 }, signal),
};

function Panel({ title, state, onRetry, empty, actions, children }) {
  return (
    <Paper elevation={0} sx={CARD_SX}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap gap={1} mb={2}>
        <Typography fontWeight={800}>{title}</Typography>
        {actions}
      </Stack>
      {!state || state === "loading" ? <LinearProgress />
        : state === "error" ? <Alert severity="error" action={<Button color="inherit" onClick={onRetry}>Retry</Button>}>Could not load this section.</Alert>
        : empty ? <Typography color="text.secondary" textAlign="center" py={5}>No data available yet.</Typography>
        : children}
    </Paper>
  );
}

function Chart({ data, type, color = COLORS.primary, currency }) {
  const Root = type === "bar" ? BarChart : AreaChart;
  return (
    <ResponsiveContainer width="100%" height={270}>
      <Root data={data} margin={{ top: 10, right: 10 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--dash-border, #e2e8f0)" />
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--dash-muted, #64748b)" }} axisLine={{ stroke: "var(--dash-border, #e2e8f0)" }} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "var(--dash-muted, #64748b)" }} axisLine={false} tickLine={false} tickFormatter={(v) => (currency ? inr(v) : v)} />
        <Tooltip
          contentStyle={{
            background: "var(--dash-card, #fff)",
            border: "1px solid var(--dash-border, #e2e8f0)",
            borderRadius: 12,
            color: "var(--dash-text, #1e293b)",
          }}
          formatter={(v) => [currency ? inr(v) : fmt(v), currency ? "Revenue" : "Value"]}
        />
        {type === "bar"
          ? <Bar dataKey="value" fill={color} radius={[5, 5, 0, 0]} maxBarSize={45} />
          : <Area type="monotone" dataKey="value" stroke={color} strokeWidth={3} fill={color} fillOpacity={0.12} />}
      </Root>
    </ResponsiveContainer>
  );
}

function DashboardView({ darkMode = false }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [data, setData] = useState({});
  const [state, setState] = useState({});
  const [range, setRange] = useState(() => {
    const saved = Number(readPref("qk_range", 7));
    return [7, 30, 90].includes(saved) ? saved : 7;
  });
  const [chartType, setChartType] = useState(() => {
    const saved = readPref("qk_chart", "area");
    return ["area", "bar"].includes(saved) ? saved : "area";
  });
  const [search, setSearch] = useState("");
  const [bell, setBell] = useState(null);
  const [exportMenu, setExportMenu] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [updated, setUpdated] = useState(new Date());
  const abort = useRef(null);
  const latest = useRef({});
  const redirected = useRef(false);
  const rangeRef = useRef(range);

  useEffect(() => {
    abort.current = new AbortController();
    return () => abort.current.abort();
  }, []);

  useEffect(() => {
    rangeRef.current = range;
    try {
      localStorage.setItem("qk_range", range);
      localStorage.setItem("qk_chart", chartType);
    } catch { /* storage unavailable */ }
  }, [range, chartType]);

  const load = useCallback(async (key, days) => {
    const id = (latest.current[key] || 0) + 1;
    latest.current[key] = id;
    const signal = abort.current?.signal;
    const stale = () => Boolean(signal?.aborted) || latest.current[key] !== id;
    setState((p) => ({ ...p, [key]: "loading" }));
    try {
      if (!SOURCES[key]) throw new Error(`Unknown dashboard data source: ${key}`);
      const result = await SOURCES[key](signal, days);
      if (stale()) return true;
      setData((p) => ({ ...p, [key]: result }));
      setState((p) => ({ ...p, [key]: "ready" }));
      if (key === "stats") setForbidden(false);
      setUpdated(new Date());
      return true;
    } catch (error) {
      if (stale() || error?.name === "AbortError" || error?.code === "ERR_CANCELED") return true;
      const code = error?.response?.status;
      if (code === 403) setForbidden(true);
      if (code === 401 && !redirected.current) {
        redirected.current = true;
        try { await logout?.(); } catch { /* go to login anyway */ }
        navigate("/login", { replace: true });
      }
      setState((p) => ({ ...p, [key]: "error" }));
      return false;
    }
  }, [logout, navigate]);

  useEffect(() => {
    Object.keys(SOURCES).filter((k) => k !== "revenue").forEach((k) => load(k));
  }, [load]);

  useEffect(() => { load("revenue", range); }, [range, load]);

  const onStats = useCallback((response) => {
    const next = normalizeStats(response);
    const trend = getPayload(response)?.revenueTrend;
    if (next.totalUsers != null) {
      setData((p) => ({ ...p, stats: next }));
      setState((p) => ({ ...p, stats: "ready" }));
    }
    if (rangeRef.current === 7 && getSeries(trend).length) {
      setData((p) => ({ ...p, revenue: trend }));
      setState((p) => ({ ...p, revenue: "ready" }));
    }
    setUpdated(new Date());
  }, []);
  const onAlert = useCallback(() => {}, []);

  const socket = useAdminDashboardSocket({
    enableRealTime: true,
    autoConnect: true,
    onStatsUpdate: onStats,
    onAlert,
  }) || {};
  const {
    connected = false,
    alerts: socketAlerts = [],
    reconnect,
    markAlertAsRead,
    markAllAlertsAsRead,
  } = socket;
  const alerts = Array.isArray(socketAlerts) ? socketAlerts : [];

  const stats = useMemo(() => normalizeStats(data.stats), [data.stats]);
  const revenue = useMemo(() => getSeries(data.revenue, ["revenueTrend"]), [data.revenue]);
  const providers = useMemo(() => getSeries(data.providers, ["distribution", "providerDistribution"]).filter((x) => x.value > 0), [data.providers]);
  const demand = useMemo(() => getSeries(data.demand, ["serviceDemand"]), [data.demand]);
  const top = useMemo(() => getList(data.top, ["topProviders", "providers"]), [data.top]);
  const activities = useMemo(() => getList(data.activities, ["recentActivities", "activities"]), [data.activities]);
  const bookings = useMemo(() => getList(data.bookings, ["recentBookings", "bookings"]).map((b) => ({
    id: b.id ?? b.bookingId ?? null,
    customer: b.customerName || b.customer?.fullName || b.customer?.name || "Unknown",
    service: b.serviceType || b.serviceName || b.service?.name || "-",
    amount: num(b.totalAmount ?? b.amount ?? b.price),
    status: b.status || "PENDING",
    createdAt: b.createdAt || b.bookingDate || b.createdOn,
  })), [data.bookings]);
  const query = search.trim().toLowerCase();
  const shown = bookings.filter((b) => [b.id, b.customer, b.service, b.status].join(" ").toLowerCase().includes(query));

  const download = (name, rows) => {
    try {
      const cell = (v) => {
        let t = String(v ?? "");
        if (typeof v !== "number" && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
        return `"${t.replace(/"/g, '""')}"`;
      };
      const csv = rows.map((r) => r.map(cell).join(",")).join("\r\n");
      const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `quickks-${name}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("CSV downloaded successfully");
    } catch {
      toast.error("Could not export CSV");
    }
    setExportMenu(null);
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      if (!connected) reconnect?.();
      const results = await Promise.all(
        Object.keys(SOURCES).map((key) => load(key, key === "revenue" ? range : undefined))
      );
      if (results.every(Boolean)) toast.success("Dashboard refreshed successfully");
      else toast.warning("Some sections could not be refreshed");
    } finally {
      setRefreshing(false);
    }
  };

  const cards = [
    { title: "Total Users", value: fmt(stats.totalUsers), note: `${fmt(stats.activeUsers)} Active`, color: COLORS.blue, path: "/admin/users", icon: FaUsers, trend: stats.userGrowthRate },
    { title: "Total Providers", value: fmt(stats.totalProviders), note: `${fmt(stats.verifiedProviders)} Verified`, color: COLORS.green, path: "/admin/providers", icon: FaShieldAlt },
    { title: "Total Bookings", value: fmt(stats.totalBookings), note: `${fmt(stats.activeBookings)} Active`, color: COLORS.orange, path: "/admin/bookings", icon: FaClipboardList, trend: stats.bookingGrowthRate },
    { title: "Total Revenue", value: inr(stats.totalRevenue), note: "Total earnings", color: COLORS.purple, path: "/admin/analytics", icon: FaRupeeSign, trend: stats.revenueGrowthRate },
  ];
  const panel = (key) => ({ state: state[key], onRetry: () => load(key, range) });
  const ready = state.stats === "ready";

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        p: { xs: 1, sm: 2 },
        borderRadius: { xs: 2, sm: 3 },
        bgcolor: "var(--dash-bg)",
        color: "var(--dash-text)",
        transition: "background-color .25s ease, color .25s ease",
        "--dash-bg": darkMode ? "#0f172a" : "#f8fafc",
        "--dash-card": darkMode ? "#1e293b" : "#ffffff",
        "--dash-border": darkMode ? "#334155" : "#e2e8f0",
        "--dash-text": darkMode ? "#f1f5f9" : "#1e293b",
        "--dash-muted": darkMode ? "#94a3b8" : "#64748b",
        "--dash-table-head": darkMode ? "#273449" : "#f1f5f9",
        "& .MuiTypography-root": { color: "var(--dash-text)" },
        "& .MuiTypography-colorTextSecondary": { color: "var(--dash-muted)" },
        "& .MuiTableCell-root": {
          color: "var(--dash-text)",
          borderColor: "var(--dash-border)",
        },
        "& .MuiTableHead-root .MuiTableCell-root": {
          bgcolor: "var(--dash-table-head)",
          fontWeight: 800,
          whiteSpace: "nowrap",
        },
        "& .MuiTableBody-root .MuiTableRow-root:hover": {
          bgcolor: darkMode ? "#273449" : "#f8fafc",
        },
        "& .MuiOutlinedInput-root": {
          color: "var(--dash-text)",
          bgcolor: "var(--dash-card)",
          "& fieldset": { borderColor: "var(--dash-border)" },
          "&:hover fieldset": { borderColor: darkMode ? "#64748b" : "#94a3b8" },
        },
        "& .MuiInputBase-input::placeholder": {
          color: "var(--dash-muted)",
          opacity: 1,
        },
        "& .MuiToggleButton-root": {
          color: "var(--dash-text)",
          borderColor: "var(--dash-border)",
        },
        "& .MuiToggleButton-root.Mui-selected": {
          bgcolor: darkMode ? "#3730a3" : "#eef2ff",
          color: darkMode ? "#fff" : "#4338ca",
        },
        "& .MuiIconButton-root": { color: "var(--dash-muted)" },
      }}
    >
      {/* Hides the page's horizontal scrollbar while the dashboard is open */}
      <GlobalStyles styles={{ "html, body": { overflowX: "hidden" } }} />

      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap gap={1.5} mb={2.5}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box component="img" src={LOGO_SRC} alt="Quickks logo" sx={{ width: 48, height: 48, objectFit: "contain" }} />
          <Box>
            <Typography fontWeight={800} lineHeight={1.2}>Quickks</Typography>
            <Typography variant="body2" color="text.secondary">Last updated {ago(updated)}</Typography>
          </Box>
        </Stack>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Chip size="small" color={connected ? "success" : "warning"} label={connected ? "Live" : "Offline"} />
          <IconButton onClick={refresh} disabled={refreshing} aria-label="Refresh"><FaSync size={15} /></IconButton>
          <IconButton onClick={(e) => setBell(e.currentTarget)} aria-label="Notifications">
            <Badge badgeContent={alerts.filter((a) => !a.read).length} color="error"><FaBell size={15} /></Badge>
          </IconButton>
          <IconButton onClick={(e) => setExportMenu(e.currentTarget)} aria-label="Export"><FaFileExport size={15} /></IconButton>
        </Stack>
      </Stack>

      {refreshing && <LinearProgress sx={{ mb: 2.5 }} />}
      {!connected && <Alert severity="warning" sx={{ mb: 2.5 }} action={<Button color="inherit" onClick={() => reconnect?.()}>Reconnect</Button>}>Live updates are offline. Use Refresh to load the latest data.</Alert>}
      {forbidden && <Alert severity="error" sx={{ mb: 2.5 }}>Server refused admin access (403).</Alert>}
      {state.stats === "error" && <Alert severity="error" sx={{ mb: 2.5 }} action={<Button color="inherit" onClick={() => load("stats")}>Retry</Button>}>Could not load dashboard statistics.</Alert>}
      {num(stats.pendingProviders) > 0 && <Alert severity="info" sx={{ mb: 2.5 }} action={<Button onClick={() => navigate("/admin/providers")}>Review</Button>}>{fmt(stats.pendingProviders)} provider(s) waiting for approval.</Alert>}

      <Box sx={grid(200)}>
        {cards.map((c) => (
          <Paper key={c.title} component="button" type="button" elevation={0} onClick={() => navigate(c.path)}
            sx={{
              ...CARD_SX,
              width: "100%",
              textAlign: "left",
              cursor: "pointer",
              font: "inherit",
              appearance: "none",
              "&:hover": {
                borderColor: c.color,
                transform: "translateY(-3px)",
                boxShadow: "0 12px 28px rgba(15, 23, 42, 0.10)",
              },
              "&:focus-visible": { outline: `3px solid ${c.color}`, outlineOffset: 2 },
            }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
              <Typography variant="body2" color="text.secondary" fontWeight={600}>{c.title}</Typography>
              <c.icon size={20} color={c.color} style={{ flexShrink: 0 }} />
            </Stack>
            <Typography variant="h4" fontWeight={800} sx={{ my: 1.5, color: c.color, overflowWrap: "anywhere" }}>{ready ? c.value : "-"}</Typography>
            <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={1}>
              {ready && c.trend != null && (
                <Chip size="small" variant="outlined" color={num(c.trend) >= 0 ? "success" : "error"} label={`${num(c.trend) >= 0 ? "↑" : "↓"} ${Math.abs(num(c.trend)).toFixed(1)}%`} />
              )}
              <Typography variant="caption" color="text.secondary">{ready ? c.note : " "}</Typography>
            </Stack>
          </Paper>
        ))}
      </Box>

      <Box sx={grid(350)}>
        <Panel title={`Revenue - Last ${range} Days`} {...panel("revenue")} empty={!revenue.length}
          actions={
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <ToggleButtonGroup size="small" exclusive value={range} onChange={(_, v) => v && setRange(v)}>
                {[7, 30, 90].map((d) => <ToggleButton key={d} value={d}>{d}D</ToggleButton>)}
              </ToggleButtonGroup>
              <ToggleButtonGroup size="small" exclusive value={chartType} onChange={(_, v) => v && setChartType(v)}>
                <ToggleButton value="area">Area</ToggleButton>
                <ToggleButton value="bar">Bar</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          }>
          <Chart data={revenue} type={chartType} currency />
        </Panel>
        <Panel title="Provider Status" {...panel("providers")} empty={!providers.length}>
          <ResponsiveContainer width="100%" height={270}>
            <PieChart>
              <Pie data={providers} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}>
                {providers.map((x, i) => <Cell key={`${x.name}-${i}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => fmt(v)} />
            </PieChart>
          </ResponsiveContainer>
        </Panel>
      </Box>

      <Box sx={{ mb: 2.5, minWidth: 0 }}>
        <Panel title="Recent Bookings" {...panel("bookings")} empty={!bookings.length}
          actions={
            <Stack direction="row" spacing={1}>
              <TextField size="small" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search bookings..." />
              <Button size="small" variant="outlined" onClick={() => navigate("/admin/bookings")}>View all</Button>
            </Stack>
          }>
          {!shown.length ? <Typography textAlign="center" color="text.secondary" py={4}>No bookings match your search.</Typography> : (
            <TableContainer>
              <Table sx={{ minWidth: 650 }}>
                <TableHead>
                  <TableRow>{["ID", "Customer", "Service", "Amount", "Status", "Date"].map((h) => <TableCell key={h} sx={{ fontWeight: 800 }}>{h}</TableCell>)}</TableRow>
                </TableHead>
                <TableBody>
                  {shown.map((b, i) => (
                    <TableRow key={b.id ?? i} hover sx={{ cursor: b.id != null ? "pointer" : "default" }} onClick={() => b.id != null && navigate(`/admin/bookings/${b.id}`)}>
                      <TableCell>{b.id != null ? `#${b.id}` : "-"}</TableCell>
                      <TableCell>{b.customer}</TableCell>
                      <TableCell>{b.service}</TableCell>
                      <TableCell>{inr(b.amount)}</TableCell>
                      <TableCell><Chip size="small" label={b.status} color={statusColor(b.status)} /></TableCell>
                      <TableCell>{ago(b.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Panel>
      </Box>

      <Box sx={grid(280)}>
        <Panel title="Top Providers" {...panel("top")} empty={!top.length}>
          {top.map((p, i) => {
            const id = p.id ?? p.providerId;
            return (
              <Stack key={id ?? i} direction="row" justifyContent="space-between" alignItems="center" gap={1} py={1}
                sx={{ cursor: id != null ? "pointer" : "default" }} onClick={() => id != null && navigate(`/admin/providers/${id}`)}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={700} noWrap>{p.name || p.fullName || p.providerName || "Provider"}</Typography>
                  <Typography variant="caption" color="text.secondary">{p.rating != null ? `Rating: ${p.rating}` : "Top provider"}</Typography>
                </Box>
                <Chip size="small" color="success" label={`${fmt(p.completedBookings ?? p.totalBookings ?? p.jobs)} Jobs`} />
              </Stack>
            );
          })}
        </Panel>
        <Panel title="Service Demand" {...panel("demand")} empty={!demand.length}>
          <Chart data={demand} type="bar" color="#ff7a45" />
        </Panel>
        <Panel title="Recent Activity" {...panel("activities")} empty={!activities.length}>
          {activities.map((a, i) => (
            <Box key={a.id ?? i} py={1}>
              <Typography variant="body2" fontWeight={600}>{a.title || a.message || a.description || "Activity"}</Typography>
              <Typography variant="caption" color="text.secondary">{ago(a.timestamp || a.createdAt)}</Typography>
            </Box>
          ))}
        </Panel>
      </Box>

      <Box component="footer" sx={{ textAlign: "center", py: 2 }}>
        <Typography variant="body2" color="text.secondary">© 2026 Quickks. Fast. Reliable. On Time.</Typography>
      </Box>

      <Menu anchorEl={bell} open={Boolean(bell)} onClose={() => setBell(null)} PaperProps={{ sx: { width: 320, maxHeight: 420, bgcolor: darkMode ? "#1e293b" : "#fff", color: darkMode ? "#f1f5f9" : "#1e293b", border: "1px solid var(--dash-border, #e2e8f0)" } }}>
        {!alerts.length && <MenuItem disabled>No notifications available</MenuItem>}
        {alerts.length > 0 && <MenuItem onClick={() => markAllAlertsAsRead?.()}>Mark all as read</MenuItem>}
        {alerts.slice(0, 15).map((a, i) => (
          <MenuItem key={a.id ?? i} sx={{ whiteSpace: "normal", bgcolor: a.read ? "transparent" : "#eef2ff" }}
            onClick={() => { if (a.id != null) markAlertAsRead?.(a.id); setBell(null); }}>
            {a.title || a.message || "Notification"}
          </MenuItem>
        ))}
      </Menu>

      <Menu anchorEl={exportMenu} open={Boolean(exportMenu)} onClose={() => setExportMenu(null)} PaperProps={{ sx: { bgcolor: darkMode ? "#1e293b" : "#fff", color: darkMode ? "#f1f5f9" : "#1e293b" } }}>
        <MenuItem onClick={() => download("summary", [["Metric", "Value"], ...Object.entries(stats)])}>Summary CSV</MenuItem>
        <MenuItem onClick={() => download("bookings", [["ID", "Customer", "Service", "Amount", "Status", "Created"], ...bookings.map((b) => [b.id, b.customer, b.service, b.amount, b.status, b.createdAt])])}>Bookings CSV</MenuItem>
        <MenuItem onClick={() => download("revenue", [["Period", "Revenue"], ...revenue.map((r) => [r.name, r.value])])}>Revenue CSV</MenuItem>
      </Menu>

      <ToastContainer position="bottom-right" autoClose={3000} />
    </Box>
  );
}

export default function AdminDashboard({ darkMode = false }) {
  return (
    <ErrorBoundary>
      <DashboardView darkMode={darkMode} />
    </ErrorBoundary>
  );
}
