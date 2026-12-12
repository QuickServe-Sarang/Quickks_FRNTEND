// src/pages/Provider/ProviderMyBookings.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
import { format, isToday, isTomorrow } from "date-fns";
import {
  Cancel as CancelIcon,
  CheckCircle as CheckCircleIcon,
  Chat as ChatIcon,
  Clear as ClearIcon,
  Close as CloseIcon,
  DoneAll as DoneAllIcon,
  EventBusy as EventBusyIcon,
  PlayArrow as PlayArrowIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  Visibility as VisibilityIcon
} from "@mui/icons-material";
import api from "../../api/api";
import { useNotifications } from "../../contexts/NotificationContext";
import ChatDrawer from "../../components/chat/ChatDrawer";
import "./ProviderMyBookings.css";

/* ==========================================================
   CONSTANTS
   ========================================================== */
const STATUS = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  RESCHEDULED: "RESCHEDULED"
};

// tone -> CSS class suffix (pmb-chip--<tone>)
const STATUS_CONFIG = {
  [STATUS.PENDING]: { label: "Pending", tone: "warning" },
  [STATUS.ACCEPTED]: { label: "Accepted", tone: "info" },
  [STATUS.REJECTED]: { label: "Rejected", tone: "danger" },
  [STATUS.IN_PROGRESS]: { label: "In progress", tone: "primary" },
  [STATUS.COMPLETED]: { label: "Completed", tone: "success" },
  [STATUS.CANCELLED]: { label: "Cancelled", tone: "neutral" },
  [STATUS.RESCHEDULED]: { label: "Rescheduled", tone: "warning" }
};

const TABS = [
  { key: "pending", label: "Pending", statuses: [STATUS.PENDING] },
  { key: "active", label: "Active", statuses: [STATUS.ACCEPTED, STATUS.IN_PROGRESS] },
  { key: "completed", label: "Completed", statuses: [STATUS.COMPLETED] },
  { key: "closed", label: "Cancelled", statuses: [STATUS.CANCELLED, STATUS.REJECTED] }
];

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50];
const DEBOUNCE_MS = 500;
// Works in Vite (VITE_WS_URL) and in CRA (REACT_APP_WS_URL) without crashing on `process`.
const ENV = (typeof import.meta !== "undefined" && import.meta.env) || {};
const WS_URL =
  ENV.VITE_WS_URL ||
  (typeof process !== "undefined" ? process.env?.REACT_APP_WS_URL : undefined) ||
  "http://localhost:8081/quickks/ws";

/* ==========================================================
   HELPERS
   ========================================================== */
const normalizeStatus = (s) => String(s || "").toUpperCase();
const shortId = (id) => (id == null ? "" : String(id).slice(-8));
const customerOf = (b) => b.customerName || b.customer?.name || "—";
const serviceOf = (b) => b.serviceName || b.service?.name || "—";

const formatDateTime = (value) => {
  if (!value) return "Not scheduled";
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  if (isToday(d)) return `Today, ${format(d, "h:mm a")}`;
  if (isTomorrow(d)) return `Tomorrow, ${format(d, "h:mm a")}`;
  return format(d, "dd MMM yyyy, h:mm a");
};

const getTimeRemaining = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  const diff = d - new Date();
  if (diff < 0) return { text: "Overdue", overdue: true };
  if (diff < 3600000) return { text: `in ${Math.max(1, Math.ceil(diff / 60000))} min` };
  if (diff < 86400000) {
    const h = Math.ceil(diff / 3600000);
    return { text: `in ${h} hour${h > 1 ? "s" : ""}` };
  }
  const days = Math.ceil(diff / 86400000);
  return { text: `in ${days} day${days > 1 ? "s" : ""}` };
};

/* ==========================================================
   SMALL COMPONENTS
   ========================================================== */
const StatusChip = ({ status }) => {
  const cfg = STATUS_CONFIG[normalizeStatus(status)] || { label: status || "Unknown", tone: "neutral" };
  return <span className={`pmb-chip pmb-chip--${cfg.tone}`}>{cfg.label}</span>;
};

const ScheduleText = ({ booking }) => {
  const status = normalizeStatus(booking.status);
  const remaining = [STATUS.PENDING, STATUS.ACCEPTED].includes(status)
    ? getTimeRemaining(booking.scheduledAt)
    : null;
  return (
    <>
      <span className="pmb-time">{formatDateTime(booking.scheduledAt)}</span>
      {remaining && (
        <span className={`pmb-time-left${remaining.overdue ? " is-overdue" : ""}`}>{remaining.text}</span>
      )}
    </>
  );
};

const Modal = ({ open, title, onClose, children, actions, small = false }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    const prevOverflow = document.body.style.overflow;
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="pmb-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={`pmb-modal${small ? " pmb-modal--sm" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pmb-modal-title"
      >
        <div className="pmb-modal__head">
          <h2 id="pmb-modal-title" className="pmb-modal__title">
            {title}
          </h2>
          <button type="button" className="pmb-icon-btn" onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </div>
        <div className="pmb-modal__body">{children}</div>
        {actions && <div className="pmb-modal__foot">{actions}</div>}
      </div>
    </div>
  );
};

const LoadingSkeleton = () => (
  <div className="pmb">
    <div className="pmb-skel pmb-skel--title" />
    <div className="pmb-tabs">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="pmb-skel pmb-skel--tab" />
      ))}
    </div>
    {[1, 2, 3, 4, 5].map((i) => (
      <div key={i} className="pmb-skel pmb-skel--row" />
    ))}
  </div>
);

/* ---------- Row / card actions ----------
   labelled = false -> compact icon buttons (table)
   labelled = true  -> text buttons (mobile card)               */
const BookingActions = ({ booking, labelled, busyId, onAccept, onReject, onStart, onComplete, onView, onChat }) => {
  const status = normalizeStatus(booking.status);
  const disabled = busyId != null;

  const primary = [];
  if (status === STATUS.PENDING) {
    primary.push(
      { key: "accept", label: "Accept", icon: <CheckCircleIcon />, tone: "success", run: () => onAccept(booking.id) },
      { key: "reject", label: "Reject", icon: <CancelIcon />, tone: "danger", run: () => onReject(booking.id) }
    );
  } else if (status === STATUS.ACCEPTED) {
    primary.push({ key: "start", label: "Start job", icon: <PlayArrowIcon />, tone: "accent", run: () => onStart(booking.id) });
  } else if (status === STATUS.IN_PROGRESS) {
    primary.push({ key: "complete", label: "Complete job", icon: <DoneAllIcon />, tone: "success", run: () => onComplete(booking.id) });
  }

  if (!labelled) {
    return (
      <div className="pmb-actions">
        {primary.map((a) => (
          <button
            key={a.key}
            type="button"
            className={`pmb-icon-btn pmb-icon-btn--${a.tone}`}
            title={a.label}
            aria-label={a.label}
            disabled={disabled}
            onClick={a.run}
          >
            {a.icon}
          </button>
        ))}
        <button type="button" className="pmb-icon-btn" title="View details" aria-label="View details" onClick={() => onView(booking)}>
          <VisibilityIcon />
        </button>
        <button type="button" className="pmb-icon-btn" title="Chat with customer" aria-label="Chat with customer" onClick={() => onChat(booking)}>
          <ChatIcon />
        </button>
      </div>
    );
  }

  const btnClass = (a, i) => {
    if (a.tone === "danger") return "pmb-btn pmb-btn--sm pmb-btn--block pmb-btn--danger";
    if (a.tone === "success") return `pmb-btn pmb-btn--sm pmb-btn--block ${i === 0 ? "pmb-btn--success" : ""}`;
    return "pmb-btn pmb-btn--sm pmb-btn--block pmb-btn--primary";
  };

  return (
    <div className="pmb-card__actions">
      {primary.length > 0 && (
        <div className="pmb-card__row">
          {primary.map((a, i) => (
            <button key={a.key} type="button" className={btnClass(a, i)} disabled={disabled} onClick={a.run}>
              {a.icon}
              {a.label}
            </button>
          ))}
        </div>
      )}
      <div className="pmb-card__row">
        <button type="button" className="pmb-btn pmb-btn--sm pmb-btn--block pmb-btn--ghost" onClick={() => onView(booking)}>
          <VisibilityIcon /> Details
        </button>
        <button type="button" className="pmb-btn pmb-btn--sm pmb-btn--block pmb-btn--ghost" onClick={() => onChat(booking)}>
          <ChatIcon /> Chat
        </button>
      </div>
    </div>
  );
};

/* ==========================================================
   MAIN COMPONENT
   ========================================================== */
const ProviderMyBookings = () => {
  const { addNotification } = useNotifications();

  // ---------- data ----------
  const [bookings, setBookings] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [error, setError] = useState(null);

  // ---------- filters / paging ----------
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [tabIndex, setTabIndex] = useState(0);

  // ---------- UI ----------
  const [busyId, setBusyId] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [rejectId, setRejectId] = useState(null);
  const [chatBooking, setChatBooking] = useState(null);

  // ---------- refs ----------
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const audioRef = useRef(null);
  const bookingsRef = useRef([]);
  const loadRef = useRef(() => {});
  const notifyRef = useRef(addNotification);

  useEffect(() => {
    notifyRef.current = addNotification;
  }, [addNotification]);

  useEffect(() => {
    bookingsRef.current = bookings;
  }, [bookings]);

  useEffect(() => {
    mountedRef.current = true;
    audioRef.current = new Audio("/notification.mp3");
    return () => {
      mountedRef.current = false;
      audioRef.current = null;
    };
  }, []);

  /* ---------------- load bookings ---------------- */
  const loadBookings = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestIdRef.current;
      if (!silent) setLoading(true);
      setError(null);

      try {
        const res = await api.get("/provider/bookings", {
          params: { page, size: rowsPerPage, search: debouncedSearch || undefined }
        });
        if (!mountedRef.current || requestId !== requestIdRef.current) return; // stale response

        const data = res.data?.data ?? res.data;
        const content = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
        setBookings(content);
        setTotalElements(typeof data?.totalElements === "number" ? data.totalElements : content.length);
      } catch (err) {
        if (!mountedRef.current || requestId !== requestIdRef.current) return;
        const message = err.response?.data?.message || "Failed to load bookings";
        setError(message);
        notifyRef.current({ type: "error", title: "Loading failed", message, duration: 5000 });
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setLoading(false);
          setInitialLoad(false);
        }
      }
    },
    [page, rowsPerPage, debouncedSearch]
  );

  useEffect(() => {
    loadRef.current = loadBookings;
    loadBookings();
  }, [loadBookings]);

  /* ---------------- debounced search ---------------- */
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setPage(0);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchTerm]);

  /* ---------------- websocket (connect once) ---------------- */
  useEffect(() => {
    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      reconnectDelay: 5000,
      // read the token on every (re)connect so an expired token isn't reused
      beforeConnect: () => {
        client.connectHeaders = { Authorization: `Bearer ${localStorage.getItem("token")}` };
      },
      onConnect: () => {
        client.subscribe("/topic/provider/updates", (message) => {
          let updated;
          try {
            updated = JSON.parse(message.body);
          } catch {
            return;
          }
          if (!updated || updated.id == null) return;

          audioRef.current?.play().catch(() => {});

          // Known booking -> patch in place. New booking -> reload so paging/search stay correct.
          const known = bookingsRef.current.some((b) => b.id === updated.id);
          if (known) {
            setBookings((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
          } else {
            loadRef.current({ silent: true });
          }

          notifyRef.current({
            type: "info",
            title: "Booking update",
            message: `Booking #${shortId(updated.id)} is now ${
              STATUS_CONFIG[normalizeStatus(updated.status)]?.label || updated.status
            }`
          });
        });
      },
      onStompError: (frame) => console.error("STOMP error:", frame)
    });

    client.activate();
    return () => {
      client.deactivate();
    };
  }, []);

  /* ---------------- derived data ---------------- */
  const tabCounts = useMemo(
    () => TABS.map((t) => bookings.filter((b) => t.statuses.includes(normalizeStatus(b.status))).length),
    [bookings]
  );

  const visibleBookings = useMemo(
    () => bookings.filter((b) => TABS[tabIndex].statuses.includes(normalizeStatus(b.status))),
    [bookings, tabIndex]
  );

  /* ---------------- actions ---------------- */
  const runAction = useCallback(
    async (id, endpoint, { title, message, type = "success", failMessage }) => {
      if (busyId != null) return;
      setBusyId(id);
      try {
        await api.post(`/bookings/${id}/${endpoint}`);
        notifyRef.current({ type, title, message, duration: 3000 });
        await loadBookings({ silent: true });
      } catch (err) {
        notifyRef.current({
          type: "error",
          title: "Action failed",
          message: err.response?.data?.message || failMessage,
          duration: 5000
        });
      } finally {
        if (mountedRef.current) setBusyId(null);
      }
    },
    [busyId, loadBookings]
  );

  const handlers = {
    onAccept: (id) =>
      runAction(id, "accept", {
        title: "Booking accepted",
        message: "The customer has been notified.",
        failMessage: "Could not accept the booking"
      }),
    onReject: (id) => setRejectId(id), // confirm first
    onStart: (id) =>
      runAction(id, "start", {
        title: "Job started",
        message: "The job is now in progress.",
        failMessage: "Could not start the job"
      }),
    onComplete: (id) =>
      runAction(id, "complete", {
        title: "Job completed",
        message: "Waiting for the customer to confirm.",
        failMessage: "Could not complete the job"
      }),
    onView: setSelectedBooking,
    onChat: setChatBooking
  };

  const confirmReject = async () => {
    const id = rejectId;
    setRejectId(null);
    await runAction(id, "reject", {
      type: "info",
      title: "Booking rejected",
      message: "The booking has been rejected.",
      failMessage: "Could not reject the booking"
    });
  };

  const clearFilters = () => {
    setSearchTerm("");
    setDebouncedSearch("");
    setTabIndex(0);
    setPage(0);
  };

  const closeDetails = useCallback(() => setSelectedBooking(null), []);
  const closeReject = useCallback(() => setRejectId(null), []);

  /* ==========================================================
     RENDER
     ========================================================== */
  if (initialLoad && loading) return <LoadingSkeleton />;

  const hasFilters = Boolean(searchTerm) || tabIndex !== 0;
  const from = totalElements === 0 ? 0 : page * rowsPerPage + 1;
  const to = Math.min((page + 1) * rowsPerPage, totalElements);
  const lastPage = Math.max(0, Math.ceil(totalElements / rowsPerPage) - 1);

  return (
    <div className="pmb">
      {/* Header */}
      <header className="pmb-header">
        <div>
          <h1 className="pmb-title">My bookings</h1>
          <p className="pmb-subtitle">{totalElements} total</p>
        </div>
        <button type="button" className="pmb-btn" onClick={() => loadBookings()} disabled={loading}>
          <RefreshIcon /> Refresh
        </button>
      </header>

      {/* Status tabs */}
      <div className="pmb-tabs" role="tablist">
        {TABS.map((tab, i) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={i === tabIndex}
            className={`pmb-tab${i === tabIndex ? " is-active" : ""}`}
            onClick={() => setTabIndex(i)}
          >
            <span className="pmb-tab__label">{tab.label}</span>
            <span className="pmb-tab__count">{tabCounts[i]}</span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="pmb-toolbar">
        <div className="pmb-search">
          <SearchIcon />
          <input
            type="search"
            placeholder="Search by customer or service"
            aria-label="Search bookings"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {hasFilters && (
          <button type="button" className="pmb-btn" onClick={clearFilters}>
            <ClearIcon /> Clear
          </button>
        )}
      </div>

      {error && (
        <div className="pmb-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="pmb-btn pmb-btn--sm" onClick={() => loadBookings()}>
            Retry
          </button>
        </div>
      )}

      {/* List */}
      <section className="pmb-panel" aria-busy={loading}>
        {loading && <div className="pmb-progress" />}

        {visibleBookings.length === 0 ? (
          <div className="pmb-empty">
            <EventBusyIcon />
            <p className="pmb-empty__title">
              {loading ? "Loading bookings…" : `No ${TABS[tabIndex].label.toLowerCase()} bookings`}
            </p>
            {!loading && hasFilters && <p className="pmb-empty__hint">Try another tab or clear your search.</p>}
          </div>
        ) : (
          <>
            {/* Desktop table (hidden on mobile via CSS) */}
            <div className="pmb-table-wrap">
              <table className="pmb-table">
                <thead>
                  <tr>
                    <th>Booking</th>
                    <th>Customer</th>
                    <th>Service</th>
                    <th>Scheduled</th>
                    <th>Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleBookings.map((b) => (
                    <tr key={b.id} className={busyId === b.id ? "pmb-row-busy" : ""}>
                      <td>#{shortId(b.id)}</td>
                      <td>{customerOf(b)}</td>
                      <td>{serviceOf(b)}</td>
                      <td>
                        <ScheduleText booking={b} />
                      </td>
                      <td>
                        <StatusChip status={b.status} />
                      </td>
                      <td className="is-right">
                        <BookingActions booking={b} busyId={busyId} {...handlers} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards (hidden on desktop via CSS) */}
            <div className="pmb-cards">
              {visibleBookings.map((b) => (
                <article key={b.id} className={`pmb-card${busyId === b.id ? " pmb-row-busy" : ""}`}>
                  <div className="pmb-card__top">
                    <div>
                      <h3 className="pmb-card__title">{serviceOf(b)}</h3>
                      <p className="pmb-card__meta">
                        {customerOf(b)} • #{shortId(b.id)}
                      </p>
                    </div>
                    <StatusChip status={b.status} />
                  </div>
                  <div className="pmb-card__schedule">
                    <ScheduleText booking={b} />
                  </div>
                  <BookingActions labelled booking={b} busyId={busyId} {...handlers} />
                </article>
              ))}
            </div>
          </>
        )}

        {/* Pagination */}
        <div className="pmb-pagination">
          <label>
            Rows
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
            >
              {ROWS_PER_PAGE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <span>
            {from}–{to} of {totalElements}
          </span>
          <div className="pmb-pagination__nav">
            <button type="button" className="pmb-btn pmb-btn--sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <button type="button" className="pmb-btn pmb-btn--sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Details */}
      <Modal
        open={Boolean(selectedBooking)}
        onClose={closeDetails}
        title={`Booking #${shortId(selectedBooking?.id)}`}
        actions={
          <button type="button" className="pmb-btn" onClick={closeDetails}>
            Close
          </button>
        }
      >
        {selectedBooking && (
          <dl className="pmb-details">
            <div className="pmb-details__row">
              <dt>Customer</dt>
              <dd>{customerOf(selectedBooking)}</dd>
            </div>
            <div className="pmb-details__row">
              <dt>Service</dt>
              <dd>{serviceOf(selectedBooking)}</dd>
            </div>
            <div className="pmb-details__row">
              <dt>Scheduled</dt>
              <dd>{formatDateTime(selectedBooking.scheduledAt)}</dd>
            </div>
            <div className="pmb-details__row">
              <dt>Address</dt>
              <dd>{selectedBooking.address || "—"}</dd>
            </div>
            <div className="pmb-details__row">
              <dt>Status</dt>
              <dd>
                <StatusChip status={selectedBooking.status} />
              </dd>
            </div>
            {selectedBooking.notes && (
              <div className="pmb-details__row">
                <dt>Notes</dt>
                <dd>{selectedBooking.notes}</dd>
              </div>
            )}
          </dl>
        )}
      </Modal>

      {/* Reject confirmation */}
      <Modal
        small
        open={rejectId != null}
        onClose={closeReject}
        title="Reject this booking?"
        actions={
          <>
            <button type="button" className="pmb-btn" onClick={closeReject}>
              Keep booking
            </button>
            <button type="button" className="pmb-btn pmb-btn--danger-solid" onClick={confirmReject}>
              Reject booking
            </button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Booking #{shortId(rejectId)} will be rejected and the customer will be notified. This can’t be undone.
        </p>
      </Modal>

      {/* Chat */}
      {chatBooking && <ChatDrawer open onClose={() => setChatBooking(null)} booking={chatBooking} />}
    </div>
  );
};

export default ProviderMyBookings;
