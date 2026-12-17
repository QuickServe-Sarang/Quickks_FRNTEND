
import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef
} from "react";

import { useNavigate } from "react-router-dom";
import api from "../../api/api";
import { useAuth } from "../../contexts/AuthContext";

import {
  FaEdit,
  FaTrash,
  FaEye,
  FaUserCheck,
  FaUserTimes,
  FaSearch,
  FaFilter,
  FaSync,
  FaPlus,
  FaEnvelope,
  FaPhone,
  FaCalendarAlt,
  FaShieldAlt,
  FaUserCog,
  FaSpinner,
  FaChevronLeft,
  FaChevronRight,
  FaCheckCircle,
  FaTimesCircle
} from "react-icons/fa";

// ==========================================================
// CONSTANTS
// ==========================================================

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100];

const VALID_STATUSES = [
  "PENDING",
  "ACTIVE",
  "SUSPENDED",
  "DELETED"
];

// ==========================================================
// STATUS HELPERS
// ==========================================================

const getStatusStyle = (status) => {
  switch (String(status || "").toUpperCase()) {
    case "PENDING":
      return "bg-yellow-100 text-yellow-800";

    case "ACTIVE":
      return "bg-green-100 text-green-800";

    case "SUSPENDED":
      return "bg-red-100 text-red-800";

    case "DELETED":
      return "bg-gray-100 text-gray-700";

    default:
      return "bg-gray-100 text-gray-700";
  }
};

const getUserStatus = (user) => {
  return String(user?.status || "UNKNOWN").toUpperCase();
};

// ==========================================================
// STATUS BADGE
// ==========================================================

const StatusBadge = ({ status }) => (
  <span
    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusStyle(status)}`}
  >
    {status || "UNKNOWN"}
  </span>
);

// ==========================================================
// TOAST NOTIFICATION
// ==========================================================

const Toast = ({ message, type, onClose }) => {

  useEffect(() => {
    const timer = setTimeout(onClose, 5000);

    return () => clearTimeout(timer);
  }, [message]);

  const bgColor =
    type === "success"
      ? "bg-green-50 border-green-200 text-green-800"
      : type === "error"
      ? "bg-red-50 border-red-200 text-red-800"
      : type === "warning"
      ? "bg-yellow-50 border-yellow-200 text-yellow-800"
      : "bg-blue-50 border-blue-200 text-blue-800";

  return (
    <div
      className={`fixed top-4 right-4 z-50 px-6 py-4 rounded-lg border shadow-lg ${bgColor} max-w-md`}
    >
      <div className="flex items-center gap-3">

        {type === "success" && (
          <FaCheckCircle className="text-green-500" />
        )}

        {type === "error" && (
          <FaTimesCircle className="text-red-500" />
        )}

        <span className="flex-1">{message}</span>

        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600"
        >
          ✕
        </button>

      </div>
    </div>
  );
};

// ==========================================================
// LOADING SKELETON
// ==========================================================

const LoadingSkeleton = () => (
  <div className="space-y-3">

    {[1, 2, 3, 4, 5].map((i) => (
      <div key={i} className="animate-pulse">
        <div className="h-16 bg-gray-200 rounded-lg" />
      </div>
    ))}

  </div>
);

// ==========================================================
// EMPTY STATE
// ==========================================================

const EmptyState = ({ onRefresh, hasFilters }) => (
  <div className="text-center py-12">

    <div className="bg-gray-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
      <FaUserTimes className="text-gray-400 text-3xl" />
    </div>

    <h3 className="text-lg font-semibold text-gray-700 mb-2">
      No Users Found
    </h3>

    <p className="text-gray-500 mb-4">
      {hasFilters
        ? "No users match your current filters."
        : "No users have been registered yet."}
    </p>

    <button
      onClick={onRefresh}
      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
    >
      <FaSync className="inline mr-2" />
      Refresh
    </button>

  </div>
);

// ==========================================================
// DELETE CONFIRM DIALOG
// ==========================================================

const DeleteConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  userName,
  isDeleting
}) => {

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">

      <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">

        <h3 className="text-xl font-bold text-gray-800 mb-2">
          Confirm Delete
        </h3>

        <p className="text-gray-600 mb-6">
          Are you sure you want to delete{" "}
          <span className="font-semibold">{userName}</span>?
          This action cannot be undone and will remove all associated data.
        </p>

        <div className="flex gap-3">

          <button
            onClick={onClose}
            disabled={isDeleting}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isDeleting && (
              <FaSpinner className="animate-spin" />
            )}

            {isDeleting ? "Deleting..." : "Delete"}
          </button>

        </div>

      </div>

    </div>
  );
};

// ==========================================================
// USER DETAILS MODAL
// ==========================================================

const UserDetailsModal = ({ isOpen, onClose, user }) => {

  if (!isOpen || !user) return null;

  const getRoleBadge = (role) => {

    const styles = {
      ADMIN: "bg-purple-100 text-purple-700",
      PROVIDER: "bg-green-100 text-green-700",
      CUSTOMER: "bg-blue-100 text-blue-700"
    };

    return styles[role] || "bg-gray-100 text-gray-700";
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">

      <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">

        <div className="flex justify-between items-start mb-6">

          <h3 className="text-xl font-bold text-gray-800">
            User Details
          </h3>

          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>

        </div>

        <div className="grid grid-cols-2 gap-4">

          <div className="col-span-2 flex items-center gap-4 pb-4 border-b">

            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">

              <span className="text-2xl font-bold text-blue-600">
                {user.name?.charAt(0) ||
                  user.fullName?.charAt(0) ||
                  user.email?.charAt(0) ||
                  "U"}
              </span>

            </div>

            <div>

              <h4 className="text-lg font-semibold">
                {user.name || user.fullName || "N/A"}
              </h4>

              <p className="text-gray-600">
                {user.email}
              </p>

            </div>

          </div>

          <div className="space-y-1">
            <p className="text-sm text-gray-500">User ID</p>
            <p className="font-medium font-mono text-sm">
              {user.userId || user.id}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-gray-500">Role</p>

            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRoleBadge(user.role)}`}>
              {user.role || "CUSTOMER"}
            </span>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-gray-500">Phone</p>

            <p className="font-medium flex items-center gap-2">
              <FaPhone className="text-gray-400 text-sm" />
              {user.phone || user.phoneNumber || "N/A"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-gray-500">Status</p>

            <StatusBadge status={getUserStatus(user)} />
          </div>

          <div className="space-y-1">
            <p className="text-sm text-gray-500">Joined</p>

            <p className="font-medium flex items-center gap-2">
              <FaCalendarAlt className="text-gray-400 text-sm" />

              {user.createdAt
                ? new Date(user.createdAt).toLocaleDateString()
                : "N/A"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-gray-500">Bookings</p>
            <p className="font-medium">
              {user.bookingCount || 0}
            </p>
          </div>

          {user.role === "PROVIDER" && (
            <>

              <div className="space-y-1">
                <p className="text-sm text-gray-500">Service Type</p>
                <p className="font-medium">
                  {user.serviceType || user.serviceTypeDisplay || "N/A"}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm text-gray-500">Experience</p>
                <p className="font-medium">
                  {user.experienceYears || 0} years
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm text-gray-500">Rating</p>
                <p className="font-medium">
                  {user.rating || 0} ⭐
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm text-gray-500">Strikes</p>
                <p className="font-medium">
                  {user.strikes || 0}
                </p>
              </div>

            </>
          )}

        </div>

        <div className="flex justify-end mt-6 pt-4 border-t">

          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Close
          </button>

        </div>

      </div>

    </div>
  );
};

// ==========================================================
// MAIN COMPONENT
// ==========================================================

const UserList = () => {

  const { user } = useAuth();
  const navigate = useNavigate();

  // ========================================================
  // STATES
  // ========================================================

  const [users, setUsers] = useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");

  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");

  const [roleFilter, setRoleFilter] = useState("all");

  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedUser, setSelectedUser] = useState(null);

  const [showDetails, setShowDetails] = useState(false);

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const [userToDelete, setUserToDelete] = useState(null);

  const [isDeleting, setIsDeleting] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [totalElements, setTotalElements] = useState(0);

  const [totalPages, setTotalPages] = useState(0);

  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc"
  });

  const [toast, setToast] = useState(null);

  const [actionLoading, setActionLoading] = useState({});

  // Prevent stale requests from overwriting newer results
  const requestIdRef = useRef(0);

  // ========================================================
  // COMPUTED VALUES
  // ========================================================

  const hasFilters =
    searchTerm !== "" ||
    roleFilter !== "all" ||
    statusFilter !== "all";

  const stats = useMemo(() => ({

    total: totalElements,

    active: users.filter(
      u => getUserStatus(u) === "ACTIVE"
    ).length,

    pending: users.filter(
      u => getUserStatus(u) === "PENDING"
    ).length,

    suspended: users.filter(
      u => getUserStatus(u) === "SUSPENDED"
    ).length,

    deleted: users.filter(
      u => getUserStatus(u) === "DELETED"
    ).length,

    providers: users.filter(
      u => u.role === "PROVIDER"
    ).length,

    customers: users.filter(
      u => u.role === "CUSTOMER"
    ).length,

    admins: users.filter(
      u => u.role === "ADMIN"
    ).length

  }), [users, totalElements]);

  // ========================================================
  // TOAST HELPER
  // ========================================================

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
  }, []);

  // ========================================================
  // DEBOUNCED SEARCH
  // ========================================================

  useEffect(() => {

    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setCurrentPage(1);
    }, 500);

    return () => clearTimeout(timer);

  }, [searchTerm]);

  // ========================================================
  // FETCH USERS
  // ========================================================

  const fetchUsers = useCallback(async (silent = false) => {

    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;

    if (!silent) {
      setLoading(true);
    }

    setError("");

    try {

      const params = {

        page: currentPage - 1,

        size: itemsPerPage,

        sortBy: sortConfig.key,

        sortDir: sortConfig.direction

      };

      if (debouncedSearchTerm.trim()) {
        params.search = debouncedSearchTerm.trim();
      }

      if (roleFilter !== "all") {
        params.role = roleFilter;
      }

      if (statusFilter !== "all") {
        params.status = statusFilter;
      }

      const response = await api.get(
        "/api/v1/admin/users",
        { params }
      );

      // Handle API response structures

      const responseData = response.data?.data ?? response.data;

      const usersData = Array.isArray(responseData)
        ? responseData
        : Array.isArray(responseData?.content)
        ? responseData.content
        : Array.isArray(responseData?.users)
        ? responseData.users
        : [];

      const total =
        responseData?.totalElements ??
        responseData?.total ??
        usersData.length;

      const pages =
        responseData?.totalPages ??
        Math.ceil(total / itemsPerPage);

      // Ignore outdated requests

      if (requestId !== requestIdRef.current) {
        return;
      }

      setUsers(usersData);

      setTotalElements(Number(total));

      setTotalPages(Number(pages));

    } catch (err) {

      if (requestId !== requestIdRef.current) {
        return;
      }

      console.error("Failed to fetch users:", err);

      const errorMsg =
        err.response?.data?.message ||
        "Failed to fetch users";

      setError(errorMsg);

      showToast(errorMsg, "error");

      if (err.response?.status === 403) {
        setError("Access denied. Admin privileges required.");
      }

    } finally {

      if (requestId === requestIdRef.current) {
        setLoading(false);
      }

    }

  }, [
    user,
    currentPage,
    itemsPerPage,
    sortConfig,
    debouncedSearchTerm,
    roleFilter,
    statusFilter,
    showToast
  ]);

  // ========================================================
  // FETCH EFFECT
  // ========================================================

  useEffect(() => {

    fetchUsers();

    return () => {
      requestIdRef.current++;
    };

  }, [fetchUsers]);

  // ========================================================
  // SORT
  // ========================================================

  const handleSort = (key) => {

    setSortConfig(prev => ({

      key,

      direction:
        prev.key === key && prev.direction === "asc"
          ? "desc"
          : "asc"

    }));

    setCurrentPage(1);
  };

  // ========================================================
  // VIEW USER
  // ========================================================

  const handleView = (selected) => {

    setSelectedUser(selected);

    setShowDetails(true);
  };

  // ========================================================
  // EDIT USER
  // ========================================================

  const handleEdit = (userId) => {

    navigate(`/dashboard/admin/users/edit/${userId}`);
  };

  // ========================================================
  // DELETE USER
  // ========================================================

  const handleDelete = async () => {

    if (!userToDelete) return;

    setIsDeleting(true);

    const userId = userToDelete.userId || userToDelete.id;

    try {

      await api.delete(
        `/api/v1/admin/users/${userId}`
      );

      showToast("User deleted successfully", "success");

      setShowDeleteDialog(false);

      setUserToDelete(null);

      // Update current list immediately

      setUsers(prev =>
        prev.filter(u => (u.userId || u.id) !== userId)
      );

      setTotalElements(prev => Math.max(0, prev - 1));

      // Fetch fresh server data

      if (users.length === 1 && currentPage > 1) {

        setCurrentPage(prev => prev - 1);

      } else {

        await fetchUsers(true);

      }

    } catch (err) {

      console.error("Failed to delete user:", err);

      showToast(
        err.response?.data?.message ||
        "Failed to delete user",
        "error"
      );

    } finally {

      setIsDeleting(false);

    }
  };

  // ========================================================
  // TOGGLE / APPROVE USER STATUS
  // ========================================================

  const handleToggleStatus = async (userId, currentStatus) => {

    const status = String(currentStatus || "").toUpperCase();

    if (status === "DELETED") {
      showToast("Deleted users cannot be activated or suspended.", "warning");
      return;
    }

    let action;

    if (status === "PENDING") {
      action = "approve";
    } else if (status === "ACTIVE") {
      action = "suspend";
    } else if (status === "SUSPENDED") {
      action = "activate";
    } else {
      showToast("Unknown user status. Cannot update.", "error");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this user?`
    );

    if (!confirmed) return;

    setActionLoading(prev => ({
      ...prev,
      [userId]: true
    }));

    try {

      // Existing backend endpoint retained.
      // Backend must support the requested status transition.

      await api.patch(
        `/api/v1/admin/users/${userId}/status`
      );

      // Fetch latest status directly from backend.
      // No browser page refresh required.

      await fetchUsers(true);

      showToast(
        `User ${action} request completed. Latest status fetched from server.`,
        "success"
      );

      // Refresh selected user details if modal is open

      if (selectedUser) {

        const latestUser = users.find(
          u => (u.userId || u.id) === userId
        );

        if (latestUser) {
          setSelectedUser(latestUser);
        }

      }

    } catch (err) {

      console.error("Failed to update user status:", err);

      showToast(
        err.response?.data?.message ||
        "Failed to update user status",
        "error"
      );

    } finally {

      setActionLoading(prev => ({
        ...prev,
        [userId]: false
      }));

    }
  };

  // ========================================================
  // REFRESH
  // ========================================================

  const handleRefresh = () => {

    setSearchTerm("");

    setDebouncedSearchTerm("");

    setRoleFilter("all");

    setStatusFilter("all");

    setCurrentPage(1);

    // Fetch effect will run after filter state updates.
    // Do not call fetchUsers here with stale filters.
  };

  // ========================================================
  // ITEMS PER PAGE
  // ========================================================

  const handleItemsPerPageChange = (e) => {

    setItemsPerPage(Number(e.target.value));

    setCurrentPage(1);
  };

  // ========================================================
  // PAGINATION
  // ========================================================

  const renderPagination = () => {

    if (totalPages <= 1) return null;

    const pages = [];

    const maxVisible = 5;

    let startPage = Math.max(
      1,
      currentPage - Math.floor(maxVisible / 2)
    );

    let endPage = Math.min(
      totalPages,
      startPage + maxVisible - 1
    );

    if (endPage - startPage < maxVisible - 1) {

      startPage = Math.max(
        1,
        endPage - maxVisible + 1
      );

    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    return (

      <div className="flex gap-2 items-center flex-wrap">

        <button
          onClick={() =>
            setCurrentPage(p => Math.max(1, p - 1))
          }
          disabled={currentPage === 1}
          className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
        >
          <FaChevronLeft size={14} />
        </button>

        {startPage > 1 && (

          <>
            <button
              onClick={() => setCurrentPage(1)}
              className="px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              1
            </button>

            {startPage > 2 && (
              <span className="text-gray-400">...</span>
            )}
          </>

        )}

        {pages.map(page => (

          <button
            key={page}
            onClick={() => setCurrentPage(page)}
            className={`px-3 py-1 rounded-lg ${
              currentPage === page
                ? "bg-blue-600 text-white"
                : "border border-gray-300 hover:bg-gray-50"
            }`}
          >
            {page}
          </button>

        ))}

        {endPage < totalPages && (

          <>
            {endPage < totalPages - 1 && (
              <span className="text-gray-400">...</span>
            )}

            <button
              onClick={() => setCurrentPage(totalPages)}
              className="px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              {totalPages}
            </button>
          </>

        )}

        <button
          onClick={() =>
            setCurrentPage(p => Math.min(totalPages, p + 1))
          }
          disabled={currentPage === totalPages}
          className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
        >
          <FaChevronRight size={14} />
        </button>

      </div>

    );
  };

  // ========================================================
  // ACCESS CONTROL
  // ========================================================

  if (!user || user.role !== "ADMIN") {

    return (

      <div className="min-h-screen flex items-center justify-center">

        <div className="text-center">

          <FaShieldAlt className="text-6xl text-red-500 mx-auto mb-4" />

          <h1 className="text-2xl font-bold text-gray-800 mb-2">
            Access Denied
          </h1>

          <p className="text-gray-600">
            You don't have permission to view this page.
          </p>

        </div>

      </div>

    );
  }

  // ========================================================
  // RENDER
  // ========================================================

  return (

    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">

      {/* TOAST */}

      {toast && (

        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />

      )}

      <div className="max-w-7xl mx-auto">

        {/* HEADER */}

        <div className="flex justify-between items-center mb-6 flex-wrap gap-4">

          <div>

            <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">

              <FaUserCog className="text-blue-600" />

              User Management

            </h1>

            <p className="text-gray-600 mt-1">
              Manage all users, providers, and admins on the platform
            </p>

          </div>

          <div className="flex gap-3 flex-wrap">

            <button
              onClick={() => navigate("/dashboard/admin/users/create")}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <FaPlus />
              Add User
            </button>

            <button
              onClick={() => fetchUsers()}
              disabled={loading}
              className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <FaSync className={loading ? "animate-spin" : ""} />
              Refresh
            </button>

          </div>

        </div>

        {/* STATS CARDS */}

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-4 mb-6">

          {/* TOTAL */}

          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">

            <p className="text-sm text-gray-600 mb-1">
              Total Users
            </p>

            <p className="text-2xl font-bold text-gray-800">
              {stats.total}
            </p>

          </div>

          {/* ACTIVE */}

          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">

            <p className="text-sm text-gray-600 mb-1">
              Active
            </p>

            <p className="text-2xl font-bold text-green-600">
              {stats.active}
            </p>

          </div>

          {/* PENDING */}

          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">

            <p className="text-sm text-gray-600 mb-1">
              Pending
            </p>

            <p className="text-2xl font-bold text-yellow-600">
              {stats.pending}
            </p>

          </div>

          {/* SUSPENDED */}

          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">

            <p className="text-sm text-gray-600 mb-1">
              Suspended
            </p>

            <p className="text-2xl font-bold text-red-600">
              {stats.suspended}
            </p>

          </div>

          {/* DELETED */}

          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">

            <p className="text-sm text-gray-600 mb-1">
              Deleted
            </p>

            <p className="text-2xl font-bold text-gray-600">
              {stats.deleted}
            </p>

          </div>

          {/* PROVIDERS */}

          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">

            <p className="text-sm text-gray-600 mb-1">
              Providers
            </p>

            <p className="text-2xl font-bold text-blue-600">
              {stats.providers}
            </p>

          </div>

          {/* CUSTOMERS */}

          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">

            <p className="text-sm text-gray-600 mb-1">
              Customers
            </p>

            <p className="text-2xl font-bold text-green-600">
              {stats.customers}
            </p>

          </div>

          {/* ADMINS */}

          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">

            <p className="text-sm text-gray-600 mb-1">
              Admins
            </p>

            <p className="text-2xl font-bold text-purple-600">
              {stats.admins}
            </p>

          </div>

        </div>

        {/* FILTERS */}

        <div className="bg-white rounded-xl p-4 mb-6 shadow-sm border border-gray-200">

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">

            {/* SEARCH */}

            <div className="relative md:col-span-2">

              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />

              <input
                type="text"
                placeholder="Search by name, email, phone, or ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

            </div>

            {/* ROLE FILTER */}

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >

              <option value="all">All Roles</option>

              <option value="CUSTOMER">Customers</option>

              <option value="PROVIDER">Providers</option>

              <option value="ADMIN">Admins</option>

            </select>

            {/* STATUS FILTER */}

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >

              <option value="all">All Status</option>

              {VALID_STATUSES.map(status => (

                <option key={status} value={status}>
                  {status}
                </option>

              ))}

            </select>

            {/* ITEMS PER PAGE */}

            <select
              value={itemsPerPage}
              onChange={handleItemsPerPageChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >

              {ITEMS_PER_PAGE_OPTIONS.map(opt => (

                <option key={opt} value={opt}>
                  {opt} per page
                </option>

              ))}

            </select>

          </div>

          {hasFilters && (

            <div className="mt-3 text-sm text-gray-600 flex items-center gap-2 flex-wrap">

              <FaFilter className="text-gray-400" />

              Showing {users.length} of {totalElements} users

              <button
                onClick={handleRefresh}
                className="text-blue-600 hover:underline ml-2"
              >
                Clear all filters
              </button>

            </div>

          )}

        </div>

        {/* ERROR MESSAGE */}

        {error && (

          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>

        )}

        {/* USERS TABLE */}

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">

          {loading ? (

            <div className="p-6">
              <LoadingSkeleton />
            </div>

          ) : users.length === 0 ? (

            <EmptyState
              onRefresh={() => fetchUsers()}
              hasFilters={hasFilters}
            />

          ) : (

            <>

              <div className="overflow-x-auto">

                <table className="w-full">

                  <thead className="bg-gray-50">

                    <tr>

                      <th
                        className="px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100"
                        onClick={() => handleSort("userId")}
                      >
                        ID{" "}
                        {sortConfig.key === "userId" &&
                          (sortConfig.direction === "asc" ? "↑" : "↓")}
                      </th>

                      <th
                        className="px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100"
                        onClick={() => handleSort("name")}
                      >
                        Name{" "}
                        {sortConfig.key === "name" &&
                          (sortConfig.direction === "asc" ? "↑" : "↓")}
                      </th>

                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                        Contact
                      </th>

                      <th
                        className="px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100"
                        onClick={() => handleSort("role")}
                      >
                        Role{" "}
                        {sortConfig.key === "role" &&
                          (sortConfig.direction === "asc" ? "↑" : "↓")}
                      </th>

                      <th
                        className="px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100"
                        onClick={() => handleSort("status")}
                      >
                        Status{" "}
                        {sortConfig.key === "status" &&
                          (sortConfig.direction === "asc" ? "↑" : "↓")}
                      </th>

                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                        Bookings
                      </th>

                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">
                        Actions
                      </th>

                    </tr>

                  </thead>

                  <tbody className="divide-y divide-gray-200">

                    {users.map((u) => {

                      const userId = u.userId || u.id;

                      const status = getUserStatus(u);

                      const isLoading = Boolean(actionLoading[userId]);

                      const canChangeStatus =
                        VALID_STATUSES.includes(status) &&
                        status !== "DELETED";

                      const statusActionLabel =
                        status === "PENDING"
                          ? "Approve User"
                          : status === "ACTIVE"
                          ? "Suspend User"
                          : status === "SUSPENDED"
                          ? "Activate User"
                          : "Status unavailable";

                      return (

                        <tr
                          key={userId}
                          className="hover:bg-gray-50 transition-colors"
                        >

                          {/* USER ID */}

                          <td className="px-4 py-3 text-sm text-gray-700 font-mono">
                            #{userId}
                          </td>

                          {/* NAME */}

                          <td className="px-4 py-3">

                            <div className="flex items-center gap-3">

                              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">

                                <span className="text-sm font-bold text-blue-600">

                                  {u.name?.charAt(0) ||
                                    u.fullName?.charAt(0) ||
                                    u.email?.charAt(0) ||
                                    "U"}

                                </span>

                              </div>

                              <div>

                                <p className="font-medium text-gray-800">
                                  {u.name || u.fullName || "N/A"}
                                </p>

                                <p className="text-xs text-gray-500">
                                  {u.email}
                                </p>

                              </div>

                            </div>

                          </td>

                          {/* CONTACT */}

                          <td className="px-4 py-3">

                            <div className="space-y-1">

                              {(u.phone || u.phoneNumber) && (

                                <p className="text-sm text-gray-600 flex items-center gap-2">

                                  <FaPhone className="text-gray-400 text-xs" />

                                  {u.phone || u.phoneNumber}

                                </p>

                              )}

                              {u.email && (

                                <p className="text-sm text-gray-600 flex items-center gap-2">

                                  <FaEnvelope className="text-gray-400 text-xs" />

                                  {u.email}

                                </p>

                              )}

                            </div>

                          </td>

                          {/* ROLE */}

                          <td className="px-4 py-3">

                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium ${
                                u.role === "ADMIN"
                                  ? "bg-purple-100 text-purple-700"
                                  : u.role === "PROVIDER"
                                  ? "bg-green-100 text-green-700"
                                  : "bg-blue-100 text-blue-700"
                              }`}
                            >
                              {u.role || "CUSTOMER"}
                            </span>

                          </td>

                          {/* STATUS */}

                          <td className="px-4 py-3">

                            <StatusBadge status={status} />

                          </td>

                          {/* BOOKINGS */}

                          <td className="px-4 py-3 text-sm text-gray-700">
                            {u.bookingCount || 0}
                          </td>

                          {/* ACTIONS */}

                          <td className="px-4 py-3">

                            <div className="flex items-center justify-center gap-1">

                              {/* VIEW */}

                              <button
                                onClick={() => handleView(u)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="View Details"
                              >
                                <FaEye size={16} />
                              </button>

                              {/* EDIT */}

                              <button
                                onClick={() => handleEdit(userId)}
                                className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors"
                                title="Edit User"
                              >
                                <FaEdit size={16} />
                              </button>

                              {/* APPROVE / SUSPEND / ACTIVATE */}

                              <button
                                onClick={() =>
                                  handleToggleStatus(userId, status)
                                }
                                disabled={isLoading || !canChangeStatus}
                                className={`p-2 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                  status === "ACTIVE"
                                    ? "text-orange-600 hover:bg-orange-50"
                                    : status === "PENDING"
                                    ? "text-green-600 hover:bg-green-50"
                                    : "text-green-600 hover:bg-green-50"
                                }`}
                                title={statusActionLabel}
                              >

                                {isLoading ? (

                                  <FaSpinner
                                    className="animate-spin"
                                    size={16}
                                  />

                                ) : status === "ACTIVE" ? (

                                  <FaUserTimes size={16} />

                                ) : (

                                  <FaUserCheck size={16} />

                                )}

                              </button>

                              {/* DELETE */}

                              <button
                                onClick={() => {
                                  setUserToDelete(u);
                                  setShowDeleteDialog(true);
                                }}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Delete User"
                              >
                                <FaTrash size={16} />
                              </button>

                            </div>

                          </td>

                        </tr>

                      );

                    })}

                  </tbody>

                </table>

              </div>

              {/* PAGINATION */}

              <div className="px-4 py-3 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">

                <p className="text-sm text-gray-600">

                  Showing{" "}

                  {Math.min(
                    (currentPage - 1) * itemsPerPage + 1,
                    totalElements
                  )}

                  {" "}to{" "}

                  {Math.min(
                    currentPage * itemsPerPage,
                    totalElements
                  )}

                  {" "}of{" "}

                  {totalElements} users

                </p>

                {renderPagination()}

              </div>

            </>

          )}

        </div>

      </div>

      {/* USER DETAILS MODAL */}

      <UserDetailsModal
        isOpen={showDetails}
        onClose={() => {
          setShowDetails(false);
          setSelectedUser(null);
        }}
        user={selectedUser}
      />

      {/* DELETE CONFIRM DIALOG */}

      <DeleteConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => {
          setShowDeleteDialog(false);
          setUserToDelete(null);
        }}
        onConfirm={handleDelete}
        isDeleting={isDeleting}
        userName={
          userToDelete?.name ||
          userToDelete?.fullName ||
          userToDelete?.email ||
          "this user"
        }
      />

    </div>

  );
};

export default UserList;
