import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/api";
import { useAuth } from "../../contexts/AuthContext";
import {
  FaEdit, FaTrash, FaEye, FaUserCheck, FaUserTimes, FaSearch, FaFilter,
  FaSync, FaPlus, FaEnvelope, FaPhone, FaCalendarAlt, FaShieldAlt,
  FaUserCog, FaSpinner, FaChevronLeft, FaChevronRight, FaCheckCircle, FaTimesCircle
} from "react-icons/fa";

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100];
const VALID_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "DELETED"];

const getStatusStyle = (status) => {
  switch (String(status || "").toUpperCase()) {
    case "PENDING": return "bg-yellow-100 text-yellow-800";
    case "ACTIVE": return "bg-green-100 text-green-800";
    case "SUSPENDED": return "bg-red-100 text-red-800";
    default: return "bg-gray-100 text-gray-700";
  }
};

const getUserStatus = (user) => String(user?.status || "UNKNOWN").toUpperCase();
const getUserId = (user) => user?.userId || user?.id;
const isPendingProvider = (user) => user?.role === "PROVIDER" && getUserStatus(user) === "PENDING";

const StatusBadge = ({ status }) => (
  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusStyle(status)}`}>
    {status || "UNKNOWN"}
  </span>
);

const Toast = ({ message, type, onClose }) => {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  const bgColor =
    type === "success" ? "bg-green-50 border-green-200 text-green-800" :
    type === "error" ? "bg-red-50 border-red-200 text-red-800" :
    type === "warning" ? "bg-yellow-50 border-yellow-200 text-yellow-800" :
    "bg-blue-50 border-blue-200 text-blue-800";

  return (
    <div className={`fixed top-4 right-4 z-50 px-6 py-4 rounded-lg border shadow-lg ${bgColor} max-w-md`}>
      <div className="flex items-center gap-3">
        {type === "success" && <FaCheckCircle className="text-green-500" />}
        {type === "error" && <FaTimesCircle className="text-red-500" />}
        <span className="flex-1">{message}</span>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
      </div>
    </div>
  );
};

const LoadingSkeleton = () => (
  <div className="space-y-3">
    {[1, 2, 3, 4, 5].map((i) => (
      <div key={i} className="animate-pulse"><div className="h-16 bg-gray-200 rounded-lg" /></div>
    ))}
  </div>
);

const EmptyState = ({ onRefresh, hasFilters }) => (
  <div className="text-center py-12">
    <div className="bg-gray-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
      <FaUserTimes className="text-gray-400 text-3xl" />
    </div>
    <h3 className="text-lg font-semibold text-gray-700 mb-2">No Users Found</h3>
    <p className="text-gray-500 mb-4">{hasFilters ? "No users match your current filters." : "No users have been registered yet."}</p>
    <button onClick={onRefresh} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
      <FaSync className="inline mr-2" />Refresh
    </button>
  </div>
);

const ConfirmDialog = ({ isOpen, onClose, onConfirm, title, message, confirmLabel, isWorking }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
        <h3 className="text-xl font-bold text-gray-800 mb-2">{title}</h3>
        <p className="text-gray-600 mb-6">{message}</p>
        <div className="flex gap-3">
          <button onClick={onClose} disabled={isWorking} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50">Cancel</button>
          <button onClick={onConfirm} disabled={isWorking} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2">
            {isWorking && <FaSpinner className="animate-spin" />}
            {isWorking ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

const UserDetailsModal = ({ isOpen, onClose, user, onApprove, onReject, actionLoading }) => {
  if (!isOpen || !user) return null;
  const roleStyles = {
    ADMIN: "bg-purple-100 text-purple-700",
    PROVIDER: "bg-green-100 text-green-700",
    CUSTOMER: "bg-blue-100 text-blue-700"
  };
  const pendingProvider = isPendingProvider(user);
  const userId = getUserId(user);
  const isLoading = Boolean(actionLoading[userId]);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl max-h- overflow-y-auto">
        <div className="flex justify-between items-start mb-6">
          <h3 className="text-xl font-bold text-gray-800">User Details</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">✕</button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2 flex items-center gap-4 pb-4 border-b">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-2xl font-bold text-blue-600">
                {user.name?.charAt(0) || user.fullName?.charAt(0) || user.email?.charAt(0) || "U"}
              </span>
            </div>
            <div>
              <h4 className="text-lg font-semibold">{user.name || user.fullName || "N/A"}</h4>
              <p className="text-gray-600">{user.email}</p>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-gray-500">User ID</p>
            <p className="font-medium font-mono text-sm">{userId}</p>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-gray-500">Role</p>
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${roleStyles[user.role] || "bg-gray-100 text-gray-700"}`}>{user.role || "CUSTOMER"}</span>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-gray-500">Phone</p>
            <p className="font-medium flex items-center gap-2"><FaPhone className="text-gray-400 text-sm" />{user.phone || user.phoneNumber || "N/A"}</p>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-gray-500">Status</p>
            <StatusBadge status={getUserStatus(user)} />
          </div>
          <div className="space-y-1">
            <p className="text-sm text-gray-500">Joined</p>
            <p className="font-medium flex items-center gap-2">
              <FaCalendarAlt className="text-gray-400 text-sm" />
              {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "N/A"}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-gray-500">Bookings</p>
            <p className="font-medium">{user.bookingCount || 0}</p>
          </div>
          {user.role === "PROVIDER" && (
            <>
              <div className="space-y-1"><p className="text-sm text-gray-500">Service Type</p><p className="font-medium">{user.serviceType || user.serviceTypeDisplay || "N/A"}</p></div>
              <div className="space-y-1"><p className="text-sm text-gray-500">Experience</p><p className="font-medium">{user.experienceYears || 0} years</p></div>
              <div className="space-y-1"><p className="text-sm text-gray-500">Rating</p><p className="font-medium">{user.rating || 0} ⭐</p></div>
              <div className="space-y-1"><p className="text-sm text-gray-500">Strikes</p><p className="font-medium">{user.strikes || 0}</p></div>
            </>
          )}
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t flex-wrap">
          <button onClick={onClose} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">Close</button>
          {pendingProvider && (
            <>
              <button onClick={() => onReject(user)} disabled={isLoading} className="px-4 py-2 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-50">Reject</button>
              <button onClick={() => onApprove(userId, getUserStatus(user))} disabled={isLoading} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2">
                {isLoading ? <FaSpinner className="animate-spin" /> : <FaUserCheck />}Approve Provider
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const UserList = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedUser, setSelectedUser] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [sortConfig, setSortConfig] = useState({ key: "createdAt", direction: "desc" });
  const [toast, setToast] = useState(null);
  const [actionLoading, setActionLoading] = useState({});
  const requestIdRef = useRef(0);

  const hasFilters = searchTerm !== "" || roleFilter !== "all" || statusFilter !== "all";

  const stats = useMemo(() => ({
    total: totalElements,
    active: users.filter((u) => getUserStatus(u) === "ACTIVE").length,
    pending: users.filter((u) => getUserStatus(u) === "PENDING").length,
    suspended: users.filter((u) => getUserStatus(u) === "SUSPENDED").length,
    deleted: users.filter((u) => getUserStatus(u) === "DELETED").length,
    providers: users.filter((u) => u.role === "PROVIDER").length,
    customers: users.filter((u) => u.role === "CUSTOMER").length,
    admins: users.filter((u) => u.role === "ADMIN").length
  }), [users, totalElements]);

  const showToast = useCallback((message, type = "success") => setToast({ message, type }), []);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchUsers = useCallback(async (silent = false) => {
    if (!user || user.role !== "ADMIN") {
      setLoading(false);
      return [];
    }
    const requestId = ++requestIdRef.current;
    if (!silent) setLoading(true);
    setError("");
    try {
      const params = {
        page: currentPage - 1,
        size: itemsPerPage,
        sortBy: sortConfig.key,
        sortDir: sortConfig.direction
      };
      if (debouncedSearchTerm.trim()) params.search = debouncedSearchTerm.trim();
      if (roleFilter !== "all") params.role = roleFilter;
      if (statusFilter !== "all") params.status = statusFilter;

      const response = await api.get("/api/v1/admin/users", { params });
      const responseData = response.data?.data ?? response.data;
      const usersData = Array.isArray(responseData) ? responseData :
        Array.isArray(responseData?.content) ? responseData.content :
        Array.isArray(responseData?.users) ? responseData.users : [];
      const total = responseData?.totalElements ?? responseData?.total ?? usersData.length;
      const pages = responseData?.totalPages ?? Math.ceil(total / itemsPerPage);

      if (requestId !== requestIdRef.current) return [];
      setUsers(usersData);
      setTotalElements(Number(total));
      setTotalPages(Number(pages));
      return usersData;
    } catch (err) {
      if (requestId !== requestIdRef.current) return [];
      const errorMsg = err.response?.status === 403
        ? "Access denied. Admin privileges required."
        : err.response?.data?.message || "Failed to fetch users";
      setError(errorMsg);
      showToast(errorMsg, "error");
      return [];
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [user, currentPage, itemsPerPage, sortConfig, debouncedSearchTerm, roleFilter, statusFilter, showToast]);

  useEffect(() => {
    fetchUsers();
    return () => { requestIdRef.current++; };
  }, [fetchUsers]);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc"
    }));
    setCurrentPage(1);
  };

  const handleView = (selected) => {
    setSelectedUser(selected);
    setShowDetails(true);
  };

  const handleEdit = (userId) => navigate(`/dashboard/admin/users/edit/${userId}`);

  const handleDelete = async () => {
    if (!confirmState?.user) return;
    const targetUser = confirmState.user;
    const userId = getUserId(targetUser);
    const wasLastOnPage = users.length === 1;
    setIsDeleting(true);
    try {
      await api.delete(`/api/v1/admin/users/${userId}`);
      showToast(confirmState.type === "reject" ? "Provider rejected successfully" : "User deleted successfully", "success");
      setConfirmState(null);
      setShowDetails(false);
      setSelectedUser(null);
      if (wasLastOnPage && currentPage > 1) {
        setCurrentPage((prev) => prev - 1);
      } else {
        await fetchUsers(true);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to delete user", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleStatus = async (userId, currentStatus) => {
    const status = String(currentStatus || "").toUpperCase();
    if (status === "DELETED") {
      showToast("Deleted users cannot be activated or suspended.", "warning");
      return;
    }
    const action = status === "PENDING" ? "approve" :
      status === "ACTIVE" ? "suspend" :
      status === "SUSPENDED" ? "activate" : null;
    if (!action) {
      showToast("Unknown user status. Cannot update.", "error");
      return;
    }
    if (!window.confirm(`Are you sure you want to ${action} this user?`)) return;

    setActionLoading((prev) => ({ ...prev, [userId]: true }));
    try {
      await api.patch(`/api/v1/admin/users/${userId}/status`);
      const latestUsers = await fetchUsers(true);
      const latestUser = latestUsers.find((u) => getUserId(u) === userId);
      if (latestUser) setSelectedUser(latestUser);
      showToast(`User ${action} request completed. Latest status fetched from server.`, "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update user status", "error");
    } finally {
      setActionLoading((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const handleClearFilters = () => {
    const alreadyClear = !hasFilters && currentPage === 1;
    setSearchTerm("");
    setDebouncedSearchTerm("");
    setRoleFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
    if (alreadyClear) fetchUsers();
  };

  const handleItemsPerPageChange = (e) => {
    setItemsPerPage(Number(e.target.value));
    setCurrentPage(1);
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;
    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    const endPage = Math.min(totalPages, startPage + maxVisible - 1);
    if (endPage - startPage < maxVisible - 1) startPage = Math.max(1, endPage - maxVisible + 1);
    const pages = [];
    for (let i = startPage; i <= endPage; i++) pages.push(i);

    return (
      <div className="flex gap-2 items-center flex-wrap">
        <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 hover:bg-gray-50">
          <FaChevronLeft size={14} />
        </button>
        {startPage > 1 && (
          <>
            <button onClick={() => setCurrentPage(1)} className="px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50">1</button>
            {startPage > 2 && <span className="text-gray-400">...</span>}
          </>
        )}
        {pages.map((page) => (
          <button key={page} onClick={() => setCurrentPage(page)} className={`px-3 py-1 rounded-lg ${currentPage === page ? "bg-blue-600 text-white" : "border border-gray-300 hover:bg-gray-50"}`}>{page}</button>
        ))}
        {endPage < totalPages && (
          <>
            {endPage < totalPages - 1 && <span className="text-gray-400">...</span>}
            <button onClick={() => setCurrentPage(totalPages)} className="px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50">{totalPages}</button>
          </>
        )}
        <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 hover:bg-gray-50">
          <FaChevronRight size={14} />
        </button>
      </div>
    );
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <FaSpinner className="animate-spin text-4xl text-blue-600" />
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <FaShieldAlt className="text-6xl text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Access Denied</h1>
          <p className="text-gray-600">You don't have permission to view this page.</p>
        </div>
      </div>
    );
  }

  const statCards = [
    { label: "Total Users", value: stats.total, className: "text-gray-800" },
    { label: "Active (page)", value: stats.active, className: "text-green-600" },
    { label: "Pending (page)", value: stats.pending, className: "text-yellow-600" },
    { label: "Suspended (page)", value: stats.suspended, className: "text-red-600" },
    { label: "Deleted (page)", value: stats.deleted, className: "text-gray-600" },
    { label: "Providers (page)", value: stats.providers, className: "text-blue-600" },
    { label: "Customers (page)", value: stats.customers, className: "text-green-600" },
    { label: "Admins (page)", value: stats.admins, className: "text-purple-600" }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
              <FaUserCog className="text-blue-600" />User Management
            </h1>
            <p className="text-gray-600 mt-1">Manage all users, providers, and admins on the platform</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <button onClick={() => navigate("/dashboard/admin/users/create")} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2">
              <FaPlus />Add User
            </button>
            <button onClick={() => fetchUsers()} disabled={loading} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50">
              <FaSync className={loading ? "animate-spin" : ""} />Refresh
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {statCards.map((card) => (
            <div key={card.label} className="bg-white rounded-xl p-4 shadow-sm border border-gray-200">
              <p className="text-sm text-gray-600 mb-1">{card.label}</p>
              <p className={`text-2xl font-bold ${card.className}`}>{card.value}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl p-4 mb-6 shadow-sm border border-gray-200">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="relative md:col-span-2">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" placeholder="Search by name, email, phone, or ID..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setCurrentPage(1); }} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">All Roles</option>
              <option value="CUSTOMER">Customers</option>
              <option value="PROVIDER">Providers</option>
              <option value="ADMIN">Admins</option>
            </select>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">All Status</option>
              {VALID_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <select value={itemsPerPage} onChange={handleItemsPerPageChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              {ITEMS_PER_PAGE_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt} per page</option>)}
            </select>
          </div>
          {hasFilters && (
            <div className="mt-3 text-sm text-gray-600 flex items-center gap-2 flex-wrap">
              <FaFilter className="text-gray-400" />
              Showing {users.length} of {totalElements} users
              <button onClick={handleClearFilters} className="text-blue-600 hover:underline ml-2">Clear all filters</button>
            </div>
          )}
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">{error}</div>}

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-6"><LoadingSkeleton /></div>
          ) : users.length === 0 ? (
            <EmptyState onRefresh={() => fetchUsers()} hasFilters={hasFilters} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("userId")}>ID {sortConfig.key === "userId" && (sortConfig.direction === "asc" ? "↑" : "↓")}</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("name")}>Name {sortConfig.key === "name" && (sortConfig.direction === "asc" ? "↑" : "↓")}</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Contact</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("role")}>Role {sortConfig.key === "role" && (sortConfig.direction === "asc" ? "↑" : "↓")}</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100" onClick={() => handleSort("status")}>Status {sortConfig.key === "status" && (sortConfig.direction === "asc" ? "↑" : "↓")}</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Bookings</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {users.map((u) => {
                      const userId = getUserId(u);
                      const status = getUserStatus(u);
                      const isLoading = Boolean(actionLoading[userId]);
                      const canChangeStatus = VALID_STATUSES.includes(status) && status !== "DELETED";
                      const pendingProvider = isPendingProvider(u);
                      const statusActionLabel = status === "PENDING" ? "Approve User" : status === "ACTIVE" ? "Suspend User" : status === "SUSPENDED" ? "Activate User" : "Status unavailable";
                      return (
                        <tr key={userId} className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm text-gray-700 font-mono">#{userId}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                                <span className="text-sm font-bold text-blue-600">{u.name?.charAt(0) || u.fullName?.charAt(0) || u.email?.charAt(0) || "U"}</span>
                              </div>
                              <div>
                                <p className="font-medium text-gray-800">{u.name || u.fullName || "N/A"}</p>
                                <p className="text-xs text-gray-500">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="space-y-1">
                              {(u.phone || u.phoneNumber) && (
                                <p className="text-sm text-gray-600 flex items-center gap-2"><FaPhone className="text-gray-400 text-xs" />{u.phone || u.phoneNumber}</p>
                              )}
                              {u.email && (
                                <p className="text-sm text-gray-600 flex items-center gap-2"><FaEnvelope className="text-gray-400 text-xs" />{u.email}</p>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${u.role === "ADMIN" ? "bg-purple-100 text-purple-700" : u.role === "PROVIDER" ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"}`}>{u.role || "CUSTOMER"}</span>
                          </td>
                          <td className="px-4 py-3"><StatusBadge status={status} /></td>
                          <td className="px-4 py-3 text-sm text-gray-700">{u.bookingCount || 0}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1 flex-wrap">
                              {pendingProvider && (
                                <>
                                  <button onClick={() => handleToggleStatus(userId, status)} disabled={isLoading} className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-1">
                                    {isLoading ? <FaSpinner className="animate-spin" size={14} /> : <FaUserCheck size={14} />}Approve
                                  </button>
                                  <button onClick={() => setConfirmState({ type: "reject", user: u })} disabled={isLoading} className="px-3 py-1.5 border border-red-300 text-red-700 text-sm rounded-lg hover:bg-red-50 disabled:opacity-50">Reject</button>
                                </>
                              )}
                              <button onClick={() => handleView(u)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg" title="View Details"><FaEye size={16} /></button>
                              <button onClick={() => handleEdit(userId)} className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg" title="Edit User"><FaEdit size={16} /></button>
                              {!pendingProvider && (
                                <button onClick={() => handleToggleStatus(userId, status)} disabled={isLoading || !canChangeStatus} className={`p-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed ${status === "ACTIVE" ? "text-orange-600 hover:bg-orange-50" : "text-green-600 hover:bg-green-50"}`} title={statusActionLabel}>
                                  {isLoading ? <FaSpinner className="animate-spin" size={16} /> : status === "ACTIVE" ? <FaUserTimes size={16} /> : <FaUserCheck size={16} />}
                                </button>
                              )}
                              <button onClick={() => setConfirmState({ type: "delete", user: u })} className="p-2 text-red-600 hover:bg-red-50 rounded-lg" title="Delete User"><FaTrash size={16} /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-sm text-gray-600">
                  Showing {totalElements === 0 ? 0 : Math.min((currentPage - 1) * itemsPerPage + 1, totalElements)} to {Math.min(currentPage * itemsPerPage, totalElements)} of {totalElements} users
                </p>
                {renderPagination()}
              </div>
            </>
          )}
        </div>
      </div>

      <UserDetailsModal
        isOpen={showDetails}
        onClose={() => { setShowDetails(false); setSelectedUser(null); }}
        user={selectedUser}
        onApprove={handleToggleStatus}
        onReject={(targetUser) => setConfirmState({ type: "reject", user: targetUser })}
        actionLoading={actionLoading}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={handleDelete}
        isWorking={isDeleting}
        title={confirmState?.type === "reject" ? "Reject Provider" : "Confirm Delete"}
        confirmLabel={confirmState?.type === "reject" ? "Reject" : "Delete"}
        message={`Are you sure you want to ${confirmState?.type === "reject" ? "reject" : "delete"} ${confirmState?.user?.name || confirmState?.user?.fullName || confirmState?.user?.email || "this user"}? This action cannot be undone and will remove all associated data.`}
      />
    </div>
  );
};

export default UserList;