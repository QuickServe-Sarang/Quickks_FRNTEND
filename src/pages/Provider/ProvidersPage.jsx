// src/pages/admin/ProvidersPage.jsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import api from "../../api/api";
import Pagination from "../../components/Pagination";
import toast, { Toaster } from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaUserShield,
  FaSearch,
  FaSync,
  FaMapMarkerAlt,
  FaBriefcase,
  FaEnvelope,
  FaPhone,
  FaCheckCircle,
  FaExclamationTriangle,
  FaClock,
  FaUserTimes,
  FaSpinner,
  FaTimes,
  FaStar,
  FaCalendarAlt,
  FaBuilding,
  FaUserCheck,
  FaUserSlash
} from "react-icons/fa";
import { format } from "date-fns";

/* ==========================================================
   CONSTANTS
   ========================================================== */
// If your axios instance already has baseURL ending in /api/v1,
// change this to "/providers" (otherwise you get /api/v1/api/v1/... -> 404).
const API_BASE = "/api/v1/providers";

const DEBOUNCE_DELAY = 500;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100];

const PROVIDER_STATUS = {
  APPROVED: {
    label: "Verified",
    icon: FaCheckCircle,
    badge: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
  },
  ACTIVE: {
    label: "Active",
    icon: FaCheckCircle,
    badge: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
  },
  PENDING: {
    label: "Pending",
    icon: FaClock,
    badge: "bg-amber-500/10 text-amber-500 border-amber-500/20"
  },
  REJECTED: {
    label: "Rejected",
    icon: FaExclamationTriangle,
    badge: "bg-rose-500/10 text-rose-500 border-rose-500/20"
  },
  SUSPENDED: {
    label: "Suspended",
    icon: FaUserTimes,
    badge: "bg-red-500/10 text-red-500 border-red-500/20"
  },
  INACTIVE: {
    label: "Inactive",
    icon: FaUserSlash,
    badge: "bg-gray-500/10 text-gray-400 border-gray-500/20"
  }
};

// Tailwind needs full class names, so keep them spelled out here.
const TONE_CLASSES = {
  emerald:
    "bg-emerald-600/20 text-emerald-400 border-emerald-500/20 hover:bg-emerald-600 hover:text-white",
  rose: "bg-rose-600/20 text-rose-400 border-rose-500/20 hover:bg-rose-600 hover:text-white",
  red: "bg-red-600/20 text-red-400 border-red-500/20 hover:bg-red-600 hover:text-white"
};

const CONFIRM_BUTTON_CLASSES = {
  emerald: "bg-emerald-600 hover:bg-emerald-500",
  rose: "bg-rose-600 hover:bg-rose-500",
  red: "bg-red-600 hover:bg-red-500"
};

// action key -> what it does
const ACTIONS = {
  approve: {
    label: "Verify",
    endpoint: "approve",
    icon: FaCheckCircle,
    tone: "emerald",
    needsReason: false,
    title: "Verify this provider?",
    message: "The provider will be marked as verified and can start receiving bookings.",
    success: "Provider verified successfully"
  },
  activate: {
    label: "Activate",
    endpoint: "approve",
    icon: FaUserCheck,
    tone: "emerald",
    needsReason: false,
    title: "Activate this provider?",
    message: "The provider will be restored and can receive bookings again.",
    success: "Provider activated successfully"
  },
  reject: {
    label: "Reject",
    endpoint: "reject",
    icon: FaExclamationTriangle,
    tone: "rose",
    needsReason: true,
    title: "Reject this provider?",
    message: "Tell the provider why the application was rejected.",
    success: "Provider rejected"
  },
  suspend: {
    label: "Suspend",
    endpoint: "suspend",
    icon: FaUserTimes,
    tone: "red",
    needsReason: true,
    title: "Suspend this provider?",
    message: "The provider will not be able to receive bookings until reactivated.",
    success: "Provider suspended"
  }
};

const ACTIONS_BY_STATUS = {
  PENDING: ["approve", "reject"],
  REJECTED: ["approve"],
  APPROVED: ["suspend"],
  ACTIVE: ["suspend"],
  SUSPENDED: ["activate"],
  INACTIVE: ["activate"]
};

/* ==========================================================
   HELPERS
   ========================================================== */
const getId = (p) => p?.id ?? p?.providerId;
const getName = (p) => p?.fullName || p?.name || "Unknown Provider";
const getStatusConfig = (status) => PROVIDER_STATUS[status] || PROVIDER_STATUS.PENDING;
const getActions = (status) => ACTIONS_BY_STATUS[status] || ["approve"];

const getInitials = (name) => {
  if (!name) return "PR";
  return name
    .split(" ")
    .map((w) => w?.[0] || "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

const formatCurrency = (amount) => {
  if (amount == null || amount === "") return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

const formatDate = (value) => {
  if (!value) return "N/A";
  const d = new Date(value);
  return isNaN(d.getTime()) ? "N/A" : format(d, "MMM dd, yyyy");
};

const useEscape = (active, onClose) => {
  useEffect(() => {
    if (!active) return undefined;
    const handler = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [active, onClose]);
};

/* ==========================================================
   SMALL COMPONENTS
   ========================================================== */
const StatusBadge = ({ status, className = "" }) => {
  const cfg = getStatusConfig(status);
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-black border whitespace-nowrap ${cfg.badge} ${className}`}
    >
      <Icon className="text-xs" />
      {cfg.label}
    </span>
  );
};

const Avatar = ({ name, size = "h-10 w-10 text-xs" }) => (
  <div
    className={`${size} shrink-0 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-700 flex items-center justify-center text-white font-black`}
  >
    {getInitials(name)}
  </div>
);

const StatCard = ({ stat, onClick, isActive }) => {
  const Icon = stat.icon;
  const colorMap = {
    indigo: "border-indigo-500/20 bg-indigo-500/10 text-indigo-500",
    emerald: "border-emerald-500/20 bg-emerald-500/10 text-emerald-500",
    amber: "border-amber-500/20 bg-amber-500/10 text-amber-500",
    rose: "border-rose-500/20 bg-rose-500/10 text-rose-500",
    red: "border-red-500/20 bg-red-500/10 text-red-500"
  };

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={() => onClick(stat.filterValue)}
      aria-pressed={isActive}
      className={`text-left bg-[#0f172a] border rounded-xl p-4 transition-all ${
        isActive
          ? "ring-2 ring-indigo-500 border-indigo-500"
          : "border-slate-800 hover:border-slate-700"
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className={`p-2 rounded-lg ${colorMap[stat.color]}`}>
          <Icon className="text-lg" />
        </div>
        <span className="text-xs font-bold text-slate-400">{stat.percentage}%</span>
      </div>
      <p className="text-2xl font-bold text-white">{stat.count.toLocaleString()}</p>
      <p className="text-xs text-slate-500 mt-1">{stat.label}</p>
    </motion.button>
  );
};

// Action buttons for one provider (used in the table row and the mobile card)
const ActionButtons = ({ provider, busy, onAction, onDetails, full = false }) => (
  <div className={`flex gap-2 ${full ? "w-full" : "justify-end"} flex-wrap`}>
    {getActions(provider.status).map((key) => {
      const cfg = ACTIONS[key];
      return (
        <button
          key={key}
          type="button"
          disabled={busy}
          onClick={() => onAction(provider, key)}
          className={`px-4 py-2 border rounded-lg text-[10px] font-bold uppercase transition-all disabled:opacity-50 ${
            TONE_CLASSES[cfg.tone]
          } ${full ? "flex-1" : ""}`}
        >
          {busy ? <FaSpinner className="animate-spin mx-auto" /> : cfg.label}
        </button>
      );
    })}
    {onDetails && (
      <button
        type="button"
        onClick={() => onDetails(provider)}
        className={`px-4 py-2 bg-slate-700/50 text-slate-300 border border-slate-600 rounded-lg text-[10px] font-bold uppercase hover:bg-slate-700 transition-all ${
          full ? "flex-1" : ""
        }`}
      >
        Details
      </button>
    )}
  </div>
);

const InfoRow = ({ label, children }) => (
  <div>
    <span className="text-xs text-slate-500 block">{label}</span>
    <div className="text-sm text-white flex items-center gap-2">{children}</div>
  </div>
);

const SectionTitle = ({ children }) => (
  <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-3">{children}</h4>
);

/* ==========================================================
   DETAILS MODAL
   ========================================================== */
const ProviderDetailsModal = ({ provider, open, onClose, onAction, busy }) => {
  useEscape(open, onClose);

  return (
    <AnimatePresence>
      {open && provider && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="Provider details"
            className="bg-[#0f172a] border border-slate-800 rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-slate-800 flex justify-between items-start gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <Avatar name={getName(provider)} size="h-14 w-14 sm:h-16 sm:w-16 text-xl sm:text-2xl" />
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-xl font-bold text-white truncate">{getName(provider)}</h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <StatusBadge status={provider.status} />
                    <span className="text-xs text-slate-500 font-mono">ID: {getId(provider)}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="p-2 text-slate-400 hover:text-white transition-colors"
              >
                <FaTimes />
              </button>
            </div>

            {/* Content */}
            <div className="p-5 sm:p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <SectionTitle>Personal Information</SectionTitle>
                  <div className="space-y-3">
                    <InfoRow label="Full Name">{getName(provider)}</InfoRow>
                    <InfoRow label="Email">
                      <FaEnvelope className="text-indigo-500/50 text-xs shrink-0" />
                      <span className="break-all">{provider.email || "N/A"}</span>
                    </InfoRow>
                    <InfoRow label="Phone">
                      <FaPhone className="text-indigo-500/50 text-xs shrink-0" />
                      {provider.phone || "N/A"}
                    </InfoRow>
                  </div>
                </div>

                <div>
                  <SectionTitle>Professional Details</SectionTitle>
                  <div className="space-y-3">
                    <InfoRow label="Service Type">
                      <FaBriefcase className="text-indigo-500/50 text-xs shrink-0" />
                      {provider.serviceTypeDisplay || provider.serviceType || "General Service"}
                    </InfoRow>
                    {provider.businessName && (
                      <InfoRow label="Business Name">
                        <FaBuilding className="text-indigo-500/50 text-xs shrink-0" />
                        {provider.businessName}
                      </InfoRow>
                    )}
                    <InfoRow label="Experience">{provider.experienceYears || 0} years</InfoRow>
                    <InfoRow label="Base Price">
                      <span className="text-emerald-400 font-bold">{formatCurrency(provider.basePrice)}</span>
                    </InfoRow>
                  </div>
                </div>

                <div>
                  <SectionTitle>Location</SectionTitle>
                  <div className="space-y-3">
                    <InfoRow label="Area">
                      <FaMapMarkerAlt className="text-rose-500/50 text-xs shrink-0" />
                      {provider.area || "Not specified"}
                    </InfoRow>
                    {provider.city && <InfoRow label="City">{provider.city}</InfoRow>}
                  </div>
                </div>

                <div>
                  <SectionTitle>Statistics</SectionTitle>
                  <div className="space-y-3">
                    <InfoRow label="Rating">
                      <FaStar className="text-amber-400" />
                      {typeof provider.rating === "number" ? provider.rating.toFixed(1) : "New"}
                      <span className="text-xs text-slate-500">({provider.totalReviews || 0} reviews)</span>
                    </InfoRow>
                    <InfoRow label="Completed Jobs">{provider.completedJobs || 0}</InfoRow>
                    <InfoRow label="Total Earnings">
                      <span className="text-emerald-400 font-bold">{formatCurrency(provider.totalEarnings)}</span>
                    </InfoRow>
                    <InfoRow label="Joined">
                      <FaCalendarAlt className="text-indigo-500/50 text-xs shrink-0" />
                      {formatDate(provider.joinedAt || provider.createdAt)}
                    </InfoRow>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-5 sm:p-6 border-t border-slate-800 flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 bg-slate-700/50 text-slate-300 border border-slate-600 rounded-xl text-sm font-bold hover:bg-slate-700 transition-all"
              >
                Close
              </button>
              {getActions(provider.status).map((key) => {
                const cfg = ACTIONS[key];
                const Icon = cfg.icon;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={busy}
                    onClick={() => onAction(provider, key)}
                    className={`flex-1 py-2.5 border rounded-xl text-sm font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2 ${
                      TONE_CLASSES[cfg.tone]
                    }`}
                  >
                    {busy ? <FaSpinner className="animate-spin" /> : <Icon />}
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* ==========================================================
   CONFIRM MODAL (replaces window.prompt / window.confirm)
   ========================================================== */
const ConfirmActionModal = ({ pending, busy, onCancel, onConfirm }) => {
  const [reason, setReason] = useState("");
  const cfg = pending ? ACTIONS[pending.action] : null;

  useEffect(() => {
    if (pending) setReason("");
  }, [pending]);

  useEscape(Boolean(pending) && !busy, onCancel);

  const canSubmit = !busy && (!cfg?.needsReason || reason.trim().length > 0);

  return (
    <AnimatePresence>
      {pending && cfg && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => !busy && onCancel()}
        >
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={cfg.title}
            className="bg-[#0f172a] border border-slate-800 rounded-t-2xl sm:rounded-2xl w-full max-w-md p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-white">{cfg.title}</h3>
            <p className="text-sm text-slate-400 mt-1">
              <span className="text-slate-200 font-semibold">{getName(pending.provider)}</span>
            </p>
            <p className="text-sm text-slate-500 mt-3">{cfg.message}</p>

            {cfg.needsReason && (
              <div className="mt-4">
                <label htmlFor="action-reason" className="text-xs font-bold text-slate-400 block mb-1.5">
                  Reason (required)
                </label>
                <textarea
                  id="action-reason"
                  rows={3}
                  autoFocus
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Write a short reason..."
                  className="w-full bg-[#060b18] border border-slate-800 rounded-xl p-3 text-sm text-white placeholder:text-slate-600 focus:border-indigo-500 outline-none resize-none"
                />
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="flex-1 py-2.5 bg-slate-700/50 text-slate-300 border border-slate-600 rounded-xl text-sm font-bold hover:bg-slate-700 transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => onConfirm(reason.trim())}
                className={`flex-1 py-2.5 text-white rounded-xl text-sm font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2 ${
                  CONFIRM_BUTTON_CLASSES[cfg.tone]
                }`}
              >
                {busy && <FaSpinner className="animate-spin" />}
                {cfg.label}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* ==========================================================
   MAIN PAGE
   ========================================================== */
export default function ProvidersPage() {
  const [providers, setProviders] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [stats, setStats] = useState({ total: 0, approved: 0, active: 0, pending: 0, rejected: 0, suspended: 0 });

  const [selectedProvider, setSelectedProvider] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null); // { provider, action }
  const [actionLoading, setActionLoading] = useState({});

  const requestIdRef = useRef(0);

  /* ---------------- load providers ---------------- */
  const loadProviders = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestIdRef.current;
      if (!silent) setLoading(true);
      setError(null);

      try {
        const res = await api.get(API_BASE, {
          params: {
            page,
            size,
            search: debouncedSearch || undefined,
            status: filters.status || undefined
          }
        });
        if (requestId !== requestIdRef.current) return; // a newer request replaced this one

        const data = res.data?.data || res.data;
        const content = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
        setProviders(content);
        setTotalElements(data?.totalElements ?? content.length);
        setTotalPages(data?.totalPages ?? Math.ceil(content.length / size));
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        const message = err.response?.data?.message || err.message || "Failed to load providers";
        setError(message);
        toast.error(message);
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    },
    [page, size, debouncedSearch, filters.status]
  );

  /* ---------------- load statistics ---------------- */
  const loadStats = useCallback(async () => {
    try {
      const res = await api.get(`${API_BASE}/statistics`);
      const d = res.data?.data || res.data || {};
      setStats({
        total: d.total || 0,
        approved: d.approved ?? d.APPROVED ?? 0,
        active: d.active ?? d.ACTIVE ?? 0,
        pending: d.pending ?? d.PENDING ?? 0,
        rejected: d.rejected ?? d.REJECTED ?? 0,
        suspended: d.suspended ?? d.SUSPENDED ?? 0
      });
    } catch (err) {
      console.error("Failed to load provider stats:", err);
    }
  }, []);

  /* ---------------- effects ---------------- */
  // Only the search text is debounced
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
      setPage(0);
    }, DEBOUNCE_DELAY);
    return () => clearTimeout(t);
  }, [filters.search]);

  // One effect loads data whenever page / size / search / status changes
  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  /* ---------------- handlers ---------------- */
  const setStatusFilter = (status) => {
    setFilters((prev) => ({ ...prev, status: status || "" }));
    setPage(0);
  };

  const clearFilters = () => {
    setFilters({ search: "", status: "" });
    setDebouncedSearch("");
    setPage(0);
  };

  const handleRowsPerPageChange = (value) => {
    const n = Number(value?.target?.value ?? value);
    if (!n) return;
    setSize(n);
    setPage(0);
  };

  const openDetails = (provider) => {
    setSelectedProvider(provider);
    setDetailsOpen(true);
  };
  const closeDetails = useCallback(() => setDetailsOpen(false), []);
  const cancelAction = useCallback(() => setPendingAction(null), []);

  const requestAction = (provider, action) => setPendingAction({ provider, action });

  const confirmAction = async (reason) => {
    if (!pendingAction) return;
    const { provider, action } = pendingAction;
    const cfg = ACTIONS[action];
    const id = getId(provider);

    setActionLoading((prev) => ({ ...prev, [id]: true }));
    try {
      await api.post(`${API_BASE}/${id}/${cfg.endpoint}`, cfg.needsReason ? { reason } : {});
      toast.success(cfg.success);
      setPendingAction(null);
      setDetailsOpen(false);
      await Promise.all([loadProviders({ silent: true }), loadStats()]);
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${cfg.label.toLowerCase()} provider`);
    } finally {
      setActionLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  const refresh = () => {
    loadProviders();
    loadStats();
  };

  /* ---------------- derived ---------------- */
  const pct = (n) => (stats.total ? Math.round((n / stats.total) * 100) : 0);
  const statsCards = [
    { label: "Total", count: stats.total, icon: FaUserShield, color: "indigo", percentage: 100, filterValue: "" },
    { label: "Verified", count: stats.approved, icon: FaCheckCircle, color: "emerald", percentage: pct(stats.approved), filterValue: "APPROVED" },
    { label: "Active", count: stats.active, icon: FaUserCheck, color: "emerald", percentage: pct(stats.active), filterValue: "ACTIVE" },
    { label: "Pending", count: stats.pending, icon: FaClock, color: "amber", percentage: pct(stats.pending), filterValue: "PENDING" },
    { label: "Rejected", count: stats.rejected, icon: FaExclamationTriangle, color: "rose", percentage: pct(stats.rejected), filterValue: "REJECTED" },
    { label: "Suspended", count: stats.suspended, icon: FaUserTimes, color: "red", percentage: pct(stats.suspended), filterValue: "SUSPENDED" }
  ];

  const hasActiveFilters = Boolean(filters.search || filters.status);
  const selectedBusy = Boolean(actionLoading[getId(selectedProvider)]);
  const pendingBusy = pendingAction ? Boolean(actionLoading[getId(pendingAction.provider)]) : false;

  /* ==========================================================
     RENDER
     ========================================================== */
  return (
    <div className="min-h-screen bg-[#060b18] p-4 md:p-8 text-slate-300">
      <Toaster position="bottom-right" />

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-5">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="p-3 sm:p-4 bg-indigo-600/20 rounded-2xl border border-indigo-500/20">
              <FaUserShield className="text-indigo-500 text-2xl sm:text-3xl" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Partner Registry</h1>
              <p className="text-sm text-slate-500 mt-1">
                Managing {totalElements.toLocaleString()} service professionals
              </p>
            </div>
          </div>

          <div className="flex gap-3 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-80 lg:flex-none">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                aria-label="Search providers"
                className="w-full bg-[#0f172a] border border-slate-800 rounded-xl py-3 pl-11 pr-4 focus:border-indigo-500 outline-none text-sm text-white placeholder:text-slate-600"
                placeholder="Search by name, email, or phone..."
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              />
            </div>
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              aria-label="Refresh"
              className="p-3 bg-slate-800 rounded-xl hover:bg-slate-700 transition-all disabled:opacity-50"
            >
              <FaSync className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-4 bg-red-900/30 border border-red-700 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-red-400 text-sm">
              <FaExclamationTriangle className="shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => loadProviders()}
              className="text-sm text-red-400 hover:text-red-300 underline shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Stat cards (also act as status filters) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
          {statsCards.map((stat) => (
            <StatCard
              key={stat.label}
              stat={stat}
              onClick={setStatusFilter}
              isActive={filters.status === stat.filterValue}
            />
          ))}
        </div>

        {hasActiveFilters && (
          <div className="mb-4">
            <button
              type="button"
              onClick={clearFilters}
              className="px-5 py-2 rounded-full text-[10px] font-black tracking-widest bg-rose-500/10 border border-rose-500/20 text-rose-500 hover:bg-rose-500/20 transition-all"
            >
              CLEAR FILTERS
            </button>
          </div>
        )}

        {/* List */}
        <div className="bg-[#0f172a] rounded-2xl md:rounded-3xl border border-slate-800 overflow-hidden mt-2">
          {loading && providers.length === 0 ? (
            <div className="py-32 text-center">
              <FaSpinner className="animate-spin text-indigo-500 text-4xl mx-auto mb-4" />
              <span className="text-xs text-slate-500">Loading partners...</span>
            </div>
          ) : providers.length === 0 ? (
            <div className="py-28 text-center px-4">
              <FaUserShield className="mx-auto text-4xl text-slate-700 mb-4" />
              <p className="text-slate-400">No providers found</p>
              <p className="text-xs text-slate-500 mt-2">
                {error ? "Check your connection" : "Try adjusting your filters"}
              </p>
            </div>
          ) : (
            <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-900/50 text-[10px] uppercase tracking-[0.2em] text-slate-500 font-bold border-b border-slate-800">
                    <tr>
                      <th className="px-6 py-4">Partner / ID</th>
                      <th className="px-6 py-4">Service Details</th>
                      <th className="px-6 py-4">Contact</th>
                      <th className="px-6 py-4">Operation Area</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {providers.map((provider) => {
                      const id = getId(provider);
                      const name = getName(provider);
                      return (
                        <tr
                          key={id}
                          className="hover:bg-slate-800/20 cursor-pointer"
                          onClick={() => openDetails(provider)}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <Avatar name={name} />
                              <div className="min-w-0">
                                <div className="font-bold text-white text-sm">{name}</div>
                                <div className="text-[10px] text-slate-500 font-mono">ID: {id}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-sm text-slate-300">
                              <FaBriefcase className="text-indigo-500/50 text-xs" />
                              {provider.serviceTypeDisplay || provider.serviceType || "General Service"}
                            </div>
                            {provider.experienceYears > 0 && (
                              <div className="text-[10px] text-slate-500 mt-1">{provider.experienceYears} years exp</div>
                            )}
                            {provider.businessName && (
                              <div className="text-[10px] text-slate-500 mt-1">
                                <FaBuilding className="inline mr-1 text-xs" />
                                {provider.businessName}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-slate-300">{provider.email || "N/A"}</div>
                            <div className="text-xs text-slate-500">{provider.phone || "N/A"}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-sm text-slate-400">
                              <FaMapMarkerAlt className="text-rose-500/50 text-xs" />
                              {provider.area || "Not specified"}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={provider.status} />
                          </td>
                          <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                            <ActionButtons
                              provider={provider}
                              busy={Boolean(actionLoading[id])}
                              onAction={requestAction}
                              onDetails={openDetails}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-slate-800/50">
                {providers.map((provider) => {
                  const id = getId(provider);
                  const name = getName(provider);
                  return (
                    <div key={id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar name={name} />
                          <div className="min-w-0">
                            <div className="font-bold text-white text-sm truncate">{name}</div>
                            <div className="text-[10px] text-slate-500 font-mono">ID: {id}</div>
                          </div>
                        </div>
                        <StatusBadge status={provider.status} />
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 text-sm text-slate-400">
                        <div className="flex items-center gap-2">
                          <FaBriefcase className="text-indigo-500/50 text-xs shrink-0" />
                          {provider.serviceTypeDisplay || provider.serviceType || "General Service"}
                        </div>
                        <div className="flex items-center gap-2">
                          <FaMapMarkerAlt className="text-rose-500/50 text-xs shrink-0" />
                          {provider.area || "Not specified"}
                        </div>
                        <div className="flex items-center gap-2 break-all">
                          <FaEnvelope className="text-indigo-500/50 text-xs shrink-0" />
                          {provider.email || "N/A"}
                        </div>
                        <div className="flex items-center gap-2">
                          <FaPhone className="text-indigo-500/50 text-xs shrink-0" />
                          {provider.phone || "N/A"}
                        </div>
                      </div>

                      <ActionButtons
                        full
                        provider={provider}
                        busy={Boolean(actionLoading[id])}
                        onAction={requestAction}
                        onDetails={openDetails}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 0 && (
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-between items-center">
            <p className="text-[10px] text-slate-500">
              Page {page + 1} of {totalPages} • {totalElements} total
            </p>
            <Pagination
              page={page}
              totalPages={totalPages}
              onChange={setPage}
              rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
              rowsPerPage={size}
              onRowsPerPageChange={handleRowsPerPageChange}
            />
          </div>
        )}
      </div>

      <ProviderDetailsModal
        provider={selectedProvider}
        open={detailsOpen}
        onClose={closeDetails}
        onAction={requestAction}
        busy={selectedBusy}
      />

      <ConfirmActionModal
        pending={pendingAction}
        busy={pendingBusy}
        onCancel={cancelAction}
        onConfirm={confirmAction}
      />
    </div>
  );
}
