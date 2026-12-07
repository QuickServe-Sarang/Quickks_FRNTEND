// src/pages/Provider/ProviderForm.jsx
// QUICKKS - Provider onboarding form (fixed + styled via ProviderForm.css)

import React, { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";

// --- OPENSTREET MAP IMPORTS ---
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import api from "../../api/api";
import "./ProviderForm.css";

// --- MUI COMPONENTS ---
import {
  Box,
  Typography,
  Paper,
  Grid,
  Stepper,
  Step,
  StepLabel,
  Button,
  TextField,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Alert,
  AlertTitle,
  CircularProgress,
  Chip,
  Stack,
  Divider,
  Avatar,
  LinearProgress,
  Snackbar,
  useMediaQuery,
  useTheme as useMuiTheme,
  Container,
  InputAdornment,
  FormHelperText,
  Fade,
} from "@mui/material";

import {
  FaArrowLeft,
  FaArrowRight,
  FaCheckCircle,
  FaMapMarkerAlt,
  FaUser,
  FaPhone,
  FaIdCard,
  FaAddressCard,
  FaTools,
  FaRupeeSign,
  FaInfoCircle,
  FaMapPin,
  FaGlobe,
  FaHome,
  FaBuilding,
  FaBriefcase,
  FaCity,
  FaSave,
  FaUserCheck,
  FaShieldAlt,
  FaCertificate,
  FaExclamationTriangle,
  FaSpinner,
  FaPlus,
  FaClock,
  FaSync,
} from "react-icons/fa";

// Fix for Leaflet default marker icons
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

// ==========================================================
// CONSTANTS
// ==========================================================
const DEFAULT_CENTER = [18.5204, 73.8567];
const TOTAL_STEPS = 5;
const MAX_SKILLS = 20;
const MAX_CERTIFICATES = 10;
const API_TIMEOUT = 60000;

const SERVICE_TYPES = [
  "PLUMBER", "ELECTRICIAN", "AC_TECHNICIAN", "CARPENTER",
  "APPLIANCE_REPAIR", "PAINTER", "MECHANIC", "CLEANER",
  "GARDENER", "PEST_CONTROL", "TUTOR", "EVENT_PLANNER",
  "PHOTOGRAPHER", "VIDEOGRAPHER", "INTERIOR_DESIGNER",
  "YOGA_INSTRUCTOR", "PERSONAL_TRAINER", "CATERER", "DJ", "MAKEUP_ARTIST",
];

const SERVICE_TYPE_DISPLAY = {
  PLUMBER: "Plumber", ELECTRICIAN: "Electrician",
  AC_TECHNICIAN: "AC Technician", CARPENTER: "Carpenter",
  APPLIANCE_REPAIR: "Appliance Repair", PAINTER: "Painter",
  MECHANIC: "Mechanic", CLEANER: "Cleaner",
  GARDENER: "Gardener", PEST_CONTROL: "Pest Control",
  TUTOR: "Tutor", EVENT_PLANNER: "Event Planner",
  PHOTOGRAPHER: "Photographer", VIDEOGRAPHER: "Videographer",
  INTERIOR_DESIGNER: "Interior Designer", YOGA_INSTRUCTOR: "Yoga Instructor",
  PERSONAL_TRAINER: "Personal Trainer", CATERER: "Caterer",
  DJ: "DJ", MAKEUP_ARTIST: "Makeup Artist",
};

const PRICE_UNITS = ["PER_HOUR", "PER_JOB", "PER_DAY", "PER_SQUARE_FOOT"];
const PRICE_UNIT_DISPLAY = {
  PER_HOUR: "Per Hour",
  PER_JOB: "Per Job",
  PER_DAY: "Per Day",
  PER_SQUARE_FOOT: "Per Square Foot",
};

const EXPERIENCE_OPTIONS = [
  { value: 0, label: "Less than 1 year" },
  { value: 1, label: "1 year" },
  { value: 2, label: "2 years" },
  { value: 3, label: "3 years" },
  { value: 4, label: "4 years" },
  { value: 5, label: "5 years" },
  { value: 6, label: "6 years" },
  { value: 7, label: "7 years" },
  { value: 8, label: "8 years" },
  { value: 9, label: "9 years" },
  { value: 10, label: "10+ years" },
];

const AVAILABILITY_OPTIONS = [
  { value: "MONDAY", label: "Monday" },
  { value: "TUESDAY", label: "Tuesday" },
  { value: "WEDNESDAY", label: "Wednesday" },
  { value: "THURSDAY", label: "Thursday" },
  { value: "FRIDAY", label: "Friday" },
  { value: "SATURDAY", label: "Saturday" },
  { value: "SUNDAY", label: "Sunday" },
];

const STEP_LABELS = ["Basic Info", "Professional", "Location", "Address", "Review"];

// ==========================================================
// PURE VALIDATION HELPERS (no hooks needed)
// ==========================================================
// Accepts +91XXXXXXXXXX / 0XXXXXXXXXX / XXXXXXXXXX and returns 10 digits
const normalizePhone = (value) => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
};

const validateAadhaar = (v) => /^\d{12}$/.test(String(v || "").replace(/\s/g, ""));
const validatePAN = (v) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(v || "").toUpperCase());
const validatePhone = (v) => /^[6-9]\d{9}$/.test(normalizePhone(v));
const validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ""));
const validatePincode = (v) => /^\d{6}$/.test(String(v || ""));
const validateGST = (v) => {
  if (!v) return true;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(String(v).toUpperCase());
};
// Unicode letters, so Marathi/Hindi names are accepted too
const validateFullName = (v) => /^[\p{L}\p{M}\s.\-']+$/u.test(String(v || ""));

// ==========================================================
// INITIAL FORM STATE
// ==========================================================
const getInitialFormState = (user) => {
  let phone = user?.phone || user?.mobile || user?.phoneNumber || "";

  if (!phone) {
    try {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        phone = parsed.phone || parsed.mobile || parsed.phoneNumber || "";
      }
    } catch (e) {
      console.warn("Could not parse stored user:", e);
    }
  }

  return {
    fullName: user?.fullName || user?.name || "",
    phone,
    email: user?.email || "",
    aadhaar: "",
    pan: "",
    businessName: "",
    serviceType: "",
    experienceYears: 0,
    basePrice: "",
    priceUnit: "PER_HOUR",
    skills: [],
    description: "",
    latitude: null,
    longitude: null,
    area: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    pincode: "",
    availableDays: [],
    availableFrom: "09:00",
    availableTo: "18:00",
    socialMedia: {
      whatsapp: "",
      instagram: "",
      facebook: "",
      twitter: "",
      linkedin: "",
    },
    certificates: [],
    documents: [],
    gst: "",
  };
};

// ==========================================================
// MAP HELPER COMPONENTS
// ==========================================================
// Moves the map only when the pin is outside the visible area
// (e.g. after "Use Current Location"), so clicks never reset zoom.
function RecenterMap({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat == null || lng == null) return;
    if (!map.getBounds().contains([lat, lng])) {
      map.setView([lat, lng], 15);
    }
  }, [lat, lng, map]);
  return null;
}

// Gives the parent a handle to the Leaflet map (works on any react-leaflet version)
function MapBridge({ mapRef }) {
  const map = useMap();
  useEffect(() => {
    mapRef.current = map;
    const t = setTimeout(() => map.invalidateSize(), 250);
    return () => {
      clearTimeout(t);
      mapRef.current = null;
    };
  }, [map, mapRef]);
  return null;
}

function MapEvents({ onClick }) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

const onEnter = (fn) => (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    fn();
  }
};

// ==========================================================
// MAIN COMPONENT
// ==========================================================
export default function ProviderForm() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useMuiTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const mountedRef = useRef(true);
  const mapRef = useRef(null);
  const abortControllerRef = useRef(null);
  const redirectTimerRef = useRef(null);
  const autoFetchTriedRef = useRef(false);

  // ==========================================================
  // STATE
  // ==========================================================
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [form, setForm] = useState(() => getInitialFormState(user));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const [roleCheckDone, setRoleCheckDone] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(true);
  const [profileCheckDone, setProfileCheckDone] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const [checkingProfile, setCheckingProfile] = useState(false);
  const [skillInput, setSkillInput] = useState("");
  const [certificateInput, setCertificateInput] = useState("");
  const [stepErrors, setStepErrors] = useState({});
  const [touchedFields, setTouchedFields] = useState({});
  const [fetchingUserData, setFetchingUserData] = useState(false);

  const showSnack = useCallback((message, severity = "info") => {
    setSnackbar({ open: true, message, severity });
  }, []);

  const redirectLater = useCallback(
    (path, delay = 2000) => {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = setTimeout(() => {
        if (mountedRef.current) navigate(path);
      }, delay);
    },
    [navigate]
  );

  // ==========================================================
  // MOUNT / UNMOUNT
  // ==========================================================
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(redirectTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  // ==========================================================
  // USER DATA (auto-fill, protected fields)
  // ==========================================================
  const fetchUserData = useCallback(
    async ({ silent = false } = {}) => {
      if (!isAuthenticated) return;

      setFetchingUserData(true);
      try {
        const response = await api.get("/api/v1/users/me");
        const userData = response.data?.data || response.data;
        if (!mountedRef.current || !userData) return;

        setForm((prev) => ({
          ...prev,
          fullName: userData.fullName || userData.name || prev.fullName,
          phone: userData.phone || userData.mobile || userData.phoneNumber || prev.phone,
          email: userData.email || prev.email,
        }));

        try {
          const stored = localStorage.getItem("user");
          if (stored) {
            localStorage.setItem("user", JSON.stringify({ ...JSON.parse(stored), ...userData }));
          }
        } catch (e) {
          console.warn("Could not update stored user:", e);
        }

        if (!silent) showSnack("User data refreshed successfully!", "success");
      } catch (err) {
        console.error("Error fetching user data:", err);
        if (!silent) showSnack("Could not fetch user data. Please try again.", "error");
      } finally {
        if (mountedRef.current) setFetchingUserData(false);
      }
    },
    [isAuthenticated, showSnack]
  );

  // Fill empty protected fields when `user` arrives after first render
  useEffect(() => {
    if (!user) return;
    setForm((prev) => {
      const fullName = prev.fullName || user.fullName || user.name || "";
      const phone = prev.phone || user.phone || user.mobile || user.phoneNumber || "";
      const email = prev.email || user.email || "";
      if (fullName === prev.fullName && phone === prev.phone && email === prev.email) return prev;
      return { ...prev, fullName, phone, email };
    });
  }, [user]);

  // If something is still missing, silently ask the API ONCE
  useEffect(() => {
    if (!isAuthenticated || autoFetchTriedRef.current) return;
    if (form.fullName && form.phone && form.email) return;
    autoFetchTriedRef.current = true;
    fetchUserData({ silent: true });
  }, [isAuthenticated, form.fullName, form.phone, form.email, fetchUserData]);

  // ==========================================================
  // STEP VALIDATION (pure - no side effects)
  // ==========================================================
  const validateStep = useCallback(
    (stepNum) => {
      if (stepNum === 0) {
        if (!form.fullName?.trim()) {
          return "Full name not found. Click 'Refresh User Data' or logout and login again.";
        }
        if (!validateFullName(form.fullName)) {
          return "Full name can only contain letters, spaces, dots (.), hyphens (-), and apostrophes (').";
        }
        if (!form.phone?.trim()) {
          return "Phone number not found. Click 'Refresh User Data' or logout and login again.";
        }
        if (!validatePhone(form.phone)) {
          return "Valid 10-digit phone number required (starting with 6-9).";
        }
        if (!form.email?.trim()) {
          return "Email not found. Click 'Refresh User Data' or logout and login again.";
        }
        if (!validateEmail(form.email)) return "Valid email address is required.";
        if (!validateAadhaar(form.aadhaar)) return "Valid 12-digit Aadhaar number required.";
        if (!validatePAN(form.pan)) return "Valid PAN card number required (e.g., ABCDE1234F).";
        if (form.gst && !validateGST(form.gst)) return "Invalid GST number format.";
      } else if (stepNum === 1) {
        if (!form.serviceType) return "Please select a service type.";
        if (!form.experienceYears && form.experienceYears !== 0) return "Please select your experience.";
        if (!form.basePrice || parseFloat(form.basePrice) <= 0) {
          return "Please enter a valid base price greater than 0.";
        }
        if (!form.priceUnit) return "Please select a price unit.";
        if (form.skills.length === 0) return "Please add at least one skill.";
      } else if (stepNum === 2) {
        if (!form.area?.trim()) return "Please enter your service area.";
        if (form.latitude == null || form.longitude == null) {
          return "Please pin your location on the map.";
        }
      } else if (stepNum === 3) {
        if (!form.addressLine1?.trim()) return "Please enter your address line 1.";
        if (!form.city?.trim()) return "Please enter your city.";
        if (!form.state?.trim()) return "Please enter your state.";
        if (!validatePincode(form.pincode)) return "Valid 6-digit pincode required.";
      }
      return null;
    },
    [form]
  );

  // ==========================================================
  // PROGRESS (derived value, no setState during render)
  // ==========================================================
  const formProgress = useMemo(() => {
    const done = [
      form.fullName && validatePhone(form.phone) && form.email && validateAadhaar(form.aadhaar) && validatePAN(form.pan),
      form.serviceType && form.basePrice && form.priceUnit && form.skills.length > 0,
      form.area && form.latitude != null && form.longitude != null,
      form.addressLine1 && form.city && form.state && validatePincode(form.pincode),
    ].filter(Boolean).length;

    // Review step counts as complete once the other four are done
    return Math.round(((done + (done === 4 ? 1 : 0)) / TOTAL_STEPS) * 100);
  }, [form]);

  // ==========================================================
  // EXISTING PROFILE CHECK
  // ==========================================================
  const checkExistingProfile = useCallback(async () => {
    setCheckingProfile(true);
    setProfileCheckDone(true);

    try {
      const response = await api.get("/api/v1/providers/me");

      if (response.data?.success || response.data?.data) {
        const profileData = response.data?.data || response.data;
        const hasValidData =
          profileData.fullName && profileData.phone && profileData.email && profileData.serviceType;

        if (!hasValidData) {
          // Incomplete record: let the user fill the form
          setProfileExists(false);
          showSnack("Your profile is incomplete. Please fill out the form completely.", "info");
          return false;
        }

        const status = profileData.status?.toUpperCase() || "PENDING";
        setProfileExists(true);

        if (status === "PENDING" || status === "PENDING_VERIFICATION") {
          showSnack("Your provider profile is pending admin verification. Please wait for approval.", "info");
          redirectLater("/dashboard/provider");
        } else if (status === "APPROVED" || status === "ACTIVE") {
          showSnack("Your provider profile is already verified! Redirecting to dashboard...", "success");
          redirectLater("/dashboard/provider");
        } else if (status === "REJECTED") {
          showSnack("Your profile was rejected. Please contact support.", "error");
          redirectLater("/");
        } else {
          redirectLater("/dashboard/provider");
        }
        return true;
      }

      setProfileExists(false);
      return false;
    } catch (err) {
      if (err.response?.status === 404) {
        setProfileExists(false);
        return false;
      }

      if (err.response?.status === 409) {
        try {
          const profileRes = await api.get("/api/v1/providers/me");
          const profileData = profileRes.data?.data;
          if (profileData?.fullName && profileData?.phone) {
            setProfileExists(true);
            showSnack("You already have a provider profile. Redirecting to dashboard...", "info");
            redirectLater("/dashboard/provider");
            return true;
          }
        } catch (e) {
          console.error("Could not fetch profile:", e);
        }
        setProfileExists(false);
        return false;
      }

      console.error("Error checking provider profile:", err);
      showSnack("Error checking profile status. Please refresh and try again.", "error");
      return false;
    } finally {
      if (mountedRef.current) setCheckingProfile(false);
    }
  }, [showSnack, redirectLater]);

  // ==========================================================
  // ROLE VALIDATION
  // ==========================================================
  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location.pathname, role: "provider" } });
      return;
    }

    // Authenticated but user object not loaded yet: wait
    if (!user) return;

    const userRole = String(user.role || "").toUpperCase().replace(/^ROLE_/, "");
    const hasValidRole = ["PROVIDER", "SERVICE_PROVIDER"].includes(userRole);

    if (!hasValidRole) {
      setIsAuthorized(false);
      setError(`Access Denied: You are logged in as ${user.role || "Unknown"}.`);
      showSnack(`Access Denied: You are logged in as ${user.role || "Unknown"}. Provider access required.`, "error");
      setRoleCheckDone(true);
      return;
    }

    setIsAuthorized(true);
    setRoleCheckDone(true);

    if (!profileCheckDone) {
      checkExistingProfile();
    }
  }, [isAuthenticated, user, navigate, location.pathname, profileCheckDone, checkExistingProfile, showSnack]);

  // ==========================================================
  // HANDLERS
  // ==========================================================
  const handleInputChange = useCallback(
    (field, value) => {
      if (["fullName", "phone", "email"].includes(field)) {
        showSnack("This field is auto-filled from your account and cannot be changed.", "info");
        return;
      }

      setForm((prev) => ({ ...prev, [field]: value }));
      setTouchedFields((prev) => ({ ...prev, [field]: true }));
      setStepErrors((prev) => {
        if (!(field in prev)) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    },
    [showSnack]
  );

  const handleFieldBlur = useCallback((field) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
  }, []);

  const handleLocationUpdate = useCallback((lat, lng) => {
    setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));
    setTouchedFields((prev) => ({ ...prev, latitude: true, longitude: true }));
  }, []);

  const handleAddSkill = useCallback(() => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;

    if (form.skills.length >= MAX_SKILLS) {
      showSnack(`Maximum ${MAX_SKILLS} skills allowed`, "warning");
      return;
    }
    if (form.skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkillInput("");
      return;
    }
    setForm((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    setSkillInput("");
  }, [skillInput, form.skills, showSnack]);

  const handleRemoveSkill = useCallback((skill) => {
    setForm((prev) => ({ ...prev, skills: prev.skills.filter((s) => s !== skill) }));
  }, []);

  const handleAddCertificate = useCallback(() => {
    const trimmed = certificateInput.trim();
    if (!trimmed) return;

    if (form.certificates.length >= MAX_CERTIFICATES) {
      showSnack(`Maximum ${MAX_CERTIFICATES} certificates allowed`, "warning");
      return;
    }
    if (form.certificates.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setCertificateInput("");
      return;
    }
    setForm((prev) => ({ ...prev, certificates: [...prev.certificates, trimmed] }));
    setCertificateInput("");
  }, [certificateInput, form.certificates, showSnack]);

  const handleRemoveCertificate = useCallback((cert) => {
    setForm((prev) => ({ ...prev, certificates: prev.certificates.filter((c) => c !== cert) }));
  }, []);

  // ==========================================================
  // LOCATION HANDLERS
  // ==========================================================
  const reverseGeocode = useCallback(async (lat, lng) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`
      );
      if (!res.ok) return;
      const data = await res.json();
      const a = data?.address;
      if (!a || !mountedRef.current) return;

      const area = a.suburb || a.neighbourhood || a.city_district || a.town || "";
      const city = a.city || a.town || a.village || "";

      // One state update; never overwrites what the user already typed
      setForm((prev) => ({
        ...prev,
        area: prev.area || area,
        city: city || prev.city,
        state: a.state || prev.state,
        pincode: a.postcode ? String(a.postcode).replace(/\D/g, "").slice(0, 6) : prev.pincode,
        addressLine1: prev.addressLine1 || a.road || "",
      }));
    } catch (err) {
      console.warn("Reverse geocoding failed:", err);
    }
  }, []);

  const handleUseCurrentLocation = useCallback(() => {
    setError("");
    if (!navigator.geolocation) {
      setError("Geolocation is not supported.");
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        const { latitude, longitude } = pos.coords;
        handleLocationUpdate(latitude, longitude);
        setLoading(false);
        showSnack("Location detected successfully! 🎯", "success");
        reverseGeocode(latitude, longitude);
      },
      (err) => {
        if (!mountedRef.current) return;
        const msg =
          err.code === 1
            ? "Location permission denied. Please pin manually."
            : "Failed to detect location. Please pin manually.";
        setError(msg);
        setLoading(false);
        showSnack(msg, "warning");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, [handleLocationUpdate, reverseGeocode, showSnack]);

  // Only moves the camera. It must NOT set the provider's location.
  const handleResetMapView = useCallback(() => {
    mapRef.current?.setView(DEFAULT_CENTER, 13);
    showSnack("Map view reset", "info");
  }, [showSnack]);

  // ==========================================================
  // NAVIGATION
  // ==========================================================
  const handleNext = useCallback(() => {
    const err = validateStep(activeStep);
    if (err) {
      setError(err);
      setStepErrors((prev) => ({ ...prev, [activeStep]: err }));
      showSnack(err, "error");
      return;
    }
    setError("");
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next[activeStep];
      return next;
    });
    setActiveStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeStep, validateStep, showSnack]);

  const handleBack = useCallback(() => {
    setActiveStep((s) => Math.max(0, s - 1));
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleStepClick = useCallback(
    (step) => {
      if (step < activeStep) {
        setActiveStep(step);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [activeStep]
  );

  // ==========================================================
  // SUBMIT
  // ==========================================================
  const handleSubmit = useCallback(async () => {
    if (isSubmitting || successMessage) return;

    if (profileExists) {
      showSnack("You already have a provider profile! Redirecting...", "info");
      redirectLater("/dashboard/provider");
      return;
    }

    // Validate every step
    const errors = [];
    const newStepErrors = {};
    for (let i = 0; i < TOTAL_STEPS; i++) {
      const err = validateStep(i);
      if (err) {
        errors.push({ step: i, message: err });
        newStepErrors[i] = err;
      }
    }

    if (errors.length > 0) {
      setStepErrors((prev) => ({ ...prev, ...newStepErrors }));
      setActiveStep(errors[0].step);
      showSnack(errors[0].message, "error");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      if (!user || !user.id) {
        throw new Error("User not authenticated. Please login again.");
      }

      // Final duplicate check
      try {
        const existing = await api.get("/api/v1/providers/me");
        if (existing.data?.success || existing.data?.data) {
          const profileData = existing.data?.data || existing.data;
          if (profileData.fullName && profileData.phone && profileData.email) {
            setProfileExists(true);
            showSnack("You already have a provider profile! Redirecting to dashboard...", "info");
            redirectLater("/dashboard/provider");
            return;
          }
        }
      } catch (err) {
        if (err.response?.status !== 404) {
          console.error("Error checking profile:", err);
          throw new Error("Could not verify profile status. Please try again.");
        }
      }

      const sanitizedFullName = form.fullName.trim();

      const payload = {
        fullName: sanitizedFullName,
        phone: normalizePhone(form.phone),
        email: form.email.trim().toLowerCase(),
        aadhaar: form.aadhaar.replace(/\s/g, ""),
        pan: form.pan.toUpperCase().trim(),
        businessName: form.businessName?.trim() || sanitizedFullName,
        gst: form.gst?.trim().toUpperCase() || null,
        serviceType: form.serviceType,
        experienceYears: parseInt(form.experienceYears, 10) || 0,
        basePrice: parseFloat(form.basePrice) || 0,
        priceUnit: form.priceUnit || "PER_HOUR",
        skills: form.skills || [],
        description: form.description?.trim() || "",
        latitude: parseFloat(form.latitude),
        longitude: parseFloat(form.longitude),
        area: form.area?.trim() || "",
        addressLine1: form.addressLine1?.trim() || "",
        addressLine2: form.addressLine2?.trim() || "",
        city: form.city?.trim() || "",
        state: form.state?.trim() || "",
        pincode: form.pincode.replace(/\D/g, ""),
        availabilityHours: JSON.stringify({
          days: form.availableDays || [],
          from: form.availableFrom || "09:00",
          to: form.availableTo || "18:00",
        }),
        socialMedia: {
          whatsapp: form.socialMedia?.whatsapp || "",
          instagram: form.socialMedia?.instagram || "",
          facebook: form.socialMedia?.facebook || "",
          twitter: form.socialMedia?.twitter || "",
          linkedin: form.socialMedia?.linkedin || "",
        },
        certificates: form.certificates || [],
        documents: form.documents || [],
        status: "PENDING",
        verified: false,
      };

      abortControllerRef.current = new AbortController();

      const response = await api.post("/api/v1/providers/profile", payload, {
        signal: abortControllerRef.current.signal,
        timeout: API_TIMEOUT,
      });

      if (response?.data) {
        if (response.data.success === true || response.data.data) {
          setSuccessMessage("🎉 Profile submitted for verification! Redirecting...");
          showSnack("Profile submitted for admin verification! 🎉", "success");
          redirectLater("/dashboard/provider");
        } else {
          throw new Error(response.data.message || "Failed to create profile");
        }
      } else {
        throw new Error("No response from server");
      }
    } catch (err) {
      // Request cancelled because the page was left: nothing to show
      if (err.code === "ERR_CANCELED") return;

      console.error("Submit Error:", err.response?.status, err.response?.data || err.message);

      let errorMsg = "Failed to submit profile. Please try again.";

      if (err.code === "ERR_NETWORK") {
        errorMsg = "Network error. Please check your internet connection and try again.";
      } else if (err.code === "ECONNABORTED") {
        errorMsg = "Request timed out. Please try again.";
      } else if (err.response) {
        const status = err.response.status;
        const data = err.response.data || {};

        if (status === 409) {
          setProfileExists(true);
          showSnack("You already have a provider profile. Redirecting to dashboard...", "info");
          redirectLater("/dashboard/provider");
          return;
        } else if (status === 400) {
          if (data.details) {
            if (typeof data.details === "string") {
              errorMsg = data.details;
            } else if (Array.isArray(data.details)) {
              errorMsg = data.details.map((d) => d.message || d).join(", ");
            } else if (typeof data.details === "object") {
              errorMsg =
                Object.entries(data.details)
                  .map(([field, msg]) => {
                    if (typeof msg === "string") return `${field}: ${msg}`;
                    if (Array.isArray(msg)) return `${field}: ${msg.join(", ")}`;
                    return `${field}: Invalid value`;
                  })
                  .join("; ") || "Validation failed";
            }
          } else if (data.fieldErrors) {
            errorMsg =
              Object.entries(data.fieldErrors)
                .map(([field, msgs]) =>
                  Array.isArray(msgs) ? `${field}: ${msgs.join(", ")}` : `${field}: ${msgs}`
                )
                .join("; ") || "Validation failed";
          } else if (data.message) {
            errorMsg = data.message;
          }
        } else if (status === 500) {
          errorMsg = "Server error. Please try again later.";
        } else if (status === 404) {
          errorMsg = "API endpoint not found. Please check your configuration.";
        }
      } else if (err.message) {
        errorMsg = err.message;
      }

      setError(errorMsg);
      showSnack(errorMsg, "error");
    } finally {
      if (mountedRef.current) setIsSubmitting(false);
      abortControllerRef.current = null;
    }
  }, [isSubmitting, successMessage, profileExists, validateStep, user, form, showSnack, redirectLater]);

  // ==========================================================
  // LOADING / ACCESS SCREENS
  // ==========================================================
  if (checkingProfile || (isAuthenticated && !roleCheckDone)) {
    return (
      <Box className="pf-root pf-center-screen">
        <Container maxWidth="sm">
          <Paper className="pf-status-card" elevation={0}>
            <CircularProgress size={56} thickness={4} />
            <Typography className="pf-status-title" variant="h6">
              Checking Your Profile Status
            </Typography>
            <Typography className="pf-status-text" variant="body2">
              Please wait while we verify your account...
            </Typography>
            <LinearProgress className="pf-status-bar" />
          </Paper>
        </Container>
      </Box>
    );
  }

  if (!isAuthorized && roleCheckDone) {
    return (
      <Box className="pf-root pf-center-screen">
        <Paper className="pf-status-card pf-status-card--denied" elevation={0}>
          <Avatar className="pf-denied-avatar">
            <FaExclamationTriangle size={36} />
          </Avatar>
          <Typography className="pf-status-title" variant="h5">
            Access Denied
          </Typography>
          <Typography className="pf-status-text" variant="body2">
            You don't have permission to access this page.
          </Typography>
          <Alert severity="error" className="pf-alert" sx={{ textAlign: "left" }}>
            <AlertTitle>Role Mismatch</AlertTitle>
            <Typography variant="body2">
              <strong>Your Role:</strong> {user?.role || "Unknown"}
            </Typography>
            <Typography variant="body2">
              <strong>Required Role:</strong> Service Provider
            </Typography>
          </Alert>
          <Stack spacing={1.5} sx={{ width: "100%" }}>
            <Button fullWidth variant="contained" className="pf-btn pf-btn--primary" onClick={() => navigate("/")}>
              Go to Home
            </Button>
            <Button
              fullWidth
              variant="outlined"
              className="pf-btn pf-btn--ghost"
              onClick={() => {
                logout();
                navigate("/login", { state: { role: "provider" } });
              }}
            >
              Logout & Switch Account
            </Button>
          </Stack>
        </Paper>
      </Box>
    );
  }

  const hasLocation = form.latitude != null && form.longitude != null;

  // ==========================================================
  // STEP 0 - BASIC INFORMATION
  // ==========================================================
  const renderStep0 = () => (
    <Box>
      <Box className="pf-section-head">
        <Typography className="pf-section-title" variant="h6">
          <span className="pf-section-icon"><FaUser /></span>
          Basic Information
        </Typography>
        <Button
          variant="outlined"
          size="small"
          className="pf-btn pf-btn--ghost pf-btn--small"
          onClick={() => fetchUserData()}
          disabled={fetchingUserData}
          startIcon={fetchingUserData ? <CircularProgress size={16} /> : <FaSync />}
        >
          {fetchingUserData ? "Loading..." : "Refresh User Data"}
        </Button>
      </Box>
      <Typography className="pf-section-desc" variant="body2">
        Please verify your personal details. Some fields are auto-filled from your account.
      </Typography>

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <TextField
            fullWidth
            required
            label="Full Name"
            value={form.fullName || ""}
            disabled
            InputProps={{ startAdornment: <InputAdornment position="start"><FaUser /></InputAdornment> }}
            helperText={
              !form.fullName
                ? "⚠️ Full name not found. Click 'Refresh User Data'."
                : "Auto-filled from your account. Cannot be changed."
            }
            error={!form.fullName}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            required
            label="Phone Number"
            value={form.phone || ""}
            disabled
            InputProps={{ startAdornment: <InputAdornment position="start"><FaPhone /></InputAdornment> }}
            helperText={
              !form.phone
                ? "⚠️ Phone number not found. Click 'Refresh User Data'."
                : "Auto-filled from your account. Cannot be changed."
            }
            error={!form.phone}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            required
            label="Email Address"
            type="email"
            value={form.email || ""}
            disabled
            InputProps={{ startAdornment: <InputAdornment position="start"><FaAddressCard /></InputAdornment> }}
            helperText={
              !form.email
                ? "⚠️ Email not found. Click 'Refresh User Data'."
                : "Auto-filled from your account. Cannot be changed."
            }
            error={!form.email}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            required
            label="Aadhaar Number"
            value={form.aadhaar}
            onChange={(e) => handleInputChange("aadhaar", e.target.value.replace(/\D/g, "").slice(0, 12))}
            onBlur={() => handleFieldBlur("aadhaar")}
            placeholder="Enter 12-digit Aadhaar"
            inputProps={{ inputMode: "numeric", autoComplete: "off" }}
            InputProps={{ startAdornment: <InputAdornment position="start"><FaIdCard /></InputAdornment> }}
            helperText={
              touchedFields.aadhaar && !validateAadhaar(form.aadhaar)
                ? "Enter exactly 12 digits without spaces"
                : "Enter 12 digits without spaces"
            }
            error={touchedFields.aadhaar && !validateAadhaar(form.aadhaar)}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            required
            label="PAN Number"
            value={form.pan}
            onChange={(e) =>
              handleInputChange("pan", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))
            }
            onBlur={() => handleFieldBlur("pan")}
            placeholder="Enter PAN (e.g., ABCDE1234F)"
            inputProps={{ autoComplete: "off" }}
            InputProps={{ startAdornment: <InputAdornment position="start"><FaShieldAlt /></InputAdornment> }}
            helperText="Format: 5 letters, 4 digits, 1 letter"
            error={touchedFields.pan && !validatePAN(form.pan)}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="GST Number (Optional)"
            value={form.gst}
            onChange={(e) => handleInputChange("gst", e.target.value.toUpperCase().slice(0, 15))}
            placeholder="Enter GST (optional)"
            InputProps={{ startAdornment: <InputAdornment position="start"><FaBuilding /></InputAdornment> }}
            helperText={form.gst && !validateGST(form.gst) ? "Invalid GST format" : "Format: 15 characters (optional)"}
            error={!!form.gst && !validateGST(form.gst)}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            label="Business Name"
            value={form.businessName}
            onChange={(e) => handleInputChange("businessName", e.target.value)}
            placeholder="Enter your business name"
            InputProps={{ startAdornment: <InputAdornment position="start"><FaBriefcase /></InputAdornment> }}
            helperText="If not provided, full name will be used"
          />
        </Grid>
      </Grid>
    </Box>
  );

  // ==========================================================
  // STEP 1 - PROFESSIONAL INFORMATION
  // ==========================================================
  const renderStep1 = () => (
    <Box>
      <Box className="pf-section-head">
        <Typography className="pf-section-title" variant="h6">
          <span className="pf-section-icon"><FaTools /></span>
          Professional Information
        </Typography>
      </Box>
      <Typography className="pf-section-desc" variant="body2">
        Define your expertise, skills, and pricing structure
      </Typography>

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <FormControl fullWidth required error={!form.serviceType && !!touchedFields.serviceType}>
            <InputLabel>Service Type</InputLabel>
            <Select
              value={form.serviceType}
              onChange={(e) => handleInputChange("serviceType", e.target.value)}
              onBlur={() => handleFieldBlur("serviceType")}
              label="Service Type"
            >
              {SERVICE_TYPES.map((type) => (
                <MenuItem key={type} value={type}>
                  {SERVICE_TYPE_DISPLAY[type] || type}
                </MenuItem>
              ))}
            </Select>
            <FormHelperText>Select the primary service you offer</FormHelperText>
          </FormControl>
        </Grid>

        <Grid item xs={12} sm={6}>
          <FormControl fullWidth required>
            <InputLabel>Experience</InputLabel>
            <Select
              value={form.experienceYears}
              onChange={(e) => handleInputChange("experienceYears", e.target.value)}
              label="Experience"
            >
              {EXPERIENCE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
            <FormHelperText>Years of professional experience</FormHelperText>
          </FormControl>
        </Grid>

        <Grid item xs={12} sm={6}>
          <FormControl fullWidth required>
            <InputLabel>Price Unit</InputLabel>
            <Select
              value={form.priceUnit}
              onChange={(e) => handleInputChange("priceUnit", e.target.value)}
              label="Price Unit"
            >
              {PRICE_UNITS.map((unit) => (
                <MenuItem key={unit} value={unit}>
                  {PRICE_UNIT_DISPLAY[unit] || unit.replace(/_/g, " ")}
                </MenuItem>
              ))}
            </Select>
            <FormHelperText>How you charge for your service</FormHelperText>
          </FormControl>
        </Grid>

        <Grid item xs={12}>
          <TextField
            fullWidth
            required
            label="Base Price (₹)"
            type="number"
            value={form.basePrice}
            onChange={(e) => handleInputChange("basePrice", e.target.value)}
            onBlur={() => handleFieldBlur("basePrice")}
            placeholder="Enter your base service charge"
            inputProps={{ min: 0 }}
            InputProps={{ startAdornment: <InputAdornment position="start"><FaRupeeSign /></InputAdornment> }}
            helperText={
              touchedFields.basePrice && !(parseFloat(form.basePrice) > 0)
                ? "Must be greater than 0"
                : "Minimum price for your service"
            }
            error={!!touchedFields.basePrice && !(parseFloat(form.basePrice) > 0)}
          />
        </Grid>

        <Grid item xs={12}>
          <Box className="pf-chip-block">
            <Typography className="pf-block-title" variant="subtitle2">
              Skills
              <Chip size="small" label={`${form.skills.length}/${MAX_SKILLS}`} color="primary" variant="outlined" />
            </Typography>
            <Box className="pf-add-row">
              <TextField
                fullWidth
                size="small"
                placeholder="Enter a skill (e.g., Wiring)"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={onEnter(handleAddSkill)}
                disabled={form.skills.length >= MAX_SKILLS}
              />
              <Button
                variant="contained"
                className="pf-btn pf-btn--primary pf-btn--small"
                onClick={handleAddSkill}
                disabled={!skillInput.trim() || form.skills.length >= MAX_SKILLS}
                startIcon={<FaPlus />}
              >
                Add
              </Button>
            </Box>
            <Box className="pf-chips">
              {form.skills.map((skill) => (
                <Chip
                  key={skill}
                  label={skill}
                  onDelete={() => handleRemoveSkill(skill)}
                  color="primary"
                  variant="outlined"
                  icon={<FaTools />}
                />
              ))}
              {form.skills.length === 0 && (
                <Typography variant="caption" className="pf-empty">
                  No skills added yet
                </Typography>
              )}
            </Box>
          </Box>
        </Grid>

        <Grid item xs={12}>
          <Box className="pf-chip-block">
            <Typography className="pf-block-title" variant="subtitle2">
              Certificates
              <Chip
                size="small"
                label={`${form.certificates.length}/${MAX_CERTIFICATES}`}
                color="secondary"
                variant="outlined"
              />
            </Typography>
            <Box className="pf-add-row">
              <TextField
                fullWidth
                size="small"
                placeholder="Enter certificate URL or name"
                value={certificateInput}
                onChange={(e) => setCertificateInput(e.target.value)}
                onKeyDown={onEnter(handleAddCertificate)}
                disabled={form.certificates.length >= MAX_CERTIFICATES}
              />
              <Button
                variant="outlined"
                className="pf-btn pf-btn--ghost pf-btn--small"
                onClick={handleAddCertificate}
                disabled={!certificateInput.trim() || form.certificates.length >= MAX_CERTIFICATES}
                startIcon={<FaPlus />}
              >
                Add
              </Button>
            </Box>
            <Box className="pf-chips">
              {form.certificates.map((cert) => (
                <Chip
                  key={cert}
                  label={cert}
                  onDelete={() => handleRemoveCertificate(cert)}
                  variant="outlined"
                  icon={<FaCertificate />}
                />
              ))}
            </Box>
          </Box>
        </Grid>

        <Grid item xs={12}>
          <TextField
            fullWidth
            label="Description"
            multiline
            rows={4}
            value={form.description}
            onChange={(e) => handleInputChange("description", e.target.value)}
            placeholder="Describe your expertise, experience, and services offered..."
            helperText="A detailed description helps customers understand your services better"
          />
        </Grid>
      </Grid>
    </Box>
  );

  // ==========================================================
  // STEP 2 - LOCATION
  // ==========================================================
  const renderStep2 = () => (
    <Box>
      <Box className="pf-section-head">
        <Typography className="pf-section-title" variant="h6">
          <span className="pf-section-icon"><FaMapMarkerAlt /></span>
          Service Area & Location
        </Typography>
      </Box>
      <Typography className="pf-section-desc" variant="body2">
        Pin your exact service location on the map
      </Typography>

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <TextField
            fullWidth
            required
            label="Service Area"
            value={form.area}
            onChange={(e) => handleInputChange("area", e.target.value)}
            onBlur={() => handleFieldBlur("area")}
            placeholder="e.g., Kothrud, Pune"
            InputProps={{ startAdornment: <InputAdornment position="start"><FaCity /></InputAdornment> }}
            helperText={
              touchedFields.area && !form.area
                ? "Please enter your service area"
                : "Enter the area where you provide services"
            }
            error={!!touchedFields.area && !form.area}
          />
        </Grid>

        <Grid item xs={12}>
          <Box className="pf-map-actions">
            <Button
              variant="contained"
              className="pf-btn pf-btn--primary"
              onClick={handleUseCurrentLocation}
              disabled={loading}
              startIcon={loading ? <FaSpinner className="spinning" /> : <FaGlobe />}
            >
              {loading ? "Detecting..." : "Use Current Location"}
            </Button>
            <Button
              variant="outlined"
              className="pf-btn pf-btn--ghost"
              onClick={handleResetMapView}
              startIcon={<FaMapPin />}
            >
              Reset Map View
            </Button>
          </Box>
        </Grid>

        <Grid item xs={12}>
          <div className="pf-location-pill">
            <FaInfoCircle className="pf-location-pill__icon" />
            <strong>Selected Location:</strong>
            {hasLocation ? (
              <Chip
                label={`${Number(form.latitude).toFixed(5)}, ${Number(form.longitude).toFixed(5)}`}
                color="success"
                size="small"
                icon={<FaCheckCircle />}
              />
            ) : (
              <Chip label="Not set" color="warning" size="small" />
            )}
          </div>
        </Grid>

        <Grid item xs={12}>
          <div className="pf-map" style={{ height: isMobile ? 300 : 400 }}>
            <MapContainer
              center={hasLocation ? [form.latitude, form.longitude] : DEFAULT_CENTER}
              zoom={13}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              <MapBridge mapRef={mapRef} />
              <MapEvents onClick={handleLocationUpdate} />
              <RecenterMap lat={form.latitude} lng={form.longitude} />
              {hasLocation && (
                <Marker
                  position={[form.latitude, form.longitude]}
                  draggable
                  eventHandlers={{
                    dragend: (e) => {
                      const { lat, lng } = e.target.getLatLng();
                      handleLocationUpdate(lat, lng);
                    },
                  }}
                />
              )}
            </MapContainer>
          </div>
          <Typography variant="caption" className="pf-map-hint">
            Click on the map or drag the pin to set your exact service location
          </Typography>
        </Grid>
      </Grid>
    </Box>
  );

  // ==========================================================
  // STEP 3 - ADDRESS
  // ==========================================================
  const renderStep3 = () => (
    <Box>
      <Box className="pf-section-head">
        <Typography className="pf-section-title" variant="h6">
          <span className="pf-section-icon"><FaHome /></span>
          Address Details
        </Typography>
      </Box>
      <Typography className="pf-section-desc" variant="body2">
        Provide your complete address for verification
      </Typography>

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <TextField
            fullWidth
            required
            label="Address Line 1"
            value={form.addressLine1}
            onChange={(e) => handleInputChange("addressLine1", e.target.value)}
            onBlur={() => handleFieldBlur("addressLine1")}
            placeholder="House/Flat no, Street"
            InputProps={{ startAdornment: <InputAdornment position="start"><FaHome /></InputAdornment> }}
            helperText={
              touchedFields.addressLine1 && !form.addressLine1
                ? "Please enter your address"
                : "Your complete street address"
            }
            error={!!touchedFields.addressLine1 && !form.addressLine1}
          />
        </Grid>

        <Grid item xs={12}>
          <TextField
            fullWidth
            label="Address Line 2 (Optional)"
            value={form.addressLine2}
            onChange={(e) => handleInputChange("addressLine2", e.target.value)}
            placeholder="Apartment, Building, Landmark"
            helperText="Additional address details"
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            required
            label="City"
            value={form.city}
            onChange={(e) => handleInputChange("city", e.target.value)}
            onBlur={() => handleFieldBlur("city")}
            placeholder="Enter your city"
            InputProps={{ startAdornment: <InputAdornment position="start"><FaBuilding /></InputAdornment> }}
            error={!!touchedFields.city && !form.city}
            helperText={touchedFields.city && !form.city ? "Please enter your city" : ""}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            required
            label="State"
            value={form.state}
            onChange={(e) => handleInputChange("state", e.target.value)}
            onBlur={() => handleFieldBlur("state")}
            placeholder="Enter your state"
            InputProps={{ startAdornment: <InputAdornment position="start"><FaGlobe /></InputAdornment> }}
            error={!!touchedFields.state && !form.state}
            helperText={touchedFields.state && !form.state ? "Please enter your state" : ""}
          />
        </Grid>

        <Grid item xs={12}>
          <TextField
            fullWidth
            required
            label="Pincode"
            value={form.pincode}
            onChange={(e) => handleInputChange("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))}
            onBlur={() => handleFieldBlur("pincode")}
            placeholder="Enter 6-digit pincode"
            inputProps={{ inputMode: "numeric" }}
            InputProps={{ startAdornment: <InputAdornment position="start"><FaMapPin /></InputAdornment> }}
            helperText="Enter 6 digits without spaces"
            error={!!touchedFields.pincode && !validatePincode(form.pincode)}
          />
        </Grid>

        <Grid item xs={12}>
          <Divider className="pf-divider" />
          <Typography className="pf-block-title pf-block-title--lg" variant="subtitle2">
            <FaClock />
            Availability Schedule
          </Typography>

          <Grid container spacing={2}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Available Days</InputLabel>
                <Select
                  multiple
                  value={form.availableDays}
                  onChange={(e) => handleInputChange("availableDays", e.target.value)}
                  label="Available Days"
                  renderValue={(selected) => (
                    <Box className="pf-chips pf-chips--tight">
                      {selected.map((value) => (
                        <Chip key={value} label={value} size="small" />
                      ))}
                    </Box>
                  )}
                >
                  {AVAILABILITY_OPTIONS.map((day) => (
                    <MenuItem key={day.value} value={day.value}>
                      {day.label}
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>Select days you are available for service</FormHelperText>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Available From"
                type="time"
                value={form.availableFrom}
                onChange={(e) => handleInputChange("availableFrom", e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Available To"
                type="time"
                value={form.availableTo}
                onChange={(e) => handleInputChange("availableTo", e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
          </Grid>
        </Grid>
      </Grid>
    </Box>
  );

  // ==========================================================
  // STEP 4 - REVIEW & SUBMIT
  // ==========================================================
  const ReviewItem = ({ label, children }) => (
    <div className="pf-review-item">
      <span className="pf-review-label">{label}</span>
      <span className="pf-review-value">{children}</span>
    </div>
  );

  const renderStep4 = () => (
    <Box>
      <Box className="pf-section-head">
        <Typography className="pf-section-title" variant="h6">
          <span className="pf-section-icon"><FaUserCheck /></span>
          Review & Submit
        </Typography>
      </Box>
      <Typography className="pf-section-desc" variant="body2">
        Please review your information before submitting
      </Typography>

      <div className="pf-review-card">
        <Typography className="pf-review-heading" variant="subtitle1">Personal Information</Typography>
        <div className="pf-review-grid">
          <ReviewItem label="Full Name">{form.fullName || "Not provided"}</ReviewItem>
          <ReviewItem label="Phone">{form.phone || "Not provided"}</ReviewItem>
          <ReviewItem label="Email">{form.email || "Not provided"}</ReviewItem>
          <ReviewItem label="Business Name">{form.businessName || form.fullName}</ReviewItem>
        </div>

        <Divider className="pf-divider" />

        <Typography className="pf-review-heading" variant="subtitle1">Professional Information</Typography>
        <div className="pf-review-grid">
          <ReviewItem label="Service Type">
            {SERVICE_TYPE_DISPLAY[form.serviceType] || form.serviceType || "Not selected"}
          </ReviewItem>
          <ReviewItem label="Experience">{form.experienceYears || 0} years</ReviewItem>
          <ReviewItem label="Base Price">
            ₹{form.basePrice || 0} / {PRICE_UNIT_DISPLAY[form.priceUnit] || form.priceUnit?.replace(/_/g, " ") || "hour"}
          </ReviewItem>
        </div>
        <div className="pf-review-item pf-review-item--wide">
          <span className="pf-review-label">Skills</span>
          <Box className="pf-chips">
            {form.skills.length > 0 ? (
              form.skills.map((skill) => (
                <Chip key={skill} label={skill} size="small" color="primary" variant="outlined" />
              ))
            ) : (
              <Typography variant="body2" className="pf-empty">No skills added</Typography>
            )}
          </Box>
        </div>
        {form.description && (
          <div className="pf-review-item pf-review-item--wide">
            <span className="pf-review-label">Description</span>
            <span className="pf-review-value pf-review-value--text">{form.description}</span>
          </div>
        )}

        <Divider className="pf-divider" />

        <Typography className="pf-review-heading" variant="subtitle1">Location Details</Typography>
        <div className="pf-review-grid pf-review-grid--single">
          <ReviewItem label="Service Area">{form.area || "Not provided"}</ReviewItem>
          <ReviewItem label="Location">
            {hasLocation ? `${Number(form.latitude).toFixed(5)}, ${Number(form.longitude).toFixed(5)}` : "Not set"}
          </ReviewItem>
          <ReviewItem label="Address">
            {form.addressLine1
              ? `${form.addressLine1}${form.addressLine2 ? `, ${form.addressLine2}` : ""}, ${form.city}, ${form.state} - ${form.pincode}`
              : "Not provided"}
          </ReviewItem>
        </div>

        <Divider className="pf-divider" />

        <Typography className="pf-review-heading" variant="subtitle1">Availability</Typography>
        <div className="pf-review-item pf-review-item--wide">
          <span className="pf-review-label">Available Days</span>
          <Box className="pf-chips">
            {form.availableDays.length > 0 ? (
              form.availableDays.map((day) => <Chip key={day} label={day} size="small" color="success" />)
            ) : (
              <Typography variant="body2" className="pf-empty">Not set</Typography>
            )}
          </Box>
        </div>
        <div className="pf-review-grid">
          <ReviewItem label="Available From">{form.availableFrom || "Not set"}</ReviewItem>
          <ReviewItem label="Available To">{form.availableTo || "Not set"}</ReviewItem>
        </div>
      </div>

      {error && (
        <Alert severity="error" className="pf-alert">
          <AlertTitle>Error</AlertTitle>
          {error}
        </Alert>
      )}
      {successMessage && (
        <Alert severity="success" className="pf-alert">
          <AlertTitle>Success</AlertTitle>
          {successMessage}
        </Alert>
      )}
    </Box>
  );

  // ==========================================================
  // MAIN RENDER
  // ==========================================================
  return (
    <Box className="pf-root">
      <Container maxWidth="lg">
        <Paper className="pf-shell" elevation={0}>
          {/* Header */}
          <header className="pf-header">
            <div className="pf-header__badge">
              <FaCertificate />
            </div>
            <div>
              <Typography className="pf-title" variant="h4" component="h1">
                Provider Onboarding
              </Typography>
              <Typography className="pf-subtitle" variant="body2">
                Complete all steps to become a verified provider on Quickks
              </Typography>
            </div>
          </header>

          {/* Progress */}
          <div className="pf-progress">
            <div className="pf-progress__meta">
              <span>Profile completion</span>
              <strong>{formProgress}%</strong>
            </div>
            <LinearProgress variant="determinate" value={formProgress} className="pf-progress__bar" />
          </div>

          {/* Stepper */}
          <Stepper activeStep={activeStep} alternativeLabel className="pf-stepper">
            {STEP_LABELS.map((label, index) => (
              <Step
                key={label}
                onClick={() => handleStepClick(index)}
                className={index < activeStep ? "pf-step--clickable" : ""}
              >
                <StepLabel>{isMobile && index !== activeStep ? "" : label}</StepLabel>
              </Step>
            ))}
          </Stepper>

          {/* Step errors */}
          {stepErrors[activeStep] && (
            <Alert severity="error" className="pf-alert">
              <AlertTitle>Step {activeStep + 1} Validation Error</AlertTitle>
              {stepErrors[activeStep]}
            </Alert>
          )}

          {/* Step content */}
          <div className="pf-content">
            <Fade in key={activeStep}>
              <Box>
                {activeStep === 0 && renderStep0()}
                {activeStep === 1 && renderStep1()}
                {activeStep === 2 && renderStep2()}
                {activeStep === 3 && renderStep3()}
                {activeStep === 4 && renderStep4()}
              </Box>
            </Fade>
          </div>

          {/* Navigation */}
          <div className="pf-actions">
            <Button
              variant="outlined"
              onClick={handleBack}
              disabled={activeStep === 0}
              startIcon={<FaArrowLeft />}
              className="pf-btn pf-btn--ghost"
            >
              Back
            </Button>

            {activeStep < TOTAL_STEPS - 1 ? (
              <Button
                variant="contained"
                onClick={handleNext}
                endIcon={<FaArrowRight />}
                className="pf-btn pf-btn--primary"
                disabled={loading}
              >
                Next Step
              </Button>
            ) : (
              <Button
                variant="contained"
                onClick={handleSubmit}
                disabled={isSubmitting || !!successMessage || profileExists}
                startIcon={isSubmitting ? null : <FaSave />}
                className="pf-btn pf-btn--success"
              >
                {isSubmitting ? <CircularProgress size={22} color="inherit" /> : "Submit Profile"}
              </Button>
            )}
          </div>

          <p className="pf-footer">
            <FaShieldAlt /> All information is encrypted and securely stored
          </p>
        </Paper>
      </Container>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        className="pf-snackbar"
      >
        <Alert
          severity={snackbar.severity}
          variant="filled"
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
