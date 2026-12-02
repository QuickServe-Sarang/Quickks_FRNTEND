
import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
  useReducer,
  lazy,
  Suspense,
  memo,
} from "react";

import { useNavigate } from "react-router-dom";
import PropTypes from "prop-types";
import toast from "react-hot-toast";

import api from "../api/api";

import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  FaMapMarkerAlt,
  FaCalendarAlt,
  FaUser,
  FaPhone,
  FaCheckCircle,
  FaClock,
  FaRupeeSign,
  FaStar,
  FaSearch,
  FaSyncAlt,
  FaInfoCircle,
  FaTimes,
  FaArrowRight,
  FaLocationArrow,
  FaCreditCard,
  FaShieldAlt,
  FaExclamationCircle,
  FaWhatsapp,
} from "react-icons/fa";

import { MdWifiOff } from "react-icons/md";

const PaymentModal = lazy(() =>
  import("./payment/PaymentModal")
);

// ======================================================
// CONSTANTS
// ======================================================

const AREA_COORDS = {
  Kothrud: [18.5074, 73.8077],
  Wakad: [18.5993, 73.7625],
  Hinjewadi: [18.5912, 73.7389],
  "Koregaon Park": [18.5362, 73.8939],
  Baner: [18.559, 73.7868],
  Aundh: [18.5602, 73.807],
  Pimpri: [18.6298, 73.7997],
  "Viman Nagar": [18.5679, 73.9143],
  Hadapsar: [18.5089, 73.9259],
  Magarpatta: [18.5167, 73.9272],
};

const DEFAULT_CENTER = [18.5204, 73.8567];

const BOOKING_FEE = 50;
const MAX_RETRY_ATTEMPTS = 3;
const REQUEST_TIMEOUT = 30000;
const MIN_BOOKING_ADVANCE_HOURS = 2;
const MAX_BOOKING_DAYS = 30;
const MAX_PROVIDERS = 50;
const PROVIDER_POLL_INTERVAL = 30000;

// ======================================================
// LEAFLET MARKER ICON FIX
// ======================================================

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// ======================================================
// HELPER FUNCTIONS
// ======================================================

const formatCurrency = (amount) => {
  const value = Number(amount);

  if (!Number.isFinite(value)) return "₹0";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
};

const formatDate = (date) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const calculatePriceRange = (providers = []) => {
  if (!Array.isArray(providers) || providers.length === 0) {
    return {
      min: 0,
      max: 0,
      average: 0,
    };
  }

  const prices = providers
    .map((provider) =>
      Number(
        provider.price ??
        provider.basePrice ??
        provider.servicePrice ??
        0
      )
    )
    .filter((price) => Number.isFinite(price) && price > 0);

  if (prices.length === 0) {
    return {
      min: 0,
      max: 0,
      average: 0,
    };
  }

  const min = Math.min(...prices);
  const max = Math.max(...prices);

  const average =
    prices.reduce((total, price) => total + price, 0) /
    prices.length;

  return {
    min,
    max,
    average: Math.round(average),
  };
};

const validateBookingForm = (form) => {
  if (!form.area) {
    return "Please select your area.";
  }

  if (!form.serviceType) {
    return "Please select a service.";
  }

  if (!form.address?.trim()) {
    return "Please enter your complete address.";
  }

  if (!form.scheduledAt) {
    return "Please select booking date and time.";
  }

  const bookingDate = new Date(form.scheduledAt);

  if (Number.isNaN(bookingDate.getTime())) {
    return "Please select a valid date and time.";
  }

  const now = Date.now();

  const minimumDate =
    now + MIN_BOOKING_ADVANCE_HOURS * 60 * 60 * 1000;

  const maximumDate =
    now + MAX_BOOKING_DAYS * 24 * 60 * 60 * 1000;

  if (bookingDate.getTime() < minimumDate) {
    return "Booking must be at least 2 hours in advance.";
  }

  if (bookingDate.getTime() > maximumDate) {
    return "Booking cannot be scheduled more than 30 days ahead.";
  }

  if (!form.providerId) {
    return "Please select a service provider.";
  }

  if (
    form.latitude != null &&
    !Number.isFinite(Number(form.latitude))
  ) {
    return "Please select a valid map location.";
  }

  if (
    form.longitude != null &&
    !Number.isFinite(Number(form.longitude))
  ) {
    return "Please select a valid map location.";
  }

  return null;
};

// ======================================================
// LOCAL DATETIME HELPER
// ======================================================

const getLocalDateTimeValue = (date) => {
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return localDate.toISOString().slice(0, 16);
};

const getMinimumBookingDate = () => {
  return getLocalDateTimeValue(
    new Date(Date.now() + MIN_BOOKING_ADVANCE_HOURS * 60 * 60 * 1000)
  );
};

const getMaximumBookingDate = () => {
  return getLocalDateTimeValue(
    new Date(Date.now() + MAX_BOOKING_DAYS * 24 * 60 * 60 * 1000)
  );
};

// ======================================================
// RAZORPAY SCRIPT LOADER
// ======================================================

let razorpayLoadPromise = null;
let razorpayLoaded = false;

const loadRazorpayScript = async () => {
  if (window.Razorpay) {
    razorpayLoaded = true;
    return true;
  }

  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise((resolve) => {
    const script = document.createElement("script");

    script.src =
      "https://checkout.razorpay.com/v1/checkout.js";

    script.async = true;

    script.onload = () => {
      razorpayLoaded = Boolean(window.Razorpay);

      if (!razorpayLoaded) {
        razorpayLoadPromise = null;
      }

      resolve(razorpayLoaded);
    };

    script.onerror = () => {
      razorpayLoadPromise = null;
      razorpayLoaded = false;
      resolve(false);
    };

    document.body.appendChild(script);
  });

  return razorpayLoadPromise;
};

// ======================================================
// INITIAL STATE
// ======================================================

const createInitialState = () => ({
  form: {
    area: "",
    providerId: "",
    serviceType: "",
    address: "",
    scheduledAt: "",
    latitude: null,
    longitude: null,
  },

  providers: [],
  filteredProviders: [],

  error: null,
  success: false,

  bookingInfo: null,

  paymentLoading: false,

  status: {
    loading: false,
    providersLoading: false,
    bookingLoading: false,
    payment: "idle",
  },

  onlineProviders: new Set(),

  retryCount: 0,
});

// ======================================================
// REDUCER
// ======================================================

const bookingReducer = (state, action) => {
  switch (action.type) {
    case "UPDATE_FORM":
      return {
        ...state,
        form: {
          ...state.form,
          [action.field]: action.value,
        },
        error: null,
      };

    case "SET_FORM":
      return {
        ...state,
        form: {
          ...state.form,
          ...action.payload,
        },
        error: null,
      };

    case "SET_PROVIDERS":
      return {
        ...state,
        providers: action.payload,
        filteredProviders: action.payload,
        status: {
          ...state.status,
          providersLoading: false,
        },
      };

    case "SET_FILTERED_PROVIDERS":
      return {
        ...state,
        filteredProviders: action.payload,
      };

    case "SET_ERROR":
      return {
        ...state,
        error: action.payload,
        status: {
          ...state.status,
          bookingLoading: false,
          payment: "idle",
        },
        paymentLoading: false,
      };

    case "CLEAR_ERROR":
      return {
        ...state,
        error: null,
      };

    case "SET_LOADING":
      return {
        ...state,
        status: {
          ...state.status,
          loading: action.payload,
        },
      };

    case "SET_PROVIDERS_LOADING":
      return {
        ...state,
        status: {
          ...state.status,
          providersLoading: action.payload,
        },
      };

    case "SET_BOOKING_LOADING":
      return {
        ...state,
        status: {
          ...state.status,
          bookingLoading: action.payload,
        },
      };

    case "SET_PAYMENT_LOADING":
      return {
        ...state,
        paymentLoading: action.payload,
        status: {
          ...state.status,
          payment: action.payload ? "processing" : "idle",
        },
      };

    case "SET_PAYMENT_STATUS":
      return {
        ...state,
        status: {
          ...state.status,
          payment: action.payload,
        },
      };

    case "SET_ONLINE_PROVIDERS":
      return {
        ...state,
        onlineProviders: new Set(action.payload || []),
      };

    case "SET_BOOKING_INFO":
      return {
        ...state,
        bookingInfo: action.payload,
        success: true,
        status: {
          ...state.status,
          bookingLoading: false,
          payment: "success",
        },
        paymentLoading: false,
      };

    case "SET_RETRY_COUNT":
      return {
        ...state,
        retryCount: action.payload,
      };

    case "RESET":
      return createInitialState();

    default:
      return state;
  }
};

// ======================================================
// PROVIDER NORMALIZER
// ======================================================

const normalizeProviders = (response) => {
  const body = response?.data?.data ?? response?.data ?? response;

  const list = Array.isArray(body)
    ? body
    : body?.providers ??
      body?.content ??
      body?.results ??
      [];

  if (!Array.isArray(list)) return [];

  return list
    .slice(0, MAX_PROVIDERS)
    .filter(Boolean)
    .map((provider) => ({
      ...provider,
      id: String(
        provider.id ??
        provider.providerId ??
        provider.userId ??
        ""
      ),
      name:
        provider.name ??
        provider.fullName ??
        provider.providerName ??
        "Service Provider",
      price: Number(
        provider.price ??
        provider.basePrice ??
        provider.servicePrice ??
        0
      ),
      rating: Number(provider.rating ?? 0),
      available:
        provider.available !== false &&
        provider.isAvailable !== false,
    }))
    .filter((provider) => provider.id);
};

// ======================================================
// MAP COMPONENTS
// ======================================================

const RecenterMap = ({ center }) => {
  const map = useMap();

  useEffect(() => {
    if (
      Array.isArray(center) &&
      center.length === 2 &&
      Number.isFinite(center[0]) &&
      Number.isFinite(center[1])
    ) {
      map.setView(center, map.getZoom());
    }
  }, [center, map]);

  return null;
};

RecenterMap.propTypes = {
  center: PropTypes.arrayOf(PropTypes.number).isRequired,
};

const MapEvents = ({ onLocationSelect }) => {
  useMapEvents({
    click(event) {
      onLocationSelect(
        event.latlng.lat,
        event.latlng.lng
      );
    },
  });

  return null;
};

MapEvents.propTypes = {
  onLocationSelect: PropTypes.func.isRequired,
};

// ======================================================
// SMALL HELPER COMPONENTS
// ======================================================

const ConnectionStatus = memo(({ isOffline }) => {
  if (!isOffline) return null;

  return (
    <div className="connection-status offline">
      <MdWifiOff />
      <span>You are currently offline.</span>
    </div>
  );
});

ConnectionStatus.propTypes = {
  isOffline: PropTypes.bool.isRequired,
};

const PriceEstimator = memo(({ providers }) => {
  const priceRange = useMemo(
    () => calculatePriceRange(providers),
    [providers]
  );

  if (!providers.length || !priceRange.max) return null;

  return (
    <div className="price-estimator">
      <div className="price-estimator-title">
        <FaRupeeSign />
        Estimated Service Price
      </div>

      <div className="price-estimator-value">
        {priceRange.min === priceRange.max
          ? formatCurrency(priceRange.min)
          : `${formatCurrency(priceRange.min)} - ${formatCurrency(priceRange.max)}`}
      </div>

      <small>
        Final price may vary depending on service requirements.
      </small>
    </div>
  );
});

PriceEstimator.propTypes = {
  providers: PropTypes.array.isRequired,
};

const FeeInfoBanner = memo(() => (
  <div className="fee-info-banner">
    <FaInfoCircle />
    <span>
      A booking fee of {formatCurrency(BOOKING_FEE)} is applicable.
    </span>
  </div>
));

// ======================================================
// PROVIDER CARD
// ======================================================

const ProviderCard = memo(
  ({ provider, selected, isOnline, onSelect }) => {
    return (
      <div
        className={`provider-card ${selected ? "selected" : ""}`}
        onClick={() => onSelect(provider.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect(provider.id);
          }
        }}
      >
        <div className="provider-card-header">
          <div className="provider-avatar">
            <FaUser />
          </div>

          <div className="provider-details">
            <h4>{provider.name}</h4>

            <div className="provider-rating">
              <FaStar />
              <span>
                {provider.rating
                  ? provider.rating.toFixed(1)
                  : "New"}
              </span>
            </div>
          </div>

          {selected && (
            <FaCheckCircle className="provider-selected-icon" />
          )}
        </div>

        <div className="provider-card-footer">
          <span
            className={`provider-online-status ${
              isOnline ? "online" : "offline"
            }`}
          >
            <span className="status-dot" />
            {isOnline ? "Online" : "Offline"}
          </span>

          <strong>
            {provider.price > 0
              ? formatCurrency(provider.price)
              : "Price on request"}
          </strong>
        </div>
      </div>
    );
  }
);

ProviderCard.propTypes = {
  provider: PropTypes.object.isRequired,
  selected: PropTypes.bool.isRequired,
  isOnline: PropTypes.bool.isRequired,
  onSelect: PropTypes.func.isRequired,
};

// ======================================================
// REFUND POLICY MODAL
// ======================================================

const RefundPolicyModal = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="booking-modal refund-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
        >
          <FaTimes />
        </button>

        <h3>
          <FaShieldAlt /> Refund Policy
        </h3>

        <p>
          Please review the booking fee and cancellation policy
          before confirming your booking.
        </p>

        <ul>
          <li>
            Booking fee is collected during the booking process.
          </li>
          <li>
            Refund eligibility depends on booking status and
            applicable cancellation rules.
          </li>
          <li>
            Contact Quickks support for refund-related questions.
          </li>
        </ul>

        <button
          type="button"
          className="primary-button"
          onClick={onClose}
        >
          I Understand
        </button>
      </div>
    </div>
  );
};

RefundPolicyModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

// ======================================================
// SUCCESS MODAL
// ======================================================

const SuccessModal = ({
  booking,
  onClose,
  onTrack,
}) => {
  if (!booking) return null;

  const bookingId =
    booking.bookingId ??
    booking.id ??
    booking.booking?.id ??
    "";

  return (
    <div className="modal-overlay">
      <div className="booking-modal success-modal">
        <div className="success-icon">
          <FaCheckCircle />
        </div>

        <h2>Booking Successful!</h2>

        <p>
          Your booking has been confirmed successfully.
        </p>

        {bookingId && (
          <div className="booking-reference">
            <span>Booking ID</span>
            <strong>{bookingId}</strong>
          </div>
        )}

        {booking.scheduledAt && (
          <div className="booking-reference">
            <span>Scheduled Date</span>
            <strong>{formatDate(booking.scheduledAt)}</strong>
          </div>
        )}

        <div className="success-modal-actions">
          <button
            type="button"
            className="primary-button"
            onClick={onTrack}
          >
            Track Booking
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={onClose}
          >
            New Booking
          </button>
        </div>
      </div>
    </div>
  );
};

SuccessModal.propTypes = {
  booking: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onTrack: PropTypes.func.isRequired,
};

// ======================================================
// MAIN BOOKING FORM COMPONENT
// ======================================================

const BookingForm = () => {
  const navigate = useNavigate();

  const [state, dispatch] = useReducer(
    bookingReducer,
    undefined,
    createInitialState
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("rating");

  const [razorpayReady, setRazorpayReady] = useState(false);
  const [refundPolicyOpen, setRefundPolicyOpen] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);

  const [user, setUser] = useState(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined"
      ? !navigator.onLine
      : false
  );

  const [loadingProviders, setLoadingProviders] = useState(false);

  const [pendingBookingId, setPendingBookingId] = useState(null);
  const [bookingPayload, setBookingPayload] = useState(null);

  const providersCache = useRef(new Map());
  const abortController = useRef(null);

  const mounted = useRef(true);
  const paymentRetryTimeout = useRef(null);
  const razorpay = useRef(null);

  const areaTimeout = useRef(null);
  const pollingInterval = useRef(null);

  const paymentVerificationInProgress = useRef(false);

  // ====================================================
  // USER DETAILS
  // ====================================================

  useEffect(() => {
    mounted.current = true;

    try {
      const savedUser = localStorage.getItem("user");

      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }
    } catch (error) {
      console.error("Unable to read user details:", error);
    }

    return () => {
      mounted.current = false;

      if (abortController.current) {
        abortController.current.abort();
      }

      if (areaTimeout.current) {
        clearTimeout(areaTimeout.current);
      }

      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
      }

      if (paymentRetryTimeout.current) {
        clearTimeout(paymentRetryTimeout.current);
      }

      if (razorpay.current?.close) {
        razorpay.current.close();
      }
    };
  }, []);

  // ====================================================
  // ONLINE / OFFLINE STATUS
  // ====================================================

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // ====================================================
  // RAZORPAY SCRIPT
  // ====================================================

  useEffect(() => {
    let active = true;

    loadRazorpayScript().then((loaded) => {
      if (active && mounted.current) {
        setRazorpayReady(loaded);

        if (!loaded) {
          console.error("Razorpay script failed to load.");
        }
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // ====================================================
  // UPDATE FORM
  // ====================================================

  const updateForm = useCallback((field, value) => {
    dispatch({
      type: "UPDATE_FORM",
      field,
      value,
    });
  }, []);

  // ====================================================
  // FETCH PROVIDERS
  // ====================================================

  const fetchProviders = useCallback(
    async (area, serviceType, forceRefresh = false) => {
      if (!area || !serviceType) {
        dispatch({
          type: "SET_PROVIDERS",
          payload: [],
        });
        return;
      }

      const cacheKey = `${area}_${serviceType}`;

      if (!forceRefresh && providersCache.current.has(cacheKey)) {
        const cached = providersCache.current.get(cacheKey);

        dispatch({
          type: "SET_PROVIDERS",
          payload: cached,
        });

        return;
      }

      if (abortController.current) {
        abortController.current.abort();
      }

      const controller = new AbortController();
      abortController.current = controller;

      setLoadingProviders(true);

      dispatch({
        type: "SET_PROVIDERS_LOADING",
        payload: true,
      });

      try {
        const response = await api.get(
          `/api/v1/providers/area/${encodeURIComponent(area)}`,
          {
            params: {
              serviceType,
            },
            signal: controller.signal,
            timeout: REQUEST_TIMEOUT,
          }
        );

        if (!mounted.current || controller.signal.aborted) {
          return;
        }

        const providers = normalizeProviders(response).filter(
          (provider) =>
            provider.available &&
            provider.approved !== false &&
            provider.isApproved !== false
        );

        providersCache.current.set(cacheKey, providers);

        dispatch({
          type: "SET_PROVIDERS",
          payload: providers,
        });
      } catch (error) {
        if (
          error.code === "ERR_CANCELED" ||
          error.name === "AbortError" ||
          controller.signal.aborted
        ) {
          return;
        }

        console.error("Provider fetch error:", error);

        dispatch({
          type: "SET_PROVIDERS",
          payload: [],
        });

        dispatch({
          type: "SET_ERROR",
          payload:
            error.response?.data?.message ||
            "Unable to load service providers. Please try again.",
        });
      } finally {
        if (mounted.current && !controller.signal.aborted) {
          setLoadingProviders(false);

          dispatch({
            type: "SET_PROVIDERS_LOADING",
            payload: false,
          });
        }
      }
    },
    []
  );

  // ====================================================
  // AREA / SERVICE CHANGE DEBOUNCE
  // ====================================================

  useEffect(() => {
    const { area, serviceType } = state.form;

    if (!area || !serviceType) {
      dispatch({
        type: "SET_PROVIDERS",
        payload: [],
      });

      return;
    }

    if (areaTimeout.current) {
      clearTimeout(areaTimeout.current);
    }

    areaTimeout.current = setTimeout(() => {
      fetchProviders(area, serviceType);
    }, 400);

    return () => {
      if (areaTimeout.current) {
        clearTimeout(areaTimeout.current);
      }
    };
  }, [
    state.form.area,
    state.form.serviceType,
    fetchProviders,
  ]);

  // ====================================================
  // PROVIDER ONLINE STATUS
  // ====================================================

  const pollProviderStatus = useCallback(async () => {
    const area = state.form.area;

    if (!area) return;

    try {
      const response = await api.get(
        "/api/v1/providers/status",
        {
          params: { area },
          timeout: REQUEST_TIMEOUT,
        }
      );

      const body =
        response?.data?.data ??
        response?.data ??
        {};

      const onlineList = Array.isArray(body)
        ? body
        : body.onlineProviders ??
          body.providers ??
          [];

      const onlineIds = onlineList.map((item) =>
        String(
          typeof item === "object"
            ? item.id ?? item.providerId
            : item
        )
      );

      if (mounted.current) {
        dispatch({
          type: "SET_ONLINE_PROVIDERS",
          payload: onlineIds,
        });
      }
    } catch (error) {
      console.error("Provider status polling error:", error);
    }
  }, [state.form.area]);

  useEffect(() => {
    if (!state.form.area) return;

    pollProviderStatus();

    pollingInterval.current = setInterval(
      pollProviderStatus,
      PROVIDER_POLL_INTERVAL
    );

    return () => {
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
        pollingInterval.current = null;
      }
    };
  }, [state.form.area, pollProviderStatus]);

  // ====================================================
  // SEARCH / SORT PROVIDERS
  // ====================================================

  const visibleProviders = useMemo(() => {
    let result = [...state.providers];

    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();

      result = result.filter((provider) =>
        provider.name.toLowerCase().includes(search)
      );
    }

    if (sortBy === "rating") {
      result.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === "price-low") {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price-high") {
      result.sort((a, b) => b.price - a.price);
    }

    return result;
  }, [state.providers, searchTerm, sortBy]);

  useEffect(() => {
    dispatch({
      type: "SET_FILTERED_PROVIDERS",
      payload: visibleProviders,
    });
  }, [visibleProviders]);

  // ====================================================
  // PROVIDER SELECTION
  // ====================================================

  const handleProviderSelect = useCallback(
    (providerId) => {
      updateForm("providerId", String(providerId));
    },
    [updateForm]
  );

  // ====================================================
  // LOCATION UPDATE
  // ====================================================

  const handleLocationUpdate = useCallback(
    (latitude, longitude) => {
      const lat = Number(latitude);
      const lng = Number(longitude);

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        toast.error("Invalid map location.");
        return;
      }

      updateForm("latitude", lat);
      updateForm("longitude", lng);

      setMapCenter([lat, lng]);
    },
    [updateForm]
  );

  // ====================================================
  // MAP CLICK
  // ====================================================

  const handleMapLocationSelect = useCallback(
    (latitude, longitude) => {
      handleLocationUpdate(latitude, longitude);
      toast.success("Location selected on map.");
    },
    [handleLocationUpdate]
  );

  // ====================================================
  // CURRENT LOCATION
  // ====================================================

  const handleGetCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        handleLocationUpdate(
          position.coords.latitude,
          position.coords.longitude
        );

        toast.success("Current location detected.");
      },
      (error) => {
        console.error("Geolocation error:", error);

        toast.error(
          "Unable to get your location. Please select it on the map."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }, [handleLocationUpdate]);

  // ====================================================
  // AREA CHANGE
  // ====================================================

  const handleAreaChange = (event) => {
    const area = event.target.value;

    dispatch({
      type: "SET_FORM",
      payload: {
        area,
        providerId: "",
      },
    });

    setMapCenter(AREA_COORDS[area] || DEFAULT_CENTER);
    providersCache.current.clear();
  };

  // ====================================================
  // SERVICE CHANGE
  // ====================================================

  const handleServiceChange = (event) => {
    dispatch({
      type: "SET_FORM",
      payload: {
        serviceType: event.target.value,
        providerId: "",
      },
    });
  };

  // ====================================================
  // REFRESH PROVIDERS
  // ====================================================

  const handleRefreshProviders = useCallback(() => {
    if (!state.form.area || !state.form.serviceType) {
      toast.error("Please select area and service first.");
      return;
    }

    fetchProviders(
      state.form.area,
      state.form.serviceType,
      true
    );

    pollProviderStatus();

    toast.success("Refreshing service providers...");
  }, [
    state.form.area,
    state.form.serviceType,
    fetchProviders,
    pollProviderStatus,
  ]);

  // ====================================================
  // FORM VALIDITY
  // ====================================================

  const selectedProvider = useMemo(
    () =>
      state.providers.find(
        (provider) =>
          String(provider.id) === String(state.form.providerId)
      ) || null,
    [state.providers, state.form.providerId]
  );

  const isFormValid = useMemo(() => {
    return Boolean(
      state.form.area &&
      state.form.serviceType &&
      state.form.address.trim() &&
      state.form.scheduledAt &&
      state.form.providerId &&
      selectedProvider
    );
  }, [state.form, selectedProvider]);

  // ====================================================
  // BOOKING PAYLOAD
  // ====================================================

  const createBookingPayload = useCallback(() => {
    if (!selectedProvider) {
      throw new Error(
        "Selected provider not available. Please select again."
      );
    }

    return {
      area: state.form.area,
      serviceType: state.form.serviceType,
      providerId: selectedProvider.id,
      address: state.form.address.trim(),
      scheduledAt: state.form.scheduledAt,
      latitude: state.form.latitude,
      longitude: state.form.longitude,
      bookingFee: BOOKING_FEE,
    };
  }, [state.form, selectedProvider]);

  // ====================================================
  // CREATE BOOKING
  // ====================================================

  const createBooking = useCallback(
    async (payload) => {
      const response = await api.post(
        "/api/v1/bookings",
        payload,
        {
          timeout: REQUEST_TIMEOUT,
        }
      );

      const body =
        response?.data?.data ??
        response?.data ??
        {};

      const bookingId =
        body.bookingId ??
        body.id ??
        body.booking?.id;

      if (!bookingId) {
        throw new Error(
          "Booking was created but booking ID was not returned by server."
        );
      }

      return {
        ...body,
        bookingId,
      };
    },
    []
  );

  // ====================================================
  // HANDLE BOOKING SUBMIT
  // ====================================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    dispatch({ type: "CLEAR_ERROR" });

    const validationError = validateBookingForm(state.form);

    if (validationError) {
      toast.error(validationError);
      dispatch({
        type: "SET_ERROR",
        payload: validationError,
      });
      return;
    }

    if (!user) {
      toast.error("Please login before booking.");
      navigate("/login");
      return;
    }

    if (!selectedProvider) {
      toast.error("Please select an available provider.");
      return;
    }

    if (isOffline) {
      toast.error("Internet connection required.");
      return;
    }

    dispatch({
      type: "SET_BOOKING_LOADING",
      payload: true,
    });

    try {
      const payload = createBookingPayload();

      const booking = await createBooking(payload);

      if (!mounted.current) return;

      setPendingBookingId(booking.bookingId);
      setBookingPayload(payload);

      setShowPaymentModal(true);

      toast.success("Booking details saved. Continue to payment.");
    } catch (error) {
      console.error("Booking creation error:", error);

      const message =
        error.response?.data?.message ||
        error.message ||
        "Unable to create booking.";

      dispatch({
        type: "SET_ERROR",
        payload: message,
      });

      toast.error(message);
    } finally {
      if (mounted.current) {
        dispatch({
          type: "SET_BOOKING_LOADING",
          payload: false,
        });
      }
    }
  };

// ======================================================
// PAYMENT VERIFICATION
// ======================================================

  const verifyPayment = useCallback(
    async (paymentResponse, bookingId) => {
      if (paymentVerificationInProgress.current) {
        return false;
      }

      paymentVerificationInProgress.current = true;

      dispatch({
        type: "SET_PAYMENT_LOADING",
        payload: true,
      });

      try {
        let verificationResult = null;
        let lastError = null;

        for (
          let attempt = 1;
          attempt <= MAX_RETRY_ATTEMPTS;
          attempt++
        ) {
          try {
            const response = await api.post(
              "/api/v1/payments/verify",
              {
                bookingId,
                razorpay_order_id:
                  paymentResponse.razorpay_order_id,
                razorpay_payment_id:
                  paymentResponse.razorpay_payment_id,
                razorpay_signature:
                  paymentResponse.razorpay_signature,
              },
              {
                timeout: REQUEST_TIMEOUT,
              }
            );

            verificationResult =
              response?.data?.data ??
              response?.data ??
              {};

            if (
              verificationResult.success === false ||
              verificationResult.verified === false
            ) {
              throw new Error(
                verificationResult.message ||
                "Payment verification failed."
              );
            }

            lastError = null;
            break;
          } catch (error) {
            lastError = error;

            dispatch({
              type: "SET_RETRY_COUNT",
              payload: attempt,
            });

            if (attempt < MAX_RETRY_ATTEMPTS) {
              await new Promise((resolve) =>
                setTimeout(resolve, 1500 * attempt)
              );
            }
          }
        }

        if (lastError || !verificationResult) {
          throw lastError || new Error("Payment verification failed.");
        }

        const bookingResponse = await api.get(
          `/api/v1/bookings/${encodeURIComponent(bookingId)}`,
          {
            timeout: REQUEST_TIMEOUT,
          }
        );

        const bookingData =
          bookingResponse?.data?.data ??
          bookingResponse?.data ??
          {};

        const finalBooking = {
          ...bookingData,
          bookingId:
            bookingData.bookingId ??
            bookingData.id ??
            bookingId,
          scheduledAt:
            bookingData.scheduledAt ??
            bookingPayload?.scheduledAt,
        };

        if (!mounted.current) return false;

        dispatch({
          type: "SET_BOOKING_INFO",
          payload: finalBooking,
        });

        setShowPaymentModal(false);
        setPendingBookingId(null);
        setBookingPayload(null);

        toast.success("Payment successful! Booking confirmed.");

        return true;
      } catch (error) {
        console.error("Payment verification error:", error);

        const message =
          error.response?.data?.message ||
          error.message ||
          "Payment verification failed. Please contact support.";

        if (mounted.current) {
          dispatch({
            type: "SET_ERROR",
            payload: message,
          });

          dispatch({
            type: "SET_PAYMENT_STATUS",
            payload: "failed",
          });
        }

        toast.error(message);

        return false;
      } finally {
        paymentVerificationInProgress.current = false;

        if (mounted.current) {
          dispatch({
            type: "SET_PAYMENT_LOADING",
            payload: false,
          });
        }
      }
    },
    [bookingPayload]
  );

// ======================================================
// INITIATE RAZORPAY PAYMENT
// ======================================================

  const initiatePayment = useCallback(
    async (bookingId) => {
      if (!bookingId) {
        toast.error("Booking ID is missing.");
        return;
      }

      if (!window.Razorpay) {
        toast.error("Payment service is not available. Please retry.");
        return;
      }

      try {
        dispatch({
          type: "SET_PAYMENT_LOADING",
          payload: true,
        });

        const response = await api.post(
          "/api/v1/payments/initiate",
          {
            bookingId,
          },
          {
            timeout: REQUEST_TIMEOUT,
          }
        );

        const order =
          response?.data?.data ??
          response?.data ??
          {};

        const orderId =
          order.orderId ??
          order.id;

        const amount = Number(order.amount);

        const key =
          order.key ??
          order.razorpayKeyId ??
          import.meta.env.VITE_RAZORPAY_KEY_ID;

        if (!orderId || !Number.isFinite(amount) || amount <= 0) {
          throw new Error(
            "Invalid payment order received from server."
          );
        }

        if (!key) {
          throw new Error(
            "Razorpay key is missing. Configure VITE_RAZORPAY_KEY_ID."
          );
        }

        // Razorpay amount must be in paise.
        // Example: ₹50 = 5000 paise.

        const options = {
          key,
          amount,
          currency: order.currency || "INR",
          name: "Quickks",
          description: "Quickks Service Booking",
          order_id: orderId,

          prefill: {
            name:
              user?.name ??
              user?.fullName ??
              "",
            email: user?.email ?? "",
            contact:
              user?.phone ??
              user?.mobile ??
              "",
          },

          notes: {
            bookingId: String(bookingId),
          },

          theme: {
            color: "#14283F",
          },

          handler: async (paymentResponse) => {
            await verifyPayment(
              paymentResponse,
              bookingId
            );
          },

          modal: {
            ondismiss: () => {
              if (mounted.current) {
                dispatch({
                  type: "SET_PAYMENT_LOADING",
                  payload: false,
                });

                toast("Payment window closed.");
              }
            },
          },
        };

        razorpay.current = new window.Razorpay(options);

        razorpay.current.on(
          "payment.failed",
          (failureResponse) => {
            console.error(
              "Razorpay payment failed:",
              failureResponse
            );

            if (mounted.current) {
              dispatch({
                type: "SET_PAYMENT_LOADING",
                payload: false,
              });

              dispatch({
                type: "SET_PAYMENT_STATUS",
                payload: "failed",
              });

              toast.error(
                failureResponse?.error?.description ||
                "Payment failed. Please try again."
              );
            }
          }
        );

        razorpay.current.open();
      } catch (error) {
        console.error("Payment initiation error:", error);

        dispatch({
          type: "SET_PAYMENT_LOADING",
          payload: false,
        });

        dispatch({
          type: "SET_ERROR",
          payload:
            error.response?.data?.message ||
            error.message ||
            "Unable to initiate payment.",
        });

        toast.error(
          error.response?.data?.message ||
          error.message ||
          "Unable to initiate payment."
        );
      }
    },
    [user, verifyPayment]
  );

// ======================================================
// PAYMENT MODAL CONFIRMATION
// ======================================================

  const handlePaymentConfirm = useCallback(() => {
    if (!pendingBookingId) {
      toast.error("Booking information is missing.");
      return;
    }

    if (!razorpayReady || !window.Razorpay) {
      toast.error("Payment service is loading. Please wait.");
      return;
    }

    setShowPaymentModal(false);

    initiatePayment(pendingBookingId);
  }, [
    pendingBookingId,
    razorpayReady,
    initiatePayment,
  ]);

// ======================================================
// CLOSE PAYMENT MODAL
// ======================================================

  const handlePaymentModalClose = useCallback(() => {
    setShowPaymentModal(false);
  }, []);

// ======================================================
// SUCCESS MODAL ACTIONS
// ======================================================

  const handleNewBooking = useCallback(() => {
    dispatch({ type: "RESET" });

    setSearchTerm("");
    setSortBy("rating");

    setPendingBookingId(null);
    setBookingPayload(null);

    setShowPaymentModal(false);
    setMapCenter(DEFAULT_CENTER);
  }, []);

  const handleTrackBooking = useCallback(() => {
    const bookingId =
      state.bookingInfo?.bookingId ??
      state.bookingInfo?.id;

    if (bookingId) {
      navigate("/bookings");
    } else {
      navigate("/bookings");
    }
  }, [navigate, state.bookingInfo]);

// ======================================================
// WHATSAPP SUPPORT
// ======================================================

  const handleWhatsAppSupport = useCallback(() => {
    const message = encodeURIComponent(
      "Hello Quickks Support, I need help with my service booking."
    );

    window.open(
      `https://wa.me/919371365677?text=${message}`,
      "_blank",
      "noopener,noreferrer"
    );
  }, []);

// ======================================================
// MAIN JSX
// ======================================================

  return (
    <div className="booking-page">

      <div className="booking-container">

        <div className="booking-heading">
          <h1>Book Your Service</h1>

          <p>
            Choose your service, select a verified professional
            and schedule your booking.
          </p>
        </div>

        <ConnectionStatus isOffline={isOffline} />

        {state.error && (
          <div className="booking-error">
            <FaExclamationCircle />
            <span>{state.error}</span>

            <button
              type="button"
              onClick={() =>
                dispatch({ type: "CLEAR_ERROR" })
              }
            >
              <FaTimes />
            </button>
          </div>
        )}

        <form
          className="booking-form"
          onSubmit={handleSubmit}
        >

          {/* AREA */}

          <div className="booking-section">
            <h3>
              <FaMapMarkerAlt />
              Select Your Area
            </h3>

            <select
              name="area"
              value={state.form.area}
              onChange={handleAreaChange}
              required
            >
              <option value="">Choose your area</option>

              {Object.keys(AREA_COORDS).map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          {/* SERVICE */}

          <div className="booking-section">
            <h3>
              <FaCheckCircle />
              Select Service
            </h3>

            <select
              name="serviceType"
              value={state.form.serviceType}
              onChange={handleServiceChange}
              required
            >
              <option value="">Choose service</option>

              <option value="Electrician">
                Electrician
              </option>

              <option value="Appliance Repair">
                Appliance Repair
              </option>

              <option value="Power Backup">
                Power Backup
              </option>

              <option value="Smart Home">
                Smart Home
              </option>
            </select>
          </div>

          {/* ADDRESS */}

          <div className="booking-section">
            <h3>
              <FaMapMarkerAlt />
              Complete Address
            </h3>

            <textarea
              name="address"
              placeholder="Enter your complete address..."
              value={state.form.address}
              onChange={(event) =>
                updateForm("address", event.target.value)
              }
              rows={3}
              required
            />
          </div>

          {/* DATE AND TIME */}

          <div className="booking-section">
            <h3>
              <FaCalendarAlt />
              Select Date and Time
            </h3>

            <input
              type="datetime-local"
              name="scheduledAt"
              value={state.form.scheduledAt}
              min={getMinimumBookingDate()}
              max={getMaximumBookingDate()}
              onChange={(event) =>
                updateForm(
                  "scheduledAt",
                  event.target.value
                )
              }
              required
            />
          </div>

          {/* MAP */}

          <div className="booking-section">
            <div className="section-heading-row">
              <h3>
                <FaMapMarkerAlt />
                Select Location on Map
              </h3>

              <button
                type="button"
                className="location-button"
                onClick={handleGetCurrentLocation}
              >
                <FaLocationArrow />
                Use My Location
              </button>
            </div>

            <MapContainer
              center={mapCenter}
              zoom={13}
              scrollWheelZoom={true}
              className="booking-map"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <RecenterMap center={mapCenter} />

              <MapEvents
                onLocationSelect={handleMapLocationSelect}
              />

              {state.form.latitude != null &&
                state.form.longitude != null && (
                  <Marker
                    position={[
                      state.form.latitude,
                      state.form.longitude,
                    ]}
                  />
                )}
            </MapContainer>

            {state.form.latitude != null &&
              state.form.longitude != null && (
                <p className="location-coordinates">
                  Selected coordinates:
                  {" "}
                  {state.form.latitude.toFixed(5)},
                  {" "}
                  {state.form.longitude.toFixed(5)}
                </p>
              )}

            <small>
              Click on the map to select your service location.
            </small>
          </div>

          {/* PROVIDERS */}

          <div className="booking-section">
            <div className="section-heading-row">
              <h3>
                <FaUser />
                Available Service Providers
              </h3>

              <button
                type="button"
                className="refresh-button"
                onClick={handleRefreshProviders}
                disabled={loadingProviders}
              >
                <FaSyncAlt
                  className={
                    loadingProviders ? "spin" : ""
                  }
                />
                Refresh
              </button>
            </div>

            {state.form.area && state.form.serviceType && (
              <>
                <div className="provider-toolbar">

                  <div className="provider-search">
                    <FaSearch />

                    <input
                      type="search"
                      placeholder="Search provider..."
                      value={searchTerm}
                      onChange={(event) =>
                        setSearchTerm(event.target.value)
                      }
                    />
                  </div>

                  <select
                    aria-label="Sort providers"
                    value={sortBy}
                    onChange={(event) =>
                      setSortBy(event.target.value)
                    }
                  >
                    <option value="rating">
                      Highest Rating
                    </option>

                    <option value="price-low">
                      Lowest Price
                    </option>

                    <option value="price-high">
                      Highest Price
                    </option>
                  </select>

                </div>

                {loadingProviders ? (
                  <div className="booking-loading">
                    <div className="booking-spinner" />
                    <p>Loading available providers...</p>
                  </div>
                ) : visibleProviders.length > 0 ? (
                  <div className="provider-grid">

                    {visibleProviders.map((provider) => (
                      <ProviderCard
                        key={provider.id}
                        provider={provider}
                        selected={
                          String(state.form.providerId) ===
                          String(provider.id)
                        }
                        isOnline={state.onlineProviders.has(
                          String(provider.id)
                        )}
                        onSelect={handleProviderSelect}
                      />
                    ))}

                  </div>
                ) : (
                  <div className="no-providers">
                    <FaInfoCircle />

                    <h4>No Providers Found</h4>

                    <p>
                      No available providers found for this
                      area and service. Please try again later.
                    </p>
                  </div>
                )}
              </>
            )}

            {!state.form.area || !state.form.serviceType ? (
              <p className="booking-hint">
                Select an area and service to view available providers.
              </p>
            ) : null}
          </div>

          {/* PRICE */}

          <PriceEstimator providers={state.providers} />

          {/* BOOKING FEE */}

          <FeeInfoBanner />

          <button
            type="button"
            className="refund-policy-link"
            onClick={() => setRefundPolicyOpen(true)}
          >
            <FaInfoCircle />
            View Refund Policy
          </button>

          {/* SUBMIT */}

          <button
            type="submit"
            className="booking-submit-button"
            disabled={
              !isFormValid ||
              state.status.bookingLoading ||
              state.paymentLoading ||
              isOffline
            }
          >
            {state.status.bookingLoading ? (
              <>
                <span className="button-spinner" />
                Creating Booking...
              </>
            ) : (
              <>
                Continue to Payment
                <FaArrowRight />
              </>
            )}
          </button>

        </form>

        {/* SUPPORT */}

        <button
          type="button"
          className="whatsapp-support"
          onClick={handleWhatsAppSupport}
        >
          <FaWhatsapp />
          Need Help? Contact Support
        </button>

      </div>

      {/* REFUND POLICY */}

      <RefundPolicyModal
        open={refundPolicyOpen}
        onClose={() => setRefundPolicyOpen(false)}
      />

      {/* PAYMENT MODAL */}

      {showPaymentModal && (
        <Suspense
          fallback={
            <div className="booking-loading">
              Loading payment...
            </div>
          }
        >
          <PaymentModal
            open={showPaymentModal}
            bookingId={pendingBookingId}
            booking={bookingPayload}
            amount={BOOKING_FEE}
            loading={state.paymentLoading}
            onConfirm={handlePaymentConfirm}
            onClose={handlePaymentModalClose}
          />
        </Suspense>
      )}

      {/* SUCCESS MODAL */}

      {state.success && state.bookingInfo && (
        <SuccessModal
          booking={state.bookingInfo}
          onClose={handleNewBooking}
          onTrack={handleTrackBooking}
        />
      )}

    </div>
  );
};

// ======================================================
// PROP TYPES
// ======================================================

BookingForm.propTypes = {};

// ======================================================
// STYLES
// ======================================================

const bookingStyles = `
.booking-page {
  min-height: 100vh;
  background: #f6f8fb;
  padding: 40px 16px;
  color: #14283f;
  font-family: Inter, Arial, sans-serif;
}

.booking-container {
  max-width: 900px;
  margin: 0 auto;
  background: #ffffff;
  padding: 32px;
  border-radius: 18px;
  box-shadow: 0 8px 35px rgba(20,40,63,0.07);
}

.booking-heading {
  text-align: center;
  margin-bottom: 30px;
}

.booking-heading h1 {
  font-size: 32px;
  font-weight: 800;
  margin-bottom: 10px;
  color: #14283f;
}

.booking-heading p {
  color: #64748b;
  line-height: 1.6;
}

.booking-form {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.booking-section {
  padding: 20px;
  border: 1px solid #e5eaf0;
  border-radius: 13px;
  background: #fff;
}

.booking-section h3 {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 17px;
  margin: 0 0 16px;
  font-weight: 700;
}

.booking-section h3 svg {
  color: #19a994;
}

.booking-section input,
.booking-section select,
.booking-section textarea,
.provider-toolbar select {
  width: 100%;
  padding: 13px 14px;
  border: 1px solid #dbe3eb;
  border-radius: 9px;
  background: #fff;
  color: #14283f;
  font-size: 14px;
  outline: none;
}

.booking-section input:focus,
.booking-section select:focus,
.booking-section textarea:focus,
.provider-toolbar select:focus {
  border-color: #19a994;
  box-shadow: 0 0 0 3px rgba(25,169,148,.1);
}

.booking-section textarea {
  resize: vertical;
}

.booking-map {
  width: 100%;
  height: 300px;
  border-radius: 12px;
  z-index: 1;
}

.booking-section small {
  display: block;
  margin-top: 10px;
  color: #64748b;
}

.section-heading-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.location-button,
.refresh-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
  padding: 10px 14px;
  border-radius: 8px;
  background: #e7f7f4;
  color: #128575;
  font-weight: 600;
  cursor: pointer;
}

.location-coordinates {
  font-size: 12px;
  color: #64748b;
}

.provider-toolbar {
  display: flex;
  gap: 12px;
  margin-bottom: 18px;
}

.provider-search {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid #dbe3eb;
  border-radius: 9px;
  padding: 0 12px;
}

.provider-search svg {
  color: #64748b;
}

.provider-search input {
  border: none;
  outline: none;
  width: 100%;
  padding: 12px 0;
}

.provider-search input:focus {
  box-shadow: none;
}

.provider-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.provider-card {
  border: 1px solid #e1e8ef;
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition: .2s ease;
  background: #fff;
}

.provider-card:hover {
  border-color: #19a994;
  transform: translateY(-2px);
}

.provider-card.selected {
  border: 2px solid #19a994;
  background: #f0fbf9;
}

.provider-card-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.provider-avatar {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  background: #e7f7f4;
  border-radius: 50%;
  color: #128575;
}

.provider-details {
  flex: 1;
  min-width: 0;
}

.provider-details h4 {
  margin: 0 0 5px;
  font-size: 15px;
}

.provider-rating {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #f59e0b;
  font-size: 13px;
}

.provider-selected-icon {
  color: #19a994;
  font-size: 20px;
}

.provider-card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  font-size: 13px;
}

.provider-online-status {
  display: flex;
  align-items: center;
  gap: 6px;
}

.status-dot {
  width: 8px;
  height: 8px;
  background: #94a3b8;
  border-radius: 50%;
}

.provider-online-status.online .status-dot {
  background: #16a34a;
}

.provider-online-status.online {
  color: #15803d;
}

.provider-online-status.offline {
  color: #64748b;
}

.price-estimator,
.fee-info-banner {
  padding: 18px;
  background: #f0fbf9;
  border: 1px solid #d5f1eb;
  border-radius: 12px;
}

.price-estimator-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
}

.price-estimator-value {
  margin: 10px 0;
  font-size: 24px;
  font-weight: 800;
  color: #128575;
}

.price-estimator small {
  color: #64748b;
}

.fee-info-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #285b78;
  font-size: 14px;
}

.refund-policy-link {
  background: transparent;
  border: none;
  color: #128575;
  cursor: pointer;
  font-weight: 600;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 8px;
}

.booking-submit-button,
.primary-button {
  width: 100%;
  border: none;
  background: #14283f;
  color: #fff;
  padding: 15px 20px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: .2s ease;
}

.booking-submit-button:hover,
.primary-button:hover {
  background: #285b78;
}

.booking-submit-button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.whatsapp-support {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 20px auto 0;
  border: none;
  background: transparent;
  color: #128575;
  font-weight: 700;
  cursor: pointer;
}

.whatsapp-support svg {
  font-size: 20px;
}

.booking-loading,
.no-providers {
  padding: 30px 15px;
  text-align: center;
  color: #64748b;
}

.no-providers svg {
  font-size: 28px;
  color: #94a3b8;
}

.no-providers h4 {
  color: #14283f;
}

.booking-spinner,
.button-spinner {
  display: inline-block;
  width: 24px;
  height: 24px;
  border: 3px solid #dbe3eb;
  border-top-color: #19a994;
  border-radius: 50%;
  animation: booking-spin .8s linear infinite;
}

.button-spinner {
  width: 16px;
  height: 16px;
  border-width: 2px;
  border-color: rgba(255,255,255,.4);
  border-top-color: white;
}

.spin {
  animation: booking-spin .8s linear infinite;
}

@keyframes booking-spin {
  to {
    transform: rotate(360deg);
  }
}

.connection-status,
.booking-error {
  padding: 13px 16px;
  margin-bottom: 16px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.connection-status.offline {
  background: #fff7ed;
  color: #c2410c;
}

.booking-error {
  background: #fef2f2;
  color: #b91c1c;
}

.booking-error span {
  flex: 1;
}

.booking-error button {
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.booking-hint {
  color: #64748b;
  font-size: 13px;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(15,23,42,.65);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.booking-modal {
  width: 100%;
  max-width: 460px;
  background: #fff;
  padding: 30px;
  border-radius: 16px;
  position: relative;
  box-shadow: 0 20px 60px rgba(0,0,0,.2);
}

.booking-modal h3 {
  margin-top: 0;
}

.modal-close {
  position: absolute;
  right: 16px;
  top: 16px;
  border: none;
  background: transparent;
  font-size: 18px;
  cursor: pointer;
}

.refund-modal ul {
  padding-left: 20px;
  line-height: 1.8;
  color: #475569;
}

.success-modal {
  text-align: center;
}

.success-icon {
  font-size: 55px;
  color: #19a994;
  margin-bottom: 12px;
}

.success-modal h2 {
  color: #14283f;
}

.success-modal p {
  color: #64748b;
}

.booking-reference {
  background: #f6f8fb;
  padding: 13px;
  border-radius: 9px;
  margin: 12px 0;
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.booking-reference span {
  color: #64748b;
}

.success-modal-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 22px;
}

.secondary-button {
  width: 100%;
  padding: 13px;
  border: 1px solid #dbe3eb;
  border-radius: 9px;
  background: white;
  color: #14283f;
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 650px) {
  .booking-page {
    padding: 15px 10px;
  }

  .booking-container {
    padding: 18px 14px;
  }

  .booking-heading h1 {
    font-size: 25px;
  }

  .booking-section {
    padding: 15px;
  }

  .provider-grid {
    grid-template-columns: 1fr;
  }

  .provider-toolbar {
    flex-direction: column;
  }

  .booking-map {
    height: 250px;
  }

  .booking-reference {
    flex-direction: column;
    text-align: left;
  }
}
`;

// ======================================================
// INJECT STYLES
// ======================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById("quickks-booking-styles")
) {
  const styleElement = document.createElement("style");

  styleElement.id = "quickks-booking-styles";
  styleElement.textContent = bookingStyles;

  document.head.appendChild(styleElement);
}

// ======================================================
// EXPORT
// ======================================================

export default BookingForm;
