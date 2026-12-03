import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
  useReducer,
  lazy,
  Suspense,
  memo
} from "react";
import { useNavigate } from "react-router-dom";
import PropTypes from "prop-types";
import { toast } from "react-hot-toast";

import api from "../api/api";

import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import {
  FaMapMarkerAlt,
  FaCheckCircle,
  FaExclamationCircle,
  FaSpinner,
  FaUserTie,
  FaTools,
  FaRupeeSign,
  FaInfoCircle,
  FaCreditCard,
  FaShieldAlt,
  FaArrowLeft,
  FaWhatsapp,
  FaStar,
  FaRegClock,
  FaMapPin,
  FaHome,
  FaSearch,
  FaCopy,
  FaCheck,
  FaWifi,
  FaSortUp,
  FaSortDown
} from "react-icons/fa";
import { MdWifiOff } from "react-icons/md";

// Lazy loaded (file must exist: ./payment/PaymentModal)
const PaymentModal = lazy(() => import("./payment/PaymentModal"));

// Fix Leaflet default icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow
});

// ================================================================
// CONSTANTS
// ================================================================
const AREA_COORDS = {
  "Kothrud": [18.5074, 73.8077],
  "Wakad": [18.5987, 73.7607],
  "Hinjewadi": [18.5913, 73.7389],
  "Koregaon Park": [18.5362, 73.8933],
  "Baner": [18.559, 73.7787],
  "Aundh": [18.558, 73.8075],
  "Pimpri": [18.6298, 73.7997],
  "Viman Nagar": [18.5679, 73.9144],
  "Hadapsar": [18.5073, 73.9246],
  "Magarpatta": [18.5112, 73.9274]
};

const DEFAULT_CENTER = [18.5204, 73.8567];
const BOOKING_FEE = 50;
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 2000;
const MAX_RETRY_DELAY_MS = 10000;
const REQUEST_TIMEOUT_MS = 30000;
const MIN_BOOKING_HOURS = 2;
const MAX_BOOKING_DAYS = 30;
const MAX_PROVIDER_DISPLAY = 50;
const POLLING_INTERVAL = 30000;

// ================================================================
// UTILITIES
// ================================================================
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const formatCurrency = (amount) => {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  } catch {
    return `₹${amount || 0}`;
  }
};

const formatDate = (dateString) => {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "Invalid Date";
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "Invalid Date";
  }
};

// datetime-local needs LOCAL time (toISOString gives UTC = wrong min/max)
const toLocalInput = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

const calculatePriceRange = (serviceType) => {
  if (!serviceType || typeof serviceType !== "string") return null;
  const type = serviceType.toLowerCase();
  const ranges = [
    {
      keywords: ["switch", "minor", "repair", "fuse", "tap", "leak", "plug", "socket"],
      range: "₹250 - ₹500",
      note: "Minor repair work"
    },
    {
      keywords: ["install", "fan", "light", "geyser", "heater", "ac", "fridge", "washing"],
      range: "₹500 - ₹1,500",
      note: "Standard installation/repair"
    },
    {
      keywords: ["wiring", "complex", "board", "mcb", "pipe", "plumbing", "electrical"],
      range: "Starts at ₹1,500+",
      note: "Complex work"
    }
  ];
  const match = ranges.find((r) => r.keywords.some((k) => type.includes(k)));
  return match || { range: "₹350 - ₹1,500", note: "Price depends on actual work" };
};

const validateBookingForm = (formData) => {
  const errors = {};
  if (!formData.area) errors.area = "Please select a service area";
  if (!formData.serviceType || formData.serviceType.trim().length < 2) {
    errors.serviceType = "Please enter a valid service type (minimum 2 characters)";
  }
  if (!formData.address || formData.address.trim().length < 10) {
    errors.address = "Please enter a complete address (minimum 10 characters)";
  }
  if (!formData.scheduledAt) {
    errors.scheduledAt = "Please select a date and time";
  } else {
    const selected = new Date(formData.scheduledAt);
    const now = new Date();
    const minDate = new Date(now.getTime() + MIN_BOOKING_HOURS * 3600 * 1000);
    const maxDate = new Date(now.getTime() + MAX_BOOKING_DAYS * 86400 * 1000);
    if (isNaN(selected.getTime())) errors.scheduledAt = "Please select a valid date and time";
    else if (selected <= now) errors.scheduledAt = "Please select a future date and time";
    else if (selected < minDate)
      errors.scheduledAt = `Please book at least ${MIN_BOOKING_HOURS} hours in advance`;
    else if (selected > maxDate)
      errors.scheduledAt = `Cannot book more than ${MAX_BOOKING_DAYS} days in advance`;
  }
  if (!formData.providerId) errors.providerId = "Please select a professional";
  if (!formData.latitude || !formData.longitude) {
    errors.location = "Please pin your location on the map";
  }
  return { isValid: Object.keys(errors).length === 0, errors };
};

// ================================================================
// RAZORPAY LOADER
// ================================================================
let razorpayScriptPromise = null;

const loadRazorpayScript = () => {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    let attempt = 0;
    const tryLoad = () => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        script.remove();
        attempt += 1;
        if (attempt < MAX_RETRY_ATTEMPTS) {
          setTimeout(tryLoad, 1000 * attempt);
        } else {
          razorpayScriptPromise = null; // allow future retry
          resolve(false);
        }
      };
      document.body.appendChild(script);
    };
    tryLoad();
  });

  return razorpayScriptPromise;
};

// ================================================================
// MAP COMPONENTS
// ================================================================
const RecenterMap = memo(function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (Array.isArray(center) && center.length === 2) {
      map.flyTo(center, 15, { animate: true, duration: 1 });
    }
  }, [center, map]);
  return null;
});
RecenterMap.propTypes = { center: PropTypes.arrayOf(PropTypes.number) };

const MapEvents = memo(function MapEvents({ onClick }) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng);
    }
  });
  return null;
});
MapEvents.propTypes = { onClick: PropTypes.func.isRequired };

// ================================================================
// SUB-COMPONENTS
// ================================================================
const RefundPolicyModal = memo(function RefundPolicyModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return (
    <div style={styles.modalOverlay} onClick={onClose} role="dialog" aria-modal="true">
      <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
        <h3 style={styles.modalTitle}>📋 Refund Policy</h3>
        <div style={styles.policySection}>
          <div style={styles.policyItem}>
            <FaCheckCircle style={{ color: "#10b981", fontSize: 20, flexShrink: 0 }} />
            <div>
              <strong>Full Refund (₹{BOOKING_FEE})</strong>
              <ul style={styles.policyList}>
                <li>You cancel before provider accepts the job</li>
                <li>Provider cancels for any reason</li>
              </ul>
            </div>
          </div>
          <div style={{ ...styles.policyItem, borderColor: "#fed7aa" }}>
            <FaExclamationCircle style={{ color: "#f97316", fontSize: 20, flexShrink: 0 }} />
            <div>
              <strong>No Refund</strong>
              <ul style={styles.policyList}>
                <li>You cancel after provider starts traveling</li>
              </ul>
            </div>
          </div>
        </div>
        <div style={styles.policyNote}>
          <FaInfoCircle style={{ flexShrink: 0 }} />
          <span>₹{BOOKING_FEE} booking fee is fully adjustable in your final bill.</span>
        </div>
        <button type="button" onClick={onClose} style={styles.modalButton}>
          Got it
        </button>
      </div>
    </div>
  );
});
RefundPolicyModal.propTypes = { isOpen: PropTypes.bool.isRequired, onClose: PropTypes.func.isRequired };

const SuccessModal = memo(function SuccessModal({ open, booking, onClose }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  if (!open || !booking) return null;

  const shareOnWhatsApp = () => {
    const message = [
      "Booking Confirmed! 🎉",
      "",
      `Booking ID: ${booking.bookingId}`,
      `Provider: ${booking.providerName}`,
      `Service: ${booking.serviceType}`,
      `Date: ${formatDate(booking.scheduledAt)}`,
      `Amount: ${formatCurrency(BOOKING_FEE)} paid`,
      "",
      `Track: ${window.location.origin}/bookings/${booking.bookingId}`
    ].join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  };

  const copyBookingId = async () => {
    try {
      await navigator.clipboard.writeText(String(booking.bookingId));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Copy failed:", error);
    }
  };

  return (
    <div style={styles.modalOverlay} onClick={onClose} role="dialog" aria-modal="true">
      <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
        <div style={styles.successIconWrapper}>
          <FaCheckCircle style={{ color: "#10b981", fontSize: 56 }} />
        </div>
        <h2 style={styles.modalTitle}>Booking Confirmed! 🎉</h2>
        <p style={styles.modalSubtitle}>
          {formatCurrency(BOOKING_FEE)} booking fee adjusted in final bill
        </p>

        <div style={styles.modalDetails}>
          <div style={styles.detailRow}>
            <strong>Booking ID:</strong>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: "#4f46e5", fontWeight: 800 }}>{booking.bookingId}</span>
              <button type="button" onClick={copyBookingId} style={styles.copyBtn} aria-label="Copy booking ID">
                {copied ? <FaCheck size={12} /> : <FaCopy size={12} />}
              </button>
            </div>
          </div>
          <div style={styles.detailRow}><strong>Provider:</strong><span>{booking.providerName}</span></div>
          <div style={styles.detailRow}><strong>Service:</strong><span>{booking.serviceType}</span></div>
          <div style={styles.detailRow}>
            <strong>Est. Price:</strong>
            <span>{booking.estimatedPriceRange || "To be confirmed"}</span>
          </div>
          <div style={styles.detailRow}><strong>Scheduled:</strong><span>{formatDate(booking.scheduledAt)}</span></div>
          {booking.paymentId && (
            <div style={styles.detailRow}>
              <strong>Payment ID:</strong>
              <span style={{ fontSize: 11 }}>{booking.paymentId}</span>
            </div>
          )}
        </div>

        <div style={styles.modalActions}>
          <button type="button" onClick={shareOnWhatsApp} style={styles.shareBtn}>
            <FaWhatsapp /> Share
          </button>
          <button type="button" onClick={onClose} style={styles.closeBtnSecondary}>
            New Booking
          </button>
          <button
            type="button"
            onClick={() => navigate(`/bookings/${booking.bookingId}`)}
            style={styles.viewBookingsBtn}
          >
            Track Booking
          </button>
        </div>
      </div>
    </div>
  );
});
SuccessModal.propTypes = {
  open: PropTypes.bool.isRequired,
  booking: PropTypes.object,
  onClose: PropTypes.func.isRequired
};

const ProviderCard = memo(function ProviderCard({ provider, isSelected, onSelect, isOnline = false }) {
  const rating = Number(provider.rating) || 0;
  const ratingDisplay = rating > 0 ? rating.toFixed(1) : "New";
  const name = provider.fullName || provider.name || "Professional";
  const serviceType = provider.serviceType || "General Service";
  const charge = provider.basePrice || 0;
  const experience = provider.experience || 0;
  const isVerified = provider.verified || false;
  const reviewsCount = provider.reviewsCount || 0;
  const isSelectable = provider.available !== false;

  return (
    <div
      style={{
        ...styles.providerCard,
        ...(isSelected ? styles.providerCardSelected : {}),
        ...(!isSelectable ? styles.providerCardUnavailable : {})
      }}
      onClick={() => {
        if (isSelectable) onSelect(provider);
      }}
      role="button"
      tabIndex={isSelectable ? 0 : -1}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && isSelectable) {
          e.preventDefault();
          onSelect(provider);
        }
      }}
    >
      <div style={styles.providerAvatar}>
        <FaUserTie size={24} />
        {isSelectable && isOnline && <div style={styles.onlineIndicator} />}
      </div>
      <div style={styles.providerInfo}>
        <div style={styles.providerName}>
          {name}
          {isVerified && <FaCheckCircle style={{ color: "#3b82f6", fontSize: 12 }} title="Verified" />}
        </div>
        <div style={styles.providerRating}>
          <FaStar style={{ color: "#fbbf24" }} />
          <span>{ratingDisplay}</span>
          <span style={{ color: "#94a3b8", fontSize: 11 }}>({reviewsCount} reviews)</span>
          <span style={styles.providerExperience}>{experience > 0 ? `${experience}+ yrs` : "Experienced"}</span>
          {isSelectable && isOnline && <span style={styles.onlineStatus}>● Online</span>}
          {!isSelectable && <span style={styles.offlineStatus}>● Unavailable</span>}
        </div>
        <div style={styles.providerServiceType}><FaTools size={10} /> {serviceType}</div>
        <div style={styles.providerCharge}>Starting from {formatCurrency(charge)}</div>
        <div style={styles.providerArea}><FaMapPin size={10} /> {provider.area || "Service Area"}</div>
      </div>
      <div style={styles.providerSelectIndicator}>
        {isSelected ? (
          <FaCheckCircle style={{ color: "#6366f1", fontSize: 20 }} />
        ) : (
          <div style={styles.selectCircle} />
        )}
      </div>
    </div>
  );
});
ProviderCard.propTypes = {
  provider: PropTypes.object.isRequired,
  isSelected: PropTypes.bool.isRequired,
  onSelect: PropTypes.func.isRequired,
  isOnline: PropTypes.bool
};

const ConnectionStatus = memo(function ConnectionStatus({ isOffline }) {
  if (isOffline) {
    return (
      <div style={styles.connectionStatusOffline}>
        <MdWifiOff /> Offline
      </div>
    );
  }
  return (
    <div style={styles.connectionStatusOnline}>
      <FaWifi /> Online
    </div>
  );
});
ConnectionStatus.propTypes = { isOffline: PropTypes.bool.isRequired };

const PriceEstimator = memo(function PriceEstimator({ serviceType }) {
  const estimatedRange = useMemo(() => calculatePriceRange(serviceType), [serviceType]);
  if (!estimatedRange) return null;
  return (
    <div style={styles.estimateBox}>
      <div style={styles.estimateRow}>
        <FaRupeeSign style={{ color: "#059669" }} />
        <span style={styles.estimateText}>
          Estimated Price: <strong>{estimatedRange.range}</strong>
        </span>
        <span style={styles.estimateNote}>{estimatedRange.note}</span>
      </div>
      <div style={styles.estimateInfo}>
        <FaInfoCircle size={12} />
        Final price confirmed by professional on site.
      </div>
    </div>
  );
});
PriceEstimator.propTypes = { serviceType: PropTypes.string };

const FeeInfoBanner = memo(function FeeInfoBanner({ onShowRefundPolicy }) {
  return (
    <div style={styles.feeBanner}>
      <div style={styles.feeBannerRow}>
        <FaShieldAlt style={{ color: "#3b82f6", fontSize: 22 }} />
        <div>
          <span style={{ fontWeight: 800, fontSize: 18 }}>{formatCurrency(BOOKING_FEE)} Booking Fee</span>
          <span style={{ marginLeft: 8, color: "#4b5563", fontSize: 16 }}>(Adjustable in final bill)</span>
        </div>
        {/* type="button" so it never submits the form */}
        <button type="button" onClick={onShowRefundPolicy} style={styles.refundPolicyBtn}>
          Refund Policy
        </button>
      </div>
      <div style={styles.feeBannerNote}>
        <FaCheck style={styles.tickBox} /> Pay {formatCurrency(BOOKING_FEE)} now. We'll deduct it from final bill.
      </div>
    </div>
  );
});
FeeInfoBanner.propTypes = { onShowRefundPolicy: PropTypes.func.isRequired };

// ================================================================
// REDUCER
// ================================================================
const emptyForm = {
  area: "",
  providerId: "",
  serviceType: "",
  address: "",
  scheduledAt: "",
  latitude: null,
  longitude: null
};

const createInitialState = () => ({
  form: { ...emptyForm },
  providers: [],
  filteredProviders: [],
  error: null,
  success: null,
  bookingInfo: null,
  paymentLoading: false,
  status: { providers: false, geo: false, payment: false, submitting: false },
  onlineProviders: new Set()
});

const bookingReducer = (state, action) => {
  switch (action.type) {
    case "SET_FORM":
      return { ...state, form: { ...state.form, ...action.payload } };
    case "SET_PROVIDERS":
      return { ...state, providers: action.payload };
    case "SET_FILTERED_PROVIDERS":
      return { ...state, filteredProviders: action.payload };
    case "SET_ERROR":
      return { ...state, error: action.payload };
    case "SET_SUCCESS":
      return { ...state, success: action.payload };
    case "SET_BOOKING_INFO":
      return { ...state, bookingInfo: action.payload };
    case "SET_STATUS":
      return { ...state, status: { ...state.status, ...action.payload } };
    case "SET_ONLINE_PROVIDERS":
      return { ...state, onlineProviders: action.payload };
    case "SET_PAYMENT_LOADING":
      return { ...state, paymentLoading: action.payload };
    case "RESET_FORM":
      return { ...state, form: { ...emptyForm }, providers: [], filteredProviders: [] };
    default:
      return state;
  }
};

// ================================================================
// MAIN COMPONENT
// asModal = true  -> renders its own dim/blur overlay (like screenshot)
// asModal = false -> use when the parent already provides the modal
// ================================================================
const BookingForm = ({ asModal = true }) => {
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(bookingReducer, undefined, createInitialState);

  const [searchTerm, setSearchTerm] = useState("");
  const [razorpayReady, setRazorpayReady] = useState(false);
  const [showRefundPolicy, setShowRefundPolicy] = useState(false);
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [user, setUser] = useState(null);
  const [isOffline, setIsOffline] = useState(typeof navigator !== "undefined" ? !navigator.onLine : false);
  const [sortBy, setSortBy] = useState("rating");
  const [sortOrder, setSortOrder] = useState("desc");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingBookingId, setPendingBookingId] = useState(null);
  const [bookingPayload, setBookingPayload] = useState(null);

  const abortControllerRef = useRef(null);
  const isMountedRef = useRef(true);
  const razorpayRef = useRef(null);
  const bookingContextRef = useRef(null); // snapshot used after payment (avoids stale closures)

  const area = state.form.area;
  const serviceTypeValue = state.form.serviceType;

  // ----------------------------------------------------------------
  // FETCH PROVIDERS (by area only; service type is used for ranking)
  // ----------------------------------------------------------------
  const fetchProvidersByArea = useCallback(async (areaName) => {
    if (!areaName) {
      dispatch({ type: "SET_PROVIDERS", payload: [] });
      return;
    }

    if (AREA_COORDS[areaName]) setMapCenter(AREA_COORDS[areaName]);

    dispatch({ type: "SET_STATUS", payload: { providers: true } });
    dispatch({ type: "SET_ERROR", payload: null });

    if (abortControllerRef.current) abortControllerRef.current.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await api.get(`/api/v1/providers/area/${encodeURIComponent(areaName)}`, {
        signal: controller.signal,
        timeout: REQUEST_TIMEOUT_MS
      });

      if (!isMountedRef.current || controller.signal.aborted) return;

      let list = response.data?.data ?? response.data ?? [];
      if (list?.content) list = list.content;
      list = Array.isArray(list) ? list : [];

      const usable = list.filter((p) => {
        const isAvailable = p.available !== false;
        const status = String(p.status || "").toUpperCase();
        const isApproved = !status || status === "APPROVED";
        return isAvailable && isApproved;
      });

      dispatch({ type: "SET_PROVIDERS", payload: usable });

      if (usable.length === 0) {
        dispatch({ type: "SET_ERROR", payload: `No professionals available in ${areaName}` });
      }
    } catch (err) {
      if (err?.name === "AbortError" || err?.name === "CanceledError" || err?.code === "ERR_CANCELED") return;
      console.error("Error loading providers:", err);
      if (!isMountedRef.current) return;

      dispatch({ type: "SET_PROVIDERS", payload: [] });
      let msg = `Unable to load providers in ${areaName}. Please try again.`;
      if (err.response?.data?.message) msg = err.response.data.message;
      else if (err.code === "ECONNABORTED") msg = "Request timed out. Please check your connection.";
      else if (err.message) msg = err.message;
      dispatch({ type: "SET_ERROR", payload: msg });
    } finally {
      if (isMountedRef.current && abortControllerRef.current === controller) {
        dispatch({ type: "SET_STATUS", payload: { providers: false } });
      }
    }
  }, []);

  // ----------------------------------------------------------------
  // POLLING for online status (REST)
  // ----------------------------------------------------------------
  const pollProviderStatus = useCallback(async () => {
    if (!area) return;
    try {
      const response = await api.get("/api/v1/providers/status", { timeout: 10000, params: { area } });
      if (!isMountedRef.current) return;

      const onlineIds = new Set();
      const list = response.data?.data || response.data || [];
      if (Array.isArray(list)) {
        list.forEach((p) => {
          if (p.isOnline || p.online || p.status === "ONLINE") onlineIds.add(String(p.id));
        });
      }
      dispatch({ type: "SET_ONLINE_PROVIDERS", payload: onlineIds });
    } catch (error) {
      console.debug("Provider status poll failed:", error?.message);
    }
  }, [area]);

  // ----------------------------------------------------------------
  // EFFECTS
  // ----------------------------------------------------------------
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (abortControllerRef.current) abortControllerRef.current.abort();
      if (razorpayRef.current) {
        try {
          razorpayRef.current.close();
        } catch (e) {
          /* ignore */
        }
      }
    };
  }, []);

  // Online / offline
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      toast.success("Back online!");
    };
    const handleOffline = () => {
      setIsOffline(true);
      toast.error("You are offline. Please check your connection.");
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Refresh providers when we come back online
  useEffect(() => {
    if (!isOffline && area) fetchProvidersByArea(area);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOffline]);

  // Load user
  useEffect(() => {
    try {
      const userData = localStorage.getItem("user");
      if (userData) setUser(JSON.parse(userData));
    } catch (error) {
      console.error("Error loading user:", error);
    }
  }, []);

  // Load Razorpay
  useEffect(() => {
    loadRazorpayScript().then((loaded) => {
      if (isMountedRef.current) setRazorpayReady(loaded);
    });
  }, []);

  // Fetch providers when area changes (debounced)
  useEffect(() => {
    if (!area) {
      dispatch({ type: "SET_PROVIDERS", payload: [] });
      return undefined;
    }
    const t = setTimeout(() => fetchProvidersByArea(area), 300);
    return () => clearTimeout(t);
  }, [area, fetchProvidersByArea]);

  // Poll provider status
  useEffect(() => {
    if (!area || isOffline) return undefined;
    pollProviderStatus();
    const id = setInterval(pollProviderStatus, POLLING_INTERVAL);
    return () => clearInterval(id);
  }, [area, isOffline, pollProviderStatus]);

  // Filter + sort
  useEffect(() => {
    let filtered = [...state.providers];

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((p) => {
        const name = (p.fullName || p.name || "").toLowerCase();
        const service = (p.serviceType || "").toLowerCase();
        return name.includes(term) || service.includes(term);
      });
    }

    const wanted = serviceTypeValue.trim().toLowerCase();
    const matchesService = (p) =>
      wanted && (p.serviceType || "").toLowerCase().split(/[\s,/&]+/).some((w) => w && wanted.includes(w));

    filtered.sort((a, b) => {
      // providers matching the typed service come first
      const ma = matchesService(a) ? 1 : 0;
      const mb = matchesService(b) ? 1 : 0;
      if (ma !== mb) return mb - ma;

      const va = sortBy === "price" ? a.basePrice || 0 : a.rating || 0;
      const vb = sortBy === "price" ? b.basePrice || 0 : b.rating || 0;
      return sortOrder === "desc" ? vb - va : va - vb;
    });

    dispatch({ type: "SET_FILTERED_PROVIDERS", payload: filtered.slice(0, MAX_PROVIDER_DISPLAY) });
  }, [searchTerm, state.providers, sortBy, sortOrder, serviceTypeValue]);

  // ----------------------------------------------------------------
  // LOCATION
  // ----------------------------------------------------------------
  const handleLocationUpdate = useCallback((lat, lng) => {
    if (typeof lat === "number" && typeof lng === "number" && !isNaN(lat) && !isNaN(lng)) {
      dispatch({ type: "SET_FORM", payload: { latitude: lat, longitude: lng } });
    }
  }, []);

  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      dispatch({ type: "SET_ERROR", payload: "Geolocation not supported by your browser" });
      return;
    }
    dispatch({ type: "SET_STATUS", payload: { geo: true } });

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!isMountedRef.current) return;
        const { latitude, longitude } = pos.coords;
        handleLocationUpdate(latitude, longitude);
        setMapCenter([latitude, longitude]);
        dispatch({ type: "SET_STATUS", payload: { geo: false } });
        dispatch({ type: "SET_ERROR", payload: null });
        toast.success("Location detected successfully!");
      },
      (err) => {
        if (!isMountedRef.current) return;
        dispatch({
          type: "SET_ERROR",
          payload: err.code === 1 ? "GPS access denied. Please pick location on map." : "Unable to detect location."
        });
        dispatch({ type: "SET_STATUS", payload: { geo: false } });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [handleLocationUpdate]);

  // ----------------------------------------------------------------
  // BOOKING + PAYMENT
  // ----------------------------------------------------------------
  const createBooking = useCallback(async (payload) => {
    try {
      const response = await api.post("/api/v1/bookings", payload, { timeout: REQUEST_TIMEOUT_MS });
      return response.data?.data || response.data;
    } catch (err) {
      throw new Error(err.response?.data?.message || err.message || "Failed to create booking");
    }
  }, []);

  const verifyPayment = useCallback(async (paymentResponse, bookingId) => {
    dispatch({ type: "SET_PAYMENT_LOADING", payload: true });

    const verificationData = {
      razorpayPaymentId: paymentResponse.razorpay_payment_id,
      razorpayOrderId: paymentResponse.razorpay_order_id,
      razorpaySignature: paymentResponse.razorpay_signature,
      bookingId
    };

    let lastError = null;

    for (let attempt = 0; attempt < MAX_RETRY_ATTEMPTS; attempt += 1) {
      try {
        const verifyRes = await api.post("/api/v1/payments/verify", verificationData, {
          timeout: REQUEST_TIMEOUT_MS
        });

        const ok =
          verifyRes.data?.status === "SUCCESS" ||
          verifyRes.data?.verified === true ||
          verifyRes.data?.success === true;

        if (!ok) throw new Error(verifyRes.data?.message || "Payment verification failed");

        const bookingRes = await api.get(`/api/v1/bookings/${bookingId}`, { timeout: REQUEST_TIMEOUT_MS });
        const bookingData = bookingRes.data?.data || bookingRes.data || {};
        const ctx = bookingContextRef.current || {};
        const priceRange = calculatePriceRange(ctx.serviceType);

        if (!isMountedRef.current) return true;

        dispatch({
          type: "SET_BOOKING_INFO",
          payload: {
            ...bookingData,
            bookingId: bookingData.bookingId || bookingData.id || bookingId,
            providerName: ctx.providerName || "Professional",
            serviceType: ctx.serviceType,
            scheduledAt: ctx.scheduledAt,
            paymentId: paymentResponse.razorpay_payment_id,
            estimatedPriceRange: priceRange?.range || "To be confirmed"
          }
        });
        dispatch({ type: "SET_SUCCESS", payload: "Booking confirmed! ₹50 fee adjusted in final bill." });
        dispatch({ type: "RESET_FORM" });
        setSearchTerm("");
        setShowPaymentModal(false);
        setPendingBookingId(null);
        setBookingPayload(null);
        dispatch({ type: "SET_STATUS", payload: { payment: false } });
        dispatch({ type: "SET_PAYMENT_LOADING", payload: false });
        return true;
      } catch (err) {
        lastError = err;
        if (attempt < MAX_RETRY_ATTEMPTS - 1) {
          await sleep(Math.min(RETRY_DELAY_MS * 2 ** attempt, MAX_RETRY_DELAY_MS));
        }
      }
    }

    if (isMountedRef.current) {
      const msg = lastError?.message || "Payment verification failed after multiple attempts";
      dispatch({ type: "SET_ERROR", payload: msg });
      dispatch({ type: "SET_STATUS", payload: { payment: false } });
      dispatch({ type: "SET_PAYMENT_LOADING", payload: false });
      setShowPaymentModal(false);
    }
    return false;
  }, []);

  const initiatePayment = useCallback(
    async (bookingId, payload) => {
      try {
        dispatch({ type: "SET_STATUS", payload: { payment: true } });
        dispatch({ type: "SET_PAYMENT_LOADING", payload: true });
        dispatch({ type: "SET_ERROR", payload: null });

        let currentUser = user;
        if (!currentUser) {
          try {
            const userData = localStorage.getItem("user");
            if (userData) currentUser = JSON.parse(userData);
          } catch (e) {
            console.error("Error loading user:", e);
          }
        }
        if (!currentUser) throw new Error("Please login to continue with payment");

        const paymentRequest = {
          bookingId,
          amount: BOOKING_FEE,
          currency: "INR",
          customerId: currentUser.id || currentUser.userId,
          customerName: currentUser.fullName || currentUser.name || "Customer",
          customerEmail: currentUser.email || "",
          customerPhone: currentUser.mobile || currentUser.phone || "",
          description: `Booking Fee for ${payload.serviceType || "Service"}`,
          metadata: {
            bookingId,
            area: payload.area,
            providerId: payload.providerId,
            serviceType: payload.serviceType,
            scheduledAt: payload.scheduledAt
          }
        };

        const response = await api.post("/api/v1/payments/initiate", paymentRequest, {
          timeout: REQUEST_TIMEOUT_MS,
          headers: { "Content-Type": "application/json", Accept: "application/json" }
        });

        if (!response.data) throw new Error("Empty response from payment service");

        const order = response.data?.data || response.data;
        const orderId = order.razorpayOrderId || order.orderId || order.id;
        const amount = order.amount || BOOKING_FEE * 100; // Razorpay expects paise
        const currency = order.currency || "INR";
        const envKey =
          typeof process !== "undefined" && process.env ? process.env.REACT_APP_RAZORPAY_KEY_ID : undefined;
        const key = order.key || order.razorpayKeyId || envKey;

        if (!orderId) throw new Error("Invalid payment order response: Missing order ID");
        if (!key) throw new Error("Payment key is not configured");

        if (typeof window.Razorpay === "undefined") {
          const loaded = await loadRazorpayScript();
          if (!loaded) throw new Error("Razorpay SDK not loaded. Please refresh the page.");
        }

        const options = {
          key,
          amount,
          currency,
          name: "Quickks",
          description: `Booking Fee - ${payload.serviceType || "Service"}`,
          order_id: orderId,
          prefill: {
            name: currentUser.fullName || currentUser.name || "Customer",
            email: currentUser.email || "",
            contact: currentUser.mobile || currentUser.phone || ""
          },
          notes: {
            bookingId: String(bookingId),
            area: payload.area || "",
            providerId: String(payload.providerId || ""),
            serviceType: payload.serviceType || ""
          },
          theme: { color: "#6366f1" },
          modal: {
            ondismiss: () => {
              if (!isMountedRef.current) return;
              dispatch({ type: "SET_STATUS", payload: { payment: false } });
              dispatch({ type: "SET_PAYMENT_LOADING", payload: false });
              dispatch({ type: "SET_ERROR", payload: "Payment cancelled. Please try again." });
              toast.error("Payment cancelled");
            }
          },
          handler: async (paymentResponse) => {
            const verified = await verifyPayment(paymentResponse, bookingId);
            if (verified) toast.success("Payment confirmed! Booking created.");
            else toast.error("Payment verification failed. Please contact support.");
          }
        };

        razorpayRef.current = new window.Razorpay(options);
        razorpayRef.current.on("payment.failed", (resp) => {
          if (!isMountedRef.current) return;
          const msg = resp?.error?.description || "Payment failed. Please try again.";
          dispatch({ type: "SET_STATUS", payload: { payment: false } });
          dispatch({ type: "SET_PAYMENT_LOADING", payload: false });
          dispatch({ type: "SET_ERROR", payload: msg });
          toast.error(msg);
        });

        // Close our confirm modal; Razorpay opens its own checkout
        setShowPaymentModal(false);
        razorpayRef.current.open();
      } catch (err) {
        console.error("Payment initiation failed:", err);
        dispatch({ type: "SET_STATUS", payload: { payment: false } });
        dispatch({ type: "SET_PAYMENT_LOADING", payload: false });
        setShowPaymentModal(false);

        let msg = "Payment failed. Please try again.";
        if (err.response) {
          const { status, data } = err.response;
          if (status === 400) msg = data?.message || data?.error || "Invalid payment request.";
          else if (status === 401) msg = "Please login to continue with payment.";
          else if (status === 403) msg = "You are not authorized to make this payment.";
          else if (status >= 500) msg = "Server error. Please try again later.";
        } else if (err.request) {
          msg = "No response from payment server. Please check your connection.";
        } else if (err.message) {
          msg = err.message;
        }
        dispatch({ type: "SET_ERROR", payload: msg });
        toast.error(msg);
      }
    },
    [user, verifyPayment]
  );

  // ----------------------------------------------------------------
  // SUBMIT
  // ----------------------------------------------------------------
  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (state.status.submitting || state.status.payment) return;

      const validation = validateBookingForm(state.form);
      if (!validation.isValid) {
        const firstField = Object.keys(validation.errors)[0];
        const firstError = validation.errors[firstField];
        dispatch({ type: "SET_ERROR", payload: firstError });
        toast.error(firstError);
        const el = document.querySelector(`[name="${firstField}"]`);
        if (el) {
          el.focus();
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        return;
      }

      if (isOffline) {
        const msg = "You are offline. Please check your connection.";
        dispatch({ type: "SET_ERROR", payload: msg });
        toast.error(msg);
        return;
      }

      if (!razorpayReady) {
        const msg = "Payment system is initializing. Please wait a moment.";
        dispatch({ type: "SET_ERROR", payload: msg });
        toast.error(msg);
        return;
      }

      let currentUser = user;
      if (!currentUser) {
        try {
          const userData = localStorage.getItem("user");
          if (userData) currentUser = JSON.parse(userData);
        } catch (err) {
          console.error("Error loading user:", err);
        }
      }
      if (!currentUser) {
        const msg = "Please login to continue with booking.";
        dispatch({ type: "SET_ERROR", payload: msg });
        toast.error(msg);
        navigate("/login");
        return;
      }

      dispatch({ type: "SET_ERROR", payload: null });
      dispatch({ type: "SET_STATUS", payload: { submitting: true } });

      try {
        const selectedProv = state.providers.find((p) => String(p.id) === String(state.form.providerId));
        if (!selectedProv) throw new Error("Selected provider not available");

        const selectedDate = new Date(state.form.scheduledAt);
        if (isNaN(selectedDate.getTime())) throw new Error("Invalid date selected");

        const payload = {
          providerId: Number(state.form.providerId),
          serviceType: state.form.serviceType.trim(),
          address: state.form.address.trim(),
          area: state.form.area,
          scheduledAt: selectedDate.toISOString(),
          latitude: parseFloat(state.form.latitude),
          longitude: parseFloat(state.form.longitude),
          serviceCharge: selectedProv.serviceCharge || selectedProv.basePrice || 0,
          description: `Booking for ${state.form.serviceType.trim()} in ${state.form.area}`
        };

        bookingContextRef.current = {
          providerName: selectedProv.fullName || selectedProv.name || "Professional",
          serviceType: payload.serviceType,
          scheduledAt: state.form.scheduledAt
        };

        // Re-use the pending booking if the user closed the payment popup and retried
        if (pendingBookingId && bookingPayload && JSON.stringify(bookingPayload) === JSON.stringify(payload)) {
          setShowPaymentModal(true);
          return;
        }

        const booking = await createBooking(payload);
        const bookingId = booking?.bookingId || booking?.id;
        if (!bookingId) throw new Error("No booking ID received from server");

        setPendingBookingId(bookingId);
        setBookingPayload(payload);
        setShowPaymentModal(true);
      } catch (err) {
        const msg = err.message || "Failed to create booking";
        dispatch({ type: "SET_ERROR", payload: msg });
        toast.error(msg);
      } finally {
        if (isMountedRef.current) dispatch({ type: "SET_STATUS", payload: { submitting: false } });
      }
    },
    [
      state.form,
      state.providers,
      state.status.submitting,
      state.status.payment,
      createBooking,
      razorpayReady,
      isOffline,
      user,
      navigate,
      pendingBookingId,
      bookingPayload
    ]
  );

  const handlePaymentConfirm = useCallback(async () => {
    if (pendingBookingId && bookingPayload) {
      await initiatePayment(pendingBookingId, bookingPayload);
    }
  }, [pendingBookingId, bookingPayload, initiatePayment]);

  // ----------------------------------------------------------------
  // DERIVED
  // ----------------------------------------------------------------
  const isFormValid = useMemo(
    () => validateBookingForm(state.form).isValid && razorpayReady && !isOffline,
    [state.form, razorpayReady, isOffline]
  );

  const areaOptions = useMemo(() => Object.keys(AREA_COORDS), []);
  const selectedProvider = useMemo(
    () => state.providers.find((p) => String(p.id) === String(state.form.providerId)),
    [state.providers, state.form.providerId]
  );

  const minDateTime = toLocalInput(new Date(Date.now() + MIN_BOOKING_HOURS * 3600 * 1000));
  const maxDateTime = toLocalInput(new Date(Date.now() + MAX_BOOKING_DAYS * 86400 * 1000));
  const busy = state.status.submitting || state.status.payment;

  // ----------------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------------
  const card = (
    <div style={styles.page}>
      {/* Header */}
      <div style={styles.header}>
        <button type="button" onClick={() => navigate(-1)} style={styles.backButton} aria-label="Go back">
          <FaArrowLeft />
        </button>
        <h2 style={styles.title}>Book a Professional</h2>
        <div style={{ justifySelf: "end" }}>
          <ConnectionStatus isOffline={isOffline} />
        </div>
      </div>

      {isOffline && (
        <div style={styles.offlineBanner} role="alert">
          <FaExclamationCircle style={{ color: "#f59e0b" }} />
          <span>You are offline. Please check your connection.</span>
        </div>
      )}

      {state.error && (
        <div style={styles.errorBanner} role="alert">
          <FaExclamationCircle style={{ color: "#ef4444", flexShrink: 0 }} />
          <span>{state.error}</span>
          <button
            type="button"
            onClick={() => dispatch({ type: "SET_ERROR", payload: null })}
            style={styles.errorClose}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {state.success && (
        <div style={styles.successBanner} role="alert">
          <FaCheckCircle style={{ color: "#10b981", flexShrink: 0 }} />
          <span>{state.success}</span>
          <button
            type="button"
            onClick={() => dispatch({ type: "SET_SUCCESS", payload: null })}
            style={styles.errorClose}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      <RefundPolicyModal isOpen={showRefundPolicy} onClose={() => setShowRefundPolicy(false)} />

      <SuccessModal
        open={!!state.bookingInfo}
        booking={state.bookingInfo}
        onClose={() => {
          dispatch({ type: "SET_BOOKING_INFO", payload: null });
          navigate("/bookings");
        }}
      />

      {showPaymentModal && (
        <Suspense fallback={<div style={styles.modalLoading}>Loading payment...</div>}>
          <PaymentModal
            isOpen={showPaymentModal}
            onClose={() => {
              setShowPaymentModal(false);
              dispatch({ type: "SET_PAYMENT_LOADING", payload: false });
            }}
            onConfirm={handlePaymentConfirm}
            amount={BOOKING_FEE}
            isLoading={state.paymentLoading || state.status.payment}
            serviceType={state.form.serviceType}
            providerName={selectedProvider?.fullName || selectedProvider?.name || ""}
            area={state.form.area}
          />
        </Suspense>
      )}

      {/* Scrollable form */}
      <div style={styles.scrollContainer}>
        <form onSubmit={handleSubmit} style={styles.form} noValidate>
          <FeeInfoBanner onShowRefundPolicy={() => setShowRefundPolicy(true)} />
          <PriceEstimator serviceType={state.form.serviceType} />

          {/* Area + Service type */}
          <div className="bk-row" style={styles.row}>
            <div style={styles.field}>
              <label style={styles.label} htmlFor="area">
                <FaMapPin /> Service Area *
              </label>
              <select
                id="area"
                name="area"
                value={state.form.area}
                onChange={(e) => {
                  dispatch({ type: "SET_FORM", payload: { area: e.target.value, providerId: "" } });
                  dispatch({ type: "SET_ERROR", payload: null });
                }}
                style={styles.select}
                required
              >
                <option value="">Select Area</option>
                {areaOptions.map((a) => (
                  <option key={`area-${a}`} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              {state.form.area && (
                <div style={styles.areaInfo}>
                  <FaInfoCircle size={12} style={{ flexShrink: 0 }} />
                  <span>Showing professionals in {state.form.area}</span>
                </div>
              )}
            </div>

            <div style={styles.field}>
              <label style={styles.label} htmlFor="serviceType">
                <FaTools /> Service Type *
              </label>
              <div style={styles.iconInputWrapper}>
                <FaTools style={styles.innerIcon} />
                <input
                  id="serviceType"
                  name="serviceType"
                  value={state.form.serviceType}
                  onChange={(e) => dispatch({ type: "SET_FORM", payload: { serviceType: e.target.value } })}
                  style={styles.inputWithIcon}
                  placeholder="e.g., Fan Repair, Wiring"
                  required
                  minLength={2}
                  autoComplete="off"
                />
              </div>
            </div>
          </div>

          {/* Address */}
          <div style={styles.field}>
            <label style={styles.label} htmlFor="address">
              <FaHome /> Full Address *
            </label>
            <textarea
              id="address"
              name="address"
              rows={3}
              value={state.form.address}
              onChange={(e) => dispatch({ type: "SET_FORM", payload: { address: e.target.value } })}
              style={styles.textarea}
              placeholder="House No, Building Name, Landmark..."
              required
              minLength={10}
            />
          </div>

          {/* Date + Professionals */}
          <div className="bk-row" style={styles.row}>
            <div style={styles.field}>
              <label style={styles.label} htmlFor="scheduledAt">
                <FaRegClock /> Date &amp; Time *
              </label>
              <input
                id="scheduledAt"
                name="scheduledAt"
                type="datetime-local"
                value={state.form.scheduledAt}
                onChange={(e) => dispatch({ type: "SET_FORM", payload: { scheduledAt: e.target.value } })}
                min={minDateTime}
                max={maxDateTime}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.field} id="providerId" name="providerId">
              <label style={styles.label}>
                <FaUserTie /> Select Professional *
              </label>
              {state.status.providers ? (
                <div style={styles.loaderBox}>
                  <FaSpinner className="bk-spin" /> Loading experts...
                </div>
              ) : (
                <div style={styles.providersList}>
                  {state.providers.length > 0 && (
                    <div style={styles.filterBar}>
                      <div style={{ position: "relative", flex: 1 }}>
                        <FaSearch style={styles.searchIcon} />
                        <input
                          placeholder="Search providers..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          style={styles.searchInput}
                        />
                      </div>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        style={styles.filterSelect}
                        aria-label="Sort by"
                      >
                        <option value="rating">Rating</option>
                        <option value="price">Price</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setSortOrder((o) => (o === "desc" ? "asc" : "desc"))}
                        style={styles.sortBtn}
                        aria-label="Toggle sort order"
                      >
                        {sortOrder === "desc" ? <FaSortDown /> : <FaSortUp />}
                      </button>
                    </div>
                  )}

                  {state.filteredProviders.length === 0 ? (
                    <div style={styles.noProviders}>
                      {state.form.area ? (
                        <p style={{ margin: 0 }}>No experts available in {state.form.area}</p>
                      ) : (
                        <p style={{ margin: 0 }}>Select an area first to see professionals</p>
                      )}
                    </div>
                  ) : (
                    state.filteredProviders.map((provider) => (
                      <ProviderCard
                        key={provider.id}
                        provider={provider}
                        isSelected={String(state.form.providerId) === String(provider.id)}
                        onSelect={(p) => {
                          dispatch({ type: "SET_FORM", payload: { providerId: String(p.id) } });
                          toast.success(`Selected ${p.fullName || p.name || "professional"}`);
                        }}
                        isOnline={state.onlineProviders.has(String(provider.id))}
                      />
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Map */}
          <div style={styles.field}>
            <div style={styles.mapLabelRow}>
              <label style={styles.label}>
                <FaMapMarkerAlt /> Pin Your Location {state.form.latitude ? "📍" : "*"}
              </label>
              <button
                type="button"
                onClick={detectLocation}
                disabled={state.status.geo}
                style={styles.locBtn}
              >
                {state.status.geo ? <FaSpinner className="bk-spin" /> : <FaMapMarkerAlt />} Use My Location
              </button>
            </div>
            <div style={styles.mapWrapper}>
              <MapContainer center={mapCenter} zoom={14} style={styles.map} scrollWheelZoom={false}>
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution="&copy; OpenStreetMap contributors"
                />
                <MapEvents onClick={handleLocationUpdate} />
                <RecenterMap center={mapCenter} />
                {state.form.latitude && state.form.longitude && (
                  <Marker position={[state.form.latitude, state.form.longitude]} />
                )}
              </MapContainer>
            </div>
            {state.form.latitude && state.form.longitude && (
              <div style={styles.coordsInfo}>Location pinned ✓</div>
            )}
          </div>

          {/* Payment summary */}
          {isFormValid && selectedProvider && (
            <div style={styles.paymentSummary}>
              <div style={styles.paymentRow}>
                <span>Booking Fee (adjustable):</span>
                <span style={styles.paymentAmount}>{formatCurrency(BOOKING_FEE)}</span>
              </div>
              <div style={styles.paymentNote}>
                <FaCreditCard /> Pay {formatCurrency(BOOKING_FEE)} now. We'll deduct it from final bill.
              </div>
              <div style={styles.selectedProviderInfo}>
                <FaUserTie /> Selected: {selectedProvider.fullName || selectedProvider.name}
              </div>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={busy}
            style={{
              ...styles.submitBtn,
              opacity: busy ? 0.7 : isFormValid ? 1 : 0.85,
              cursor: busy ? "not-allowed" : "pointer"
            }}
          >
            {busy ? (
              <>
                <FaSpinner className="bk-spin" /> {state.status.payment ? "Processing Payment..." : "Creating Booking..."}
              </>
            ) : (
              <>
                <FaCreditCard /> Pay {formatCurrency(BOOKING_FEE)} &amp; Confirm
              </>
            )}
          </button>

          <div style={styles.termsText}>
            By confirming, you agree to our refund policy. {formatCurrency(BOOKING_FEE)} booking fee adjusted in
            final bill.
          </div>
        </form>
      </div>

      <style>{`
        .bk-spin { animation: bk-spin 1s linear infinite; }
        @keyframes bk-spin { to { transform: rotate(360deg); } }
        @media (max-width: 640px) {
          .bk-row { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );

  if (!asModal) return card;
  return <div style={styles.overlay}>{card}</div>;
};

BookingForm.propTypes = { asModal: PropTypes.bool };

// ================================================================
// STYLES
// ================================================================
const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background: "rgba(15, 23, 42, 0.65)",
    backdropFilter: "blur(6px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 16
  },
  page: {
    width: "100%",
    maxWidth: 750,
    background: "#fff",
    padding: 28,
    borderRadius: 24,
    boxShadow: "0 20px 40px rgba(0,0,0,0.15)",
    display: "flex",
    flexDirection: "column",
    height: "92vh",
    maxHeight: 800,
    boxSizing: "border-box"
  },
  header: {
    display: "grid",
    gridTemplateColumns: "1fr auto 1fr",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
    flexShrink: 0
  },
  backButton: {
    background: "#f1f5f9",
    border: "none",
    width: 44,
    height: 44,
    borderRadius: 12,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 18,
    justifySelf: "start"
  },
  title: { fontSize: 28, fontWeight: 800, margin: 0, color: "#0f172a", textAlign: "center" },
  scrollContainer: { overflowY: "auto", flex: 1, paddingRight: 6, minHeight: 0 },
  form: { display: "flex", flexDirection: "column", gap: 18 },
  row: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 },
  field: { display: "flex", flexDirection: "column", gap: 8, minWidth: 0 },
  label: {
    fontSize: 15,
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    gap: 8,
    color: "#334155"
  },
  input: {
    border: "2px solid #e2e8f0",
    borderRadius: 14,
    padding: "13px 16px",
    fontSize: 16,
    background: "#f8fafc",
    outline: "none",
    width: "100%",
    boxSizing: "border-box"
  },
  select: {
    border: "2px solid #e2e8f0",
    borderRadius: 14,
    padding: "15px 16px",
    fontSize: 18,
    background: "#f8fafc",
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
    cursor: "pointer"
  },
  textarea: {
    border: "2px solid #e2e8f0",
    borderRadius: 14,
    padding: "14px 18px",
    fontSize: 17,
    minHeight: 100,
    background: "#f8fafc",
    outline: "none",
    resize: "vertical",
    width: "100%",
    boxSizing: "border-box",
    fontFamily: "inherit"
  },
  iconInputWrapper: { position: "relative", width: "100%" },
  innerIcon: {
    position: "absolute",
    left: 16,
    top: "50%",
    transform: "translateY(-50%)",
    color: "#9ca3af",
    fontSize: 22
  },
  inputWithIcon: {
    width: "100%",
    border: "2px solid #e2e8f0",
    borderRadius: 14,
    padding: "15px 14px 15px 56px",
    fontSize: 17,
    background: "#f8fafc",
    outline: "none",
    boxSizing: "border-box"
  },
  mapWrapper: {
    borderRadius: 16,
    overflow: "hidden",
    border: "2px solid #e2e8f0",
    height: 260,
    position: "relative",
    background: "#f1f5f9",
    isolation: "isolate"
  },
  map: { width: "100%", height: "100%" },
  mapLabelRow: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" },
  locBtn: {
    background: "#ecfdf5",
    color: "#059669",
    padding: "8px 12px",
    border: "1px solid #10b981",
    borderRadius: 8,
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    gap: 6
  },
  submitBtn: {
    background: "linear-gradient(135deg, #6366f1, #a855f7)",
    color: "#fff",
    padding: 16,
    borderRadius: 14,
    border: "none",
    fontWeight: 800,
    fontSize: 16,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
    flexShrink: 0
  },
  loaderBox: {
    padding: 14,
    background: "#f3f4f6",
    borderRadius: 12,
    textAlign: "center",
    fontSize: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    color: "#64748b"
  },
  providersList: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    maxHeight: 320,
    overflowY: "auto",
    padding: 2
  },
  filterBar: { display: "flex", gap: 8, marginBottom: 4 },
  searchIcon: {
    position: "absolute",
    left: 10,
    top: "50%",
    transform: "translateY(-50%)",
    color: "#94a3b8",
    fontSize: 14
  },
  searchInput: {
    width: "100%",
    padding: "9px 12px 9px 32px",
    border: "2px solid #e2e8f0",
    borderRadius: 10,
    fontSize: 13,
    background: "#f8fafc",
    outline: "none",
    boxSizing: "border-box"
  },
  filterSelect: {
    padding: "9px 10px",
    borderRadius: 10,
    border: "2px solid #e2e8f0",
    fontSize: 12,
    background: "#fff",
    cursor: "pointer"
  },
  sortBtn: {
    padding: "9px 12px",
    borderRadius: 10,
    border: "2px solid #e2e8f0",
    background: "#fff",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  },
  noProviders: {
    padding: 20,
    textAlign: "center",
    color: "#94a3b8",
    background: "#f8fafc",
    borderRadius: 12,
    fontSize: 14
  },
  providerCard: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: 12,
    border: "2px solid #e2e8f0",
    borderRadius: 12,
    cursor: "pointer",
    background: "#fff",
    transition: "border-color 0.2s, background 0.2s"
  },
  providerCardSelected: { borderColor: "#6366f1", background: "#eef2ff" },
  providerCardUnavailable: { opacity: 0.6, cursor: "not-allowed", background: "#f3f4f6" },
  providerAvatar: {
    width: 42,
    height: 42,
    borderRadius: "50%",
    background: "#eef2ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    flexShrink: 0
  },
  onlineIndicator: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: "50%",
    background: "#10b981",
    border: "2px solid #fff"
  },
  onlineStatus: { color: "#10b981", fontSize: 10, fontWeight: 700, marginLeft: 6 },
  offlineStatus: { color: "#ef4444", fontSize: 10, fontWeight: 700, marginLeft: 6 },
  providerInfo: { flex: 1, minWidth: 0 },
  providerName: {
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 14,
    color: "#0f172a"
  },
  providerRating: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    fontSize: 11,
    color: "#64748b",
    flexWrap: "wrap"
  },
  providerExperience: { marginLeft: 8, color: "#94a3b8" },
  providerServiceType: { fontSize: 11, color: "#6366f1", fontWeight: 600 },
  providerCharge: { fontSize: 12, fontWeight: 800, color: "#059669" },
  providerArea: { fontSize: 10, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 },
  providerSelectIndicator: { flexShrink: 0, marginLeft: "auto" },
  selectCircle: { width: 20, height: 20, borderRadius: "50%", border: "2px solid #d1d5db" },
  areaInfo: {
    fontSize: 16,
    color: "#6366f1",
    marginTop: 2,
    display: "flex",
    alignItems: "flex-start",
    gap: 6,
    lineHeight: 1.3
  },
  coordsInfo: { marginTop: 8, fontSize: 12, color: "#10b981", textAlign: "center" },
  offlineBanner: {
    background: "#fef3c7",
    border: "1px solid #f59e0b",
    borderRadius: 12,
    padding: "10px 14px",
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    color: "#92400e",
    fontSize: 14,
    flexShrink: 0
  },
  errorBanner: {
    background: "#fee2e2",
    border: "1px solid #fecaca",
    borderRadius: 14,
    padding: "16px 20px",
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
    color: "#991b1b",
    fontSize: 18,
    flexShrink: 0
  },
  successBanner: {
    background: "#ecfdf5",
    border: "1px solid #bbf7d0",
    borderRadius: 14,
    padding: "16px 20px",
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
    color: "#065f46",
    fontSize: 16,
    flexShrink: 0
  },
  errorClose: {
    marginLeft: "auto",
    background: "none",
    border: "none",
    fontSize: 24,
    cursor: "pointer",
    color: "inherit",
    lineHeight: 1
  },
  connectionStatusOnline: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 15,
    color: "#10b981",
    fontWeight: 700,
    padding: "8px 16px",
    borderRadius: 20,
    background: "#ecfdf5"
  },
  connectionStatusOffline: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 15,
    color: "#ef4444",
    fontWeight: 700,
    padding: "8px 16px",
    borderRadius: 20,
    background: "#fee2e2"
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.8)",
    backdropFilter: "blur(4px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
    padding: 20
  },
  modalBox: {
    background: "#fff",
    padding: 28,
    borderRadius: 20,
    maxWidth: 420,
    width: "100%",
    maxHeight: "90vh",
    overflowY: "auto",
    boxShadow: "0 20px 60px rgba(0,0,0,0.3)"
  },
  modalTitle: { fontSize: 20, fontWeight: 700, marginBottom: 16, textAlign: "center", color: "#0f172a" },
  modalSubtitle: { textAlign: "center", color: "#6b7280", marginBottom: 20 },
  modalLoading: {
    position: "fixed",
    inset: 0,
    zIndex: 9999,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(15, 23, 42, 0.6)",
    color: "#fff"
  },
  policySection: { marginBottom: 16 },
  policyItem: {
    display: "flex",
    gap: 12,
    padding: 12,
    background: "#f0f9ff",
    borderRadius: 12,
    border: "1px solid #bae6fd",
    marginBottom: 12
  },
  policyList: { margin: "6px 0 0 18px", fontSize: 13, color: "#374151" },
  policyNote: {
    background: "#f3f4f6",
    padding: 12,
    borderRadius: 8,
    fontSize: 13,
    color: "#4b5563",
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 20
  },
  modalButton: {
    width: "100%",
    padding: 12,
    background: "#4f46e5",
    color: "white",
    border: "none",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 14
  },
  modalDetails: {
    textAlign: "left",
    background: "#f8fafc",
    padding: 16,
    borderRadius: 12,
    border: "1px solid #e2e8f0",
    margin: "14px 0"
  },
  detailRow: { display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13, gap: 12 },
  copyBtn: { background: "none", border: "none", cursor: "pointer", color: "#6b7280", padding: 4, borderRadius: 4 },
  successIconWrapper: {
    background: "#f0fdf4",
    width: 80,
    height: 80,
    borderRadius: 40,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 20px"
  },
  modalActions: { display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginTop: 20 },
  shareBtn: {
    background: "#25D366",
    color: "#fff",
    padding: "10px 20px",
    borderRadius: 12,
    border: "none",
    cursor: "pointer",
    fontWeight: 600,
    display: "flex",
    alignItems: "center",
    gap: 8
  },
  closeBtnSecondary: {
    background: "#f1f5f9",
    color: "#475569",
    padding: "10px 20px",
    borderRadius: 12,
    border: "none",
    cursor: "pointer",
    fontWeight: 600
  },
  viewBookingsBtn: {
    background: "#10b981",
    color: "#fff",
    padding: "10px 24px",
    borderRadius: 12,
    border: "none",
    cursor: "pointer",
    fontWeight: 600
  },
  feeBanner: {
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: 14,
    padding: "18px 22px",
    display: "flex",
    flexDirection: "column",
    gap: 10
  },
  feeBannerRow: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" },
  refundPolicyBtn: {
    marginLeft: "auto",
    background: "none",
    border: "none",
    color: "#3b82f6",
    textDecoration: "underline",
    cursor: "pointer",
    fontSize: 17,
    padding: 0
  },
  feeBannerNote: { fontSize: 16, color: "#1e40af", display: "flex", alignItems: "center", gap: 8 },
  tickBox: {
    background: "#22c55e",
    color: "#fff",
    borderRadius: 3,
    padding: 2,
    fontSize: 16,
    flexShrink: 0
  },
  estimateBox: { background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 12, padding: "12px 16px" },
  estimateRow: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  estimateText: { fontSize: 14, color: "#166534", fontWeight: 500 },
  estimateNote: { fontSize: 12, color: "#6b7280", marginLeft: "auto" },
  estimateInfo: { fontSize: 12, color: "#6b7280", marginTop: 6, display: "flex", alignItems: "center", gap: 4 },
  paymentSummary: { background: "#f8fafc", border: "2px solid #e2e8f0", borderRadius: 12, padding: "14px 16px" },
  paymentRow: { display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 500, fontSize: 15 },
  paymentAmount: { fontSize: 18, fontWeight: 800, color: "#059669" },
  paymentNote: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 8,
    display: "flex",
    alignItems: "center",
    borderTop: "1px dashed #cbd5e1",
    paddingTop: 8,
    gap: 6
  },
  selectedProviderInfo: {
    fontSize: 13,
    color: "#059669",
    marginTop: 8,
    paddingTop: 8,
    borderTop: "1px solid #e2e8f0",
    display: "flex",
    alignItems: "center",
    gap: 8
  },
  termsText: { fontSize: 11, color: "#94a3b8", textAlign: "center", paddingBottom: 8 }
};

export default BookingForm;
