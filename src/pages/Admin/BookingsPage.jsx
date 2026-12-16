// src/pages/Admin/BookingsPage.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "../../api/api";
import Pagination from "../../components/common/Pagination";
import { motion, AnimatePresence } from "framer-motion";
import { format, isToday, isTomorrow, isValid, parseISO } from "date-fns";
import toast, { Toaster } from "react-hot-toast";
import "./BookingsPage.css";
import {
  FaBolt,
  FaBuilding,
  FaCalendarDay,
  FaCheckCircle,
  FaCheckDouble,
  FaClock,
  FaEnvelope,
  FaExclamationTriangle,
  FaEye,
  FaFileExport,
  FaFilter,
  FaInbox,
  FaMapMarkerAlt,
  FaMicrochip,
  FaMoneyBillWave,
  FaPhone,
  FaPrint,
  FaRegClock,
  FaSearch,
  FaShieldAlt,
  FaSpinner,
  FaSync,
  FaTag,
  FaTimes,
  FaTimesCircle,
  FaTrash,
  FaUser,
  FaUserCheck,
  FaWallet
} from "react-icons/fa";
import { useDashboardSocket } from "../../hooks/useDashboardSocket";
import { useNotifications } from "../../contexts/NotificationContext";

/* ==========================================================
   CONSTANTS
   ========================================================== */
// If your axios instance already has baseURL ending in /api/v1,
// change this to "/bookings" (otherwise you get /api/v1/api/v1/... -> 404).
const API_BASE = "/api/v1/bookings";

const DEBOUNCE_MS = 500;
const REFRESH_MS = 30000;
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100];
const DEFAULT_SORT = "createdAt,desc";

const SERVICE_TYPES = [
  "Plumbing",
  "Electrical",
  "Cleaning",
  "Carpentry",
  "Painting",
  "AC Repair",
  "Appliance Repair",
  "Pest Control"
];

const SORT_OPTIONS = [
  { value: "createdAt,desc", label: "Newest first" },
  { value: "createdAt,asc", label: "Oldest first" },
  { value: "totalAmount,desc", label: "Highest amount" },
  { value: "totalAmount,asc", label: "Lowest amount" },
  { value: "scheduledAt,asc", label: "Earliest schedule" },
  { value: "scheduledAt,desc", label: "Latest schedule" }
];

const EMPTY_FILTERS = { status: "", serviceType: "", date: "", minAmount: "", maxAmount: "" };

// Tailwind needs full class names, so they are spelled out here.
const TONES = {
  amber: { badge: "bg-amber-500/10 text-amber-300 border-amber-500/25", text: "text-amber-300", box: "bg-amber-500/10 text-amber-300" },
  indigo: { badge: "bg-indigo-500/10 text-indigo-300 border-indigo-500/25", text: "text-indigo-300", box: "bg-indigo-500/10 text-indigo-300" },
  emerald: { badge: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25", text: "text-emerald-300", box: "bg-emerald-500/10 text-emerald-300" },
  cyan: { badge: "bg-cyan-500/10 text-cyan-300 border-cyan-500/25", text: "text-cyan-300", box: "bg-cyan-500/10 text-cyan-300" },
  rose: { badge: "bg-rose-500/10 text-rose-300 border-rose-500/25", text: "text-rose-300", box: "bg-rose-500/10 text-rose-300" },
  gray: { badge: "bg-slate-500/10 text-slate-300 border-slate-500/25", text: "text-slate-300", box: "bg-slate-500/10 text-slate-300" }
};

const STATUS_CONFIG = {
  REQUESTED: { label: "Requested", tone: "amber", icon: FaRegClock, progress: 10 },
  PENDING: { label: "Pending", tone: "amber", icon: FaClock, progress: 10 },
  PAYMENT_PENDING: { label: "Payment pending", tone: "amber", icon: FaMoneyBillWave, progress: 15 },
  ASSIGNED: { label: "Assigned", tone: "indigo", icon: FaUserCheck, progress: 30 },
  ACCEPTED: { label: "Accepted", tone: "emerald", icon: FaCheckCircle, progress: 45 },
  STARTED: { label: "In progress", tone: "cyan", icon: FaSpinner, progress: 60 },
  PROVIDER_STARTED: { label: "Provider started", tone: "cyan", icon: FaShieldAlt, progress: 65 },
  COMPLETED_BY_PROVIDER: { label: "Completed by provider", tone: "emerald", icon: FaCheckCircle, progress: 90 },
  COMPLETED: { label: "Completed", tone: "emerald", icon: FaCheckDouble, progress: 100 },
  CANCELLED: { label: "Cancelled", tone: "rose", icon: FaTimesCircle, progress: 0 },
  REJECTED: { label: "Rejected", tone: "rose", icon: FaTimesCircle, progress: 0 },
  EXPIRED: { label: "Expired", tone: "gray", icon: FaTimesCircle, progress: 0 }
};

const STATUS_OPTIONS = Object.keys(STATUS_CONFIG);
const PENDING_STATUSES = ["PENDING", "REQUESTED", "PAYMENT_PENDING"];
const ACTIVE_STATUSES = ["ASSIGNED", "ACCEPTED", "STARTED", "PROVIDER_STARTED"];
const DONE_STATUSES = ["COMPLETED", "COMPLETED_BY_PROVIDER"];

// Static circuit pattern for the background (one element, no animation cost)
const CIRCUIT_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" fill="none" stroke="#22d3ee" stroke-width="1"><path d="M0 60h70l20 20h60l20-20h70"/><path d="M0 180h40l20-20h80l20 20h80"/><path d="M120 0v40l20 20v60l-20 20v100"/><circle cx="70" cy="60" r="3" fill="#22d3ee"/><circle cx="170" cy="60" r="3" fill="#22d3ee"/><circle cx="60" cy="160" r="3" fill="#22d3ee"/><circle cx="140" cy="160" r="3" fill="#22d3ee"/><circle cx="120" cy="120" r="4"/></svg>`
);
const CIRCUIT_BG = `url("data:image/svg+xml,${CIRCUIT_SVG}")`;

const FIELD_CLASS =
  "w-full rounded-xl border border-slate-700/60 bg-slate-900/60 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/10 placeholder:text-slate-500 [&>option]:bg-slate-900";

/* ==========================================================
   HELPERS
   ========================================================== */
const getId = (b) => b?.bookingId ?? b?.id;
const shortId = (id) => String(id ?? "").slice(-8).toUpperCase();
const getAmount = (b) => b?.totalAmount ?? b?.amount ?? 0;
const getStatus = (s) => STATUS_CONFIG[s] || { label: s || "Unknown", tone: "gray", icon: FaClock, progress: 0 };
const stop = (e) => e.stopPropagation();

const toDate = (value) => {
  if (!value) return null;
  const d = typeof value === "string" ? parseISO(value) : new Date(value);
  return isValid(d) ? d : null;
};

const formatDateTime = (value) => {
  const d = toDate(value);
  return d ? format(d, "dd MMM yyyy, h:mm a") : "TBD";
};

const formatSchedule = (value) => {
  const d = toDate(value);
  if (!d) return { day: "Unscheduled", time: "" };
  const time = format(d, "h:mm a");
  if (isToday(d)) return { day: "Today", time };
  if (isTomorrow(d)) return { day: "Tomorrow", time };
  return { day: format(d, "dd MMM yyyy"), time };
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

// Prevents spreadsheet formula injection when the CSV is opened in Excel
const csvCell = (value) => {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

const useDebouncedValue = (value, delay) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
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
const StatusBadge = ({ status }) => {
  const cfg = getStatus(status);
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold ${TONES[cfg.tone].badge}`}
    >
      <Icon className="text-[10px]" />
      {cfg.label}
    </span>
  );
};

const StatCard = ({ title, value, hint, icon: Icon, tone = "cyan" }) => (
  <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#0a1222]/80 p-4">
    <div className="absolute inset-y-0 left-0 w-0.5 bg-gradient-to-b from-cyan-400/70 to-blue-500/10" />
    <div className="flex items-center justify-between">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</p>
      <span className={`grid h-8 w-8 place-items-center rounded-lg ${TONES[tone].box}`}>
        <Icon className="text-sm" />
      </span>
    </div>
    <p className="mt-2 text-2xl font-bold text-white">{value}</p>
    <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>
  </div>
);

const Section = ({ icon: Icon, title, children }) => (
  <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
    <div className="mb-3 flex items-center gap-2 text-slate-500">
      <Icon className="text-xs" />
      <p className="text-[11px] font-semibold uppercase tracking-wider">{title}</p>
    </div>
    {children}
  </div>
);

const ContactLine = ({ icon: Icon, children }) => (
  <p className="mt-1.5 flex items-start gap-2 text-xs text-slate-400">
    <Icon className="mt-0.5 shrink-0 text-[11px]" />
    <span className="break-words">{children}</span>
  </p>
);

/* ---------- Confirm dialog (replaces window.confirm) ---------- */
const ConfirmDialog = ({ dialog, busy, onCancel, onConfirm }) => {
  useEscape(Boolean(dialog) && !busy, onCancel);
  return (
    <AnimatePresence>
      {dialog && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="bk-noprint fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => !busy && onCancel()}
        >
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            role="alertdialog"
            aria-modal="true"
            aria-label={dialog.title}
            className="w-full max-w-md rounded-t-2xl border border-slate-700/60 bg-[#0a1222] p-5 sm:rounded-2xl sm:p-6"
            onClick={stop}
          >
            <h3 className="text-lg font-bold text-white">{dialog.title}</h3>
            <p className="mt-2 text-sm text-slate-400">{dialog.message}</p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800/60 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onConfirm}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 ${
                  dialog.danger ? "bg-rose-600 hover:bg-rose-500" : "bg-cyan-600 hover:bg-cyan-500"
                }`}
              >
                {busy && <FaSpinner className="animate-spin" />}
                {dialog.confirmLabel || "Confirm"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* ---------- Details modal ---------- */
const BookingDetailsModal = ({ booking, onClose, onStatusUpdate, onDelete }) => {
  const [status, setStatus] = useState(booking.status);
  const [updating, setUpdating] = useState(false);
  useEscape(true, onClose);

  const cfg = getStatus(booking.status);
  const progress = cfg.progress;
  const barColor = progress >= 80 ? "bg-emerald-400" : progress >= 50 ? "bg-cyan-400" : "bg-amber-400";

  const apply = async () => {
    setUpdating(true);
    const ok = await onStatusUpdate(getId(booking), status);
    setUpdating(false);
    if (ok) onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="bk-noprint fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        role="dialog"
        aria-modal="true"
        aria-label="Booking details"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-slate-700/60 bg-[#0a1222] shadow-2xl sm:rounded-2xl"
        onClick={stop}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-800 bg-[#0a1222]/95 p-5 backdrop-blur sm:p-6">
          <div>
            <h2 className="text-lg font-bold text-white sm:text-xl">Booking details</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-cyan-300">#{shortId(getId(booking))}</span>
              <StatusBadge status={booking.status} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <FaTimes />
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Section icon={FaMoneyBillWave} title="Amount">
              <p className="text-2xl font-bold text-emerald-300">{formatCurrency(getAmount(booking))}</p>
            </Section>
            <Section icon={FaCalendarDay} title="Scheduled">
              <p className="text-sm font-semibold text-white">{formatDateTime(booking.scheduledAt)}</p>
            </Section>
          </div>

          {/* Progress */}
          {progress > 0 ? (
            <div>
              <div className="mb-1.5 flex justify-between text-xs text-slate-500">
                <span>Progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${progress}%` }} />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">This booking is {cfg.label.toLowerCase()}.</p>
          )}

          {/* Update status */}
          <Section icon={FaSync} title="Update status">
            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                aria-label="New status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={updating}
                className={FIELD_CLASS}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {getStatus(s).label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={apply}
                disabled={updating || status === booking.status}
                className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-cyan-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {updating && <FaSpinner className="animate-spin" />}
                Apply
              </button>
            </div>
          </Section>

          <div className="grid gap-4 sm:grid-cols-2">
            <Section icon={FaTag} title="Service">
              <p className="font-semibold text-white">{booking.serviceType || "N/A"}</p>
              {booking.description && <p className="mt-1 text-xs text-slate-400">{booking.description}</p>}
              {booking.area && <ContactLine icon={FaMapMarkerAlt}>{booking.area}</ContactLine>}
              {booking.address && <ContactLine icon={FaMapMarkerAlt}>{booking.address}</ContactLine>}
            </Section>

            <Section icon={FaUser} title="Customer">
              <p className="font-semibold text-white">{booking.customerName || "N/A"}</p>
              {booking.customerEmail && <ContactLine icon={FaEnvelope}>{booking.customerEmail}</ContactLine>}
              {booking.customerPhone && <ContactLine icon={FaPhone}>{booking.customerPhone}</ContactLine>}
            </Section>
          </div>

          <Section icon={FaBuilding} title="Provider">
            {booking.providerName ? (
              <>
                <p className="font-semibold text-white">{booking.providerName}</p>
                {booking.providerPhone && <ContactLine icon={FaPhone}>{booking.providerPhone}</ContactLine>}
                {booking.providerEmail && <ContactLine icon={FaEnvelope}>{booking.providerEmail}</ContactLine>}
              </>
            ) : (
              <p className="text-sm text-slate-500">No provider assigned yet</p>
            )}
          </Section>

          {(booking.notes || booking.createdAt) && (
            <Section icon={FaClock} title="Additional information">
              {booking.notes && <p className="mb-2 text-xs text-slate-400">{booking.notes}</p>}
              <div className="grid grid-cols-1 gap-1 text-[11px] text-slate-500 sm:grid-cols-2">
                <span>Created: {formatDateTime(booking.createdAt)}</span>
                {booking.updatedAt && booking.updatedAt !== booking.createdAt && (
                  <span>Updated: {formatDateTime(booking.updatedAt)}</span>
                )}
              </div>
            </Section>
          )}

          <div className="border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => onDelete(booking)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 py-2.5 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/10"
            >
              <FaTrash className="text-xs" /> Delete booking
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

/* ---------- Bulk actions ---------- */
const BulkActionsBar = ({ count, onClear, onStatus, onDelete }) => (
  <div className="bk-noprint pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
    <motion.div
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 40, opacity: 0 }}
      className="pointer-events-auto flex w-full max-w-xl flex-wrap items-center gap-2 rounded-2xl border border-slate-700 bg-[#0d1830]/95 p-3 shadow-2xl backdrop-blur"
    >
      <span className="px-1 text-sm font-semibold text-white">{count} selected</span>
      <select
        aria-label="Set status for selected bookings"
        value=""
        onChange={(e) => e.target.value && onStatus(e.target.value)}
        className="min-w-[9rem] flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white outline-none sm:flex-none"
      >
        <option value="" disabled>
          Set status…
        </option>
        {STATUS_OPTIONS.map((s) => (
          <option key={s} value={s}>
            {getStatus(s).label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onDelete}
        className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
      >
        Delete
      </button>
      <button
        type="button"
        onClick={onClear}
        className="rounded-xl bg-slate-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-600"
      >
        Clear
      </button>
    </motion.div>
  </div>
);

/* ---------- Row (desktop) and card (mobile) ---------- */
const BookingRow = ({ booking, selected, onSelect, onView, onDelete }) => {
  const id = getId(booking);
  const sched = formatSchedule(booking.scheduledAt);
  return (
    <tr
      onClick={() => onView(booking)}
      className={`cursor-pointer transition-colors hover:bg-cyan-400/[0.04] ${selected ? "bg-cyan-400/[0.07]" : ""}`}
    >
      <td className="w-10 px-4 py-3" onClick={stop}>
        <input
          type="checkbox"
          aria-label={`Select booking ${shortId(id)}`}
          checked={selected}
          onChange={() => onSelect(id)}
          className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-cyan-500"
        />
      </td>
      <td className="px-4 py-3">
        <span className="rounded border border-cyan-400/15 bg-cyan-400/5 px-2 py-1 font-mono text-xs text-cyan-300">
          #{shortId(id)}
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm font-medium text-white">{booking.serviceType || "N/A"}</div>
        <div className="text-[11px] text-slate-500">{booking.area || "—"}</div>
      </td>
      <td className="px-4 py-3">
        <div className="text-sm text-white">{booking.customerName || "N/A"}</div>
        <div className="text-[11px] text-slate-500">{booking.customerEmail || ""}</div>
      </td>
      <td className="px-4 py-3 text-sm text-slate-300">{booking.providerName || <span className="text-slate-500">Unassigned</span>}</td>
      <td className="px-4 py-3">
        <div className="text-sm text-white">{sched.day}</div>
        <div className="text-[11px] text-slate-500">{sched.time}</div>
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={booking.status} />
      </td>
      <td className="px-4 py-3 text-right text-sm font-semibold text-emerald-300">{formatCurrency(getAmount(booking))}</td>
      <td className="px-4 py-3" onClick={stop}>
        <div className="flex justify-end gap-1">
          <button
            type="button"
            onClick={() => onView(booking)}
            title="View details"
            aria-label="View details"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <FaEye className="text-sm" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(booking)}
            title="Delete"
            aria-label="Delete booking"
            className="rounded-lg p-2 text-rose-400 transition hover:bg-rose-500/10"
          >
            <FaTrash className="text-sm" />
          </button>
        </div>
      </td>
    </tr>
  );
};

const BookingCard = ({ booking, selected, onSelect, onView, onDelete }) => {
  const id = getId(booking);
  const sched = formatSchedule(booking.scheduledAt);
  return (
    <div
      className={`rounded-xl border p-4 ${
        selected ? "border-cyan-400/40 bg-cyan-400/[0.05]" : "border-slate-800 bg-slate-900/40"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <input
            type="checkbox"
            aria-label={`Select booking ${shortId(id)}`}
            checked={selected}
            onChange={() => onSelect(id)}
            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-800 accent-cyan-500"
          />
          <div className="min-w-0">
            <p className="truncate font-semibold text-white">{booking.serviceType || "N/A"}</p>
            <p className="font-mono text-[11px] text-cyan-300">#{shortId(id)}</p>
          </div>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div>
          <p className="text-slate-500">Customer</p>
          <p className="truncate text-slate-200">{booking.customerName || "N/A"}</p>
        </div>
        <div>
          <p className="text-slate-500">Provider</p>
          <p className="truncate text-slate-200">{booking.providerName || "Unassigned"}</p>
        </div>
        <div>
          <p className="text-slate-500">Scheduled</p>
          <p className="text-slate-200">
            {sched.day}
            {sched.time && `, ${sched.time}`}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Amount</p>
          <p className="font-semibold text-emerald-300">{formatCurrency(getAmount(booking))}</p>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => onView(booking)}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/50 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
        >
          <FaEye /> Details
        </button>
        <button
          type="button"
          onClick={() => onDelete(booking)}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-rose-500/30 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/10"
        >
          <FaTrash /> Delete
        </button>
      </div>
    </div>
  );
};

const SkeletonRows = () => (
  <div className="space-y-3 p-4" aria-label="Loading bookings">
    {[1, 2, 3, 4, 5, 6].map((i) => (
      <div key={i} className="h-14 rounded-xl bg-slate-800/50 motion-safe:animate-pulse" />
    ))}
  </div>
);

/* ==========================================================
   MAIN PAGE
   ========================================================== */
export default function BookingsPage() {
  const { addNotification } = useNotifications();

  // ---------- data ----------
  const [bookings, setBookings] = useState([]);
  const [totals, setTotals] = useState({ pages: 0, elements: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  // ---------- filters / paging ----------
  const [size, setSize] = useState(10);
  const [sortBy, setSortBy] = useState(DEFAULT_SORT);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [searchTerm, setSearchTerm] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const debouncedSearch = useDebouncedValue(searchTerm.trim(), DEBOUNCE_MS);
  const debouncedMin = useDebouncedValue(filters.minAmount, DEBOUNCE_MS);
  const debouncedMax = useDebouncedValue(filters.maxAmount, DEBOUNCE_MS);

  // The page automatically falls back to 0 whenever any filter/sort/size changes,
  // without an extra effect and without a second request.
  const queryKey = JSON.stringify([
    debouncedSearch,
    filters.status,
    filters.serviceType,
    filters.date,
    debouncedMin,
    debouncedMax,
    sortBy,
    size
  ]);
  const [pageState, setPageState] = useState({ page: 0, key: queryKey });
  const page = pageState.key === queryKey ? pageState.page : 0;
  const setPage = useCallback((p) => setPageState({ page: p, key: queryKey }), [queryKey]);

  // ---------- UI ----------
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [dialog, setDialog] = useState(null); // { title, message, confirmLabel, danger, run }
  const [dialogBusy, setDialogBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  // ---------- refs ----------
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const loadRef = useRef(() => {});
  const notifyRef = useRef(addNotification);
  const bookingsRef = useRef([]);
  const lastNewIdRef = useRef(null);

  useEffect(() => {
    notifyRef.current = addNotification;
  }, [addNotification]);

  useEffect(() => {
    bookingsRef.current = bookings;
  }, [bookings]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /* ---------------- load bookings ---------------- */
  const params = useMemo(
    () => ({
      page,
      size,
      sort: sortBy,
      status: filters.status || undefined,
      serviceType: filters.serviceType || undefined,
      date: filters.date || undefined,
      minAmount: debouncedMin || undefined,
      maxAmount: debouncedMax || undefined,
      search: debouncedSearch || undefined
    }),
    [page, size, sortBy, filters.status, filters.serviceType, filters.date, debouncedMin, debouncedMax, debouncedSearch]
  );

  const loadBookings = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestIdRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await api.get(API_BASE, { params });
        if (!mountedRef.current || requestId !== requestIdRef.current) return; // stale response

        const data = res.data?.data || res.data;
        const content = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
        setBookings(content);
        setTotals({
          pages: data?.totalPages ?? Math.ceil(content.length / size),
          elements: data?.totalElements ?? content.length
        });
        setLastUpdated(new Date());
        setError(null);
      } catch (err) {
        if (!mountedRef.current || requestId !== requestIdRef.current) return;
        const message = err.response?.data?.message || "Failed to load bookings";
        if (!silent) {
          setError(message);
          toast.error(message);
          notifyRef.current?.({ type: "error", title: "Loading failed", message });
        }
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [params, size]
  );

  useEffect(() => {
    loadRef.current = loadBookings;
    loadBookings();
  }, [loadBookings]);

  // Auto-refresh always calls the latest loader (current page + filters)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) loadRef.current({ silent: true });
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  // Selection belongs to one page/filter combination only
  useEffect(() => {
    setSelectedIds(new Set());
  }, [queryKey, page]);

  /* ---------------- realtime ---------------- */
  const handleBookingUpdate = useCallback((data) => {
    const id = getId(data);
    if (!id) return;

    const known = bookingsRef.current.some((b) => getId(b) === id);
    if (known) {
      setBookings((prev) => prev.map((b) => (getId(b) === id ? { ...b, ...data } : b)));
      setSelectedBooking((prev) => (prev && getId(prev) === id ? { ...prev, ...data } : prev));
      toast(`Booking #${shortId(id)} is now ${getStatus(data.status).label}`, { icon: "⚡" });
    } else {
      loadRef.current({ silent: true });
    }
  }, []);

  const { newBooking } = useDashboardSocket({ onBookingUpdate: handleBookingUpdate });

  useEffect(() => {
    const id = getId(newBooking);
    if (!id || lastNewIdRef.current === id) return;
    lastNewIdRef.current = id;
    notifyRef.current?.({
      type: "info",
      title: "New booking",
      message: `New ${newBooking.serviceType || ""} booking received`.replace("  ", " "),
      duration: 5000
    });
    toast.success(`New booking received${newBooking.serviceType ? `: ${newBooking.serviceType}` : ""}`);
    loadRef.current({ silent: true });
  }, [newBooking]);

  /* ---------------- actions ---------------- */
  const reload = () => loadRef.current({ silent: true });

  const updateBookingStatus = async (id, status) => {
    try {
      await api.patch(`${API_BASE}/${id}/status`, { status });
      toast.success(`Booking #${shortId(id)} set to ${getStatus(status).label}`);
      await reload();
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update booking status");
      return false;
    }
  };

  const deleteBookings = async (ids) => {
    try {
      if (ids.length === 1) await api.delete(`${API_BASE}/${ids[0]}`);
      else await api.delete(`${API_BASE}/bulk`, { data: { bookingIds: ids } });
      toast.success(ids.length === 1 ? "Booking deleted" : `${ids.length} bookings deleted`);
      setSelectedBooking(null);
      setSelectedIds(new Set());
      // deleted the whole last page -> go one page back
      if (page > 0 && ids.length >= bookingsRef.current.length) setPage(page - 1);
      else await reload();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete");
    }
  };

  const bulkUpdateStatus = async (ids, status) => {
    try {
      await api.patch(`${API_BASE}/bulk/status`, { bookingIds: ids, status });
      toast.success(`${ids.length} booking(s) updated`);
      setSelectedIds(new Set());
      await reload();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update bookings");
    }
  };

  const askDelete = (booking) =>
    setDialog({
      title: "Delete this booking?",
      message: `Booking #${shortId(getId(booking))} will be permanently deleted. This can’t be undone.`,
      confirmLabel: "Delete",
      danger: true,
      run: () => deleteBookings([getId(booking)])
    });

  const askBulkDelete = () => {
    const ids = Array.from(selectedIds);
    setDialog({
      title: `Delete ${ids.length} booking(s)?`,
      message: "The selected bookings will be permanently deleted. This can’t be undone.",
      confirmLabel: "Delete all",
      danger: true,
      run: () => deleteBookings(ids)
    });
  };

  const askBulkStatus = (status) => {
    const ids = Array.from(selectedIds);
    setDialog({
      title: `Update ${ids.length} booking(s)?`,
      message: `The selected bookings will be set to “${getStatus(status).label}”.`,
      confirmLabel: "Update",
      run: () => bulkUpdateStatus(ids, status)
    });
  };

  const confirmDialog = async () => {
    if (!dialog) return;
    setDialogBusy(true);
    await dialog.run();
    setDialogBusy(false);
    setDialog(null);
  };
  const cancelDialog = useCallback(() => setDialog(null), []);

  /* ---------------- selection ---------------- */
  const toggleSelect = (id) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allSelected = bookings.length > 0 && bookings.every((b) => selectedIds.has(getId(b)));
  const toggleSelectAll = () =>
    setSelectedIds(allSelected ? new Set() : new Set(bookings.map((b) => getId(b))));

  /* ---------------- filters ---------------- */
  const updateFilter = (patch) => setFilters((prev) => ({ ...prev, ...patch }));
  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setSearchTerm("");
    setSortBy(DEFAULT_SORT);
  };
  const panelFilterCount = Object.values(filters).filter(Boolean).length;
  const hasAnyFilter = panelFilterCount > 0 || Boolean(searchTerm);

  /* ---------------- export (current page) ---------------- */
  const handleExportCSV = () => {
    if (!bookings.length) {
      toast.error("No data to export");
      return;
    }
    setExporting(true);
    try {
      const headers = ["Booking ID", "Service", "Customer", "Provider", "Status", "Amount", "Scheduled", "Created"];
      const rows = bookings.map((b) => [
        getId(b),
        b.serviceType || "N/A",
        b.customerName || "N/A",
        b.providerName || "Unassigned",
        getStatus(b.status).label,
        getAmount(b),
        formatDateTime(b.scheduledAt),
        formatDateTime(b.createdAt)
      ]);
      const csv = [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Bookings_${format(new Date(), "yyyy-MM-dd_HH-mm")}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success(`${bookings.length} bookings exported`);
    } catch {
      toast.error("Failed to export bookings");
    } finally {
      setExporting(false);
    }
  };

  /* ---------------- derived stats (current page) ---------------- */
  const stats = useMemo(() => {
    const count = (list) => bookings.filter((b) => list.includes(b.status)).length;
    return {
      pending: count(PENDING_STATUSES),
      active: count(ACTIVE_STATUSES),
      done: count(DONE_STATUSES),
      revenue: bookings.reduce((sum, b) => sum + (Number(getAmount(b)) || 0), 0)
    };
  }, [bookings]);

  const isBusy = loading || refreshing;
  const showSkeleton = loading && bookings.length === 0;

  /* ==========================================================
     RENDER
     ========================================================== */
  return (
    <div className="bk-page relative min-h-screen overflow-hidden bg-[#050a14] p-4 text-slate-300 md:p-8">
      {/* Subtle electrical background (decorative) */}
      <div aria-hidden="true" className="bk-noprint pointer-events-none absolute inset-0">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: CIRCUIT_BG, backgroundSize: "240px 240px" }} />
        <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-blue-600/10 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />
      </div>

      <Toaster
        position="bottom-right"
        toastOptions={{ style: { background: "#0b1324", color: "#e2e8f0", border: "1px solid #1e293b", borderRadius: "12px" } }}
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Header */}
        <header className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex items-center gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-cyan-400/30 bg-cyan-400/10 shadow-[0_0_24px_-6px_rgba(34,211,238,0.5)]">
              <FaBolt className="text-xl text-cyan-300" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Bookings</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 motion-safe:animate-pulse" /> Live
                </span>
                <span>{totals.elements.toLocaleString()} total</span>
                {lastUpdated && <span className="text-slate-500">Updated {format(lastUpdated, "h:mm a")}</span>}
              </p>
            </div>
          </div>

          <div className="bk-noprint flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadBookings()}
              disabled={isBusy}
              aria-label="Refresh"
              title="Refresh"
              className="rounded-xl border border-slate-800 bg-[#0a1222]/80 p-3 transition hover:border-cyan-400/40 disabled:opacity-50"
            >
              <FaSync className={isBusy ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print"
              title="Print"
              className="rounded-xl border border-slate-800 bg-[#0a1222]/80 p-3 transition hover:border-cyan-400/40"
            >
              <FaPrint />
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={exporting}
              title="Exports the bookings shown on this page"
              className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0a1222]/80 px-5 py-3 text-sm font-semibold transition hover:border-cyan-400/40 disabled:opacity-50"
            >
              <FaFileExport className="text-cyan-300" /> {exporting ? "Exporting…" : "Export CSV"}
            </button>
          </div>
        </header>

        {/* Error */}
        {error && (
          <div role="alert" className="mb-6 flex items-center gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-300">
            <FaExclamationTriangle className="shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => loadBookings()} className="font-semibold underline hover:text-rose-200">
              Retry
            </button>
          </div>
        )}

        {/* Stats */}
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard title="Total" value={totals.elements.toLocaleString()} hint="All matching bookings" icon={FaBolt} tone="cyan" />
          <StatCard title="Pending" value={stats.pending} hint="On this page" icon={FaClock} tone="amber" />
          <StatCard title="In progress" value={stats.active} hint="On this page" icon={FaMicrochip} tone="cyan" />
          <StatCard title="Completed" value={stats.done} hint="On this page" icon={FaCheckDouble} tone="emerald" />
          <StatCard title="Revenue" value={formatCurrency(stats.revenue)} hint="On this page" icon={FaWallet} tone="emerald" />
        </div>

        {/* Filters */}
        <div className="bk-noprint space-y-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-500" />
              <input
                type="search"
                aria-label="Search bookings"
                placeholder="Search by ID, customer, provider or service…"
                className={`${FIELD_CLASS} !rounded-xl !py-3 pl-11 pr-4`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-expanded={filtersOpen}
                className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 py-3 text-sm font-semibold transition md:flex-none ${
                  filtersOpen || panelFilterCount > 0
                    ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-300"
                    : "border-slate-800 bg-[#0a1222]/80 text-slate-400 hover:border-slate-700"
                }`}
              >
                <FaFilter className="text-xs" /> Filters
                {panelFilterCount > 0 && (
                  <span className="grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-cyan-400 px-1 text-[10px] font-bold text-slate-900">
                    {panelFilterCount}
                  </span>
                )}
              </button>
              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="whitespace-nowrap rounded-xl border border-slate-800 bg-[#0a1222]/80 px-4 py-3 text-sm font-semibold text-slate-400 transition hover:border-slate-700"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {filtersOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Status
                    <select className={`${FIELD_CLASS} mt-1.5 normal-case tracking-normal`} value={filters.status} onChange={(e) => updateFilter({ status: e.target.value })}>
                      <option value="">All statuses</option>
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {getStatus(s).label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Service
                    <select className={`${FIELD_CLASS} mt-1.5 normal-case tracking-normal`} value={filters.serviceType} onChange={(e) => updateFilter({ serviceType: e.target.value })}>
                      <option value="">All services</option>
                      {SERVICE_TYPES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Date
                    <input type="date" className={`${FIELD_CLASS} mt-1.5`} value={filters.date} onChange={(e) => updateFilter({ date: e.target.value })} />
                  </label>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Min amount (₹)
                    <input type="number" min="0" inputMode="numeric" className={`${FIELD_CLASS} mt-1.5`} value={filters.minAmount} onChange={(e) => updateFilter({ minAmount: e.target.value })} />
                  </label>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Max amount (₹)
                    <input type="number" min="0" inputMode="numeric" className={`${FIELD_CLASS} mt-1.5`} value={filters.maxAmount} onChange={(e) => updateFilter({ maxAmount: e.target.value })} />
                  </label>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Sort by
                    <select className={`${FIELD_CLASS} mt-1.5 normal-case tracking-normal`} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* List */}
        <section className="relative mt-6 overflow-hidden rounded-2xl border border-slate-800 bg-[#0a1222]/80 shadow-2xl" aria-busy={isBusy}>
          {isBusy && (
            <div className="absolute inset-x-0 top-0 z-10 h-0.5 bg-cyan-400/10">
              <div className="h-full w-1/3 bg-cyan-400 motion-safe:animate-pulse" />
            </div>
          )}

          {showSkeleton ? (
            <SkeletonRows />
          ) : bookings.length === 0 ? (
            <div className="px-4 py-24 text-center">
              <FaInbox className="mx-auto mb-4 text-4xl text-slate-700" />
              <p className="font-medium text-slate-400">No bookings found</p>
              {hasAnyFilter && (
                <button type="button" onClick={clearFilters} className="mt-3 text-sm text-cyan-300 hover:text-cyan-200">
                  Clear filters to see all bookings
                </button>
              )}
            </div>
          ) : (
            <div className={`transition-opacity ${isBusy ? "opacity-70" : ""}`}>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/50 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label="Select all bookings on this page"
                          checked={allSelected}
                          onChange={toggleSelectAll}
                          className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-cyan-500"
                        />
                      </th>
                      <th className="px-4 py-3 font-semibold">Booking</th>
                      <th className="px-4 py-3 font-semibold">Service</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Provider</th>
                      <th className="px-4 py-3 font-semibold">Scheduled</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="bk-noprint w-24 px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {bookings.map((b) => (
                      <BookingRow
                        key={getId(b)}
                        booking={b}
                        selected={selectedIds.has(getId(b))}
                        onSelect={toggleSelect}
                        onView={setSelectedBooking}
                        onDelete={askDelete}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-3 p-3 md:hidden">
                {bookings.map((b) => (
                  <BookingCard
                    key={getId(b)}
                    booking={b}
                    selected={selectedIds.has(getId(b))}
                    onSelect={toggleSelect}
                    onView={setSelectedBooking}
                    onDelete={askDelete}
                  />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Pagination */}
        {totals.pages > 0 && (
          <div className="bk-noprint mt-6">
            <Pagination
              page={page}
              totalPages={totals.pages}
              totalElements={totals.elements}
              size={size}
              onPageChange={setPage}
              onSizeChange={(v) => {
                const n = Number(v?.target?.value ?? v);
                if (n) setSize(n);
              }}
              rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
            />
          </div>
        )}
      </div>

      {/* Bulk actions */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <BulkActionsBar
            count={selectedIds.size}
            onClear={() => setSelectedIds(new Set())}
            onStatus={askBulkStatus}
            onDelete={askBulkDelete}
          />
        )}
      </AnimatePresence>

      {/* Details */}
      <AnimatePresence>
        {selectedBooking && (
          <BookingDetailsModal
            key={getId(selectedBooking)}
            booking={selectedBooking}
            onClose={() => setSelectedBooking(null)}
            onStatusUpdate={updateBookingStatus}
            onDelete={askDelete}
          />
        )}
      </AnimatePresence>

      <ConfirmDialog dialog={dialog} busy={dialogBusy} onCancel={cancelDialog} onConfirm={confirmDialog} />

      <style>{`
        @media print {
          .bk-page { background: #fff !important; color: #000 !important; padding: 0 !important; }
          .bk-noprint { display: none !important; }
          .bk-page * { color: #000 !important; background: transparent !important; box-shadow: none !important; border-color: #ccc !important; }
        }
      `}</style>
    </div>
  );
}
