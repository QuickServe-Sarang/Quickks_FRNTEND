
// src/pages/Admin/ComplaintsPage.jsx

import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";

import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  IconButton,
  Button,
  TextField,
  InputAdornment,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  CircularProgress,
  Tooltip,
  Avatar,
  Stack,
  FormControl,
  InputLabel,
  Select,
  Grid,
  Card,
  CardContent,
  LinearProgress,
  Divider,
  Alert,
} from "@mui/material";

import {
  Search,
  FilterList,
  Refresh,
  MoreVert,
  CheckCircle,
  Pending,
  Visibility,
  Download,
  Email,
  Phone,
  Person,
  Category,
  Message,
  Close,
  DoneAll,
  AssignmentLate,
  ReportProblem,
} from "@mui/icons-material";

import { format } from "date-fns";

import { useNotifications } from "../../contexts/NotificationContext";
import api from "../../api/api";

// ==========================================================
// CONSTANTS
// ==========================================================

const COMPLAINT_STATUS = {
  PENDING: {
    label: "Pending",
    color: "warning",
    icon: Pending,
    bgColor: "#fef3c7",
    textColor: "#92400e",
  },

  IN_REVIEW: {
    label: "In Review",
    color: "info",
    icon: Visibility,
    bgColor: "#dbeafe",
    textColor: "#1e40af",
  },

  RESOLVED: {
    label: "Resolved",
    color: "success",
    icon: CheckCircle,
    bgColor: "#d1fae5",
    textColor: "#065f46",
  },

  CLOSED: {
    label: "Closed",
    color: "default",
    icon: DoneAll,
    bgColor: "#f3f4f6",
    textColor: "#374151",
  },

  ESCALATED: {
    label: "Escalated",
    color: "error",
    icon: AssignmentLate,
    bgColor: "#fee2e2",
    textColor: "#991b1b",
  },
};

const STATUS_OPTIONS = [
  "PENDING",
  "IN_REVIEW",
  "RESOLVED",
  "CLOSED",
  "ESCALATED",
];

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100];

const DEBOUNCE_DELAY = 500;

// ==========================================================
// HELPER FUNCTIONS
// ==========================================================

const formatDate = (dateString) => {
  if (!dateString) return "N/A";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  try {
    return format(date, "MMM dd, yyyy 'at' h:mm a");
  } catch {
    return "N/A";
  }
};

const getComplaintId = (complaint) => {
  return complaint?.complaintId || complaint?.id || "";
};

const getStatusChip = (status) => {
  const config = COMPLAINT_STATUS[status];

  if (!config) {
    return (
      <Chip
        label={status || "Unknown"}
        size="small"
        variant="outlined"
      />
    );
  }

  const Icon = config.icon;

  return (
    <Chip
      icon={<Icon />}
      label={config.label}
      size="small"
      sx={{
        bgcolor: config.bgColor,
        color: config.textColor,
        fontWeight: 600,
        "& .MuiChip-icon": {
          color: config.textColor,
        },
      }}
    />
  );
};

// Supports Spring Page response, raw arrays,
// and common wrapped API response formats.
const normalizeComplaintsResponse = (responseData, page, size) => {
  const data = responseData?.data ?? responseData;

  const content = Array.isArray(data)
    ? data
    : Array.isArray(data?.content)
      ? data.content
      : [];

  return {
    content,
    totalPages: data?.totalPages ?? 0,
    totalElements: data?.totalElements ?? content.length,
    number: data?.number ?? page,
    size: data?.size ?? size,
  };
};

// ==========================================================
// COMPLAINT DETAILS MODAL
// ==========================================================

const ComplaintDetailsModal = ({
  complaint,
  onClose,
  onResolve,
  updating,
}) => {
  const [resolutionMessage, setResolutionMessage] = useState("");
  const [showResolveDialog, setShowResolveDialog] = useState(false);

  if (!complaint) return null;

  const complaintId = getComplaintId(complaint);

  const handleResolve = async () => {
    if (!resolutionMessage.trim()) {
      return;
    }

    const success = await onResolve(
      complaintId,
      resolutionMessage.trim()
    );

    if (success) {
      setShowResolveDialog(false);
      setResolutionMessage("");
    }
  };

  return (
    <>
      <Dialog
        open={true}
        onClose={updating ? undefined : onClose}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box
            display="flex"
            justifyContent="space-between"
            alignItems="center"
          >
            <Typography variant="h6">
              Complaint Details
            </Typography>

            <IconButton onClick={onClose} disabled={updating}>
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>

        <DialogContent dividers>
          <Grid container spacing={3}>
            {/* Complaint Header */}

            <Grid item xs={12}>
              <Box
                display="flex"
                justifyContent="space-between"
                alignItems="flex-start"
                flexWrap="wrap"
                gap={2}
              >
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Complaint ID
                  </Typography>

                  <Typography variant="body1" fontWeight="bold">
                    #{String(complaintId).slice(-8).toUpperCase()}
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Status
                  </Typography>

                  <Box mt={1}>
                    {getStatusChip(complaint.status)}
                  </Box>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Created
                  </Typography>

                  <Typography variant="body2">
                    {formatDate(complaint.createdAt)}
                  </Typography>
                </Box>
              </Box>
            </Grid>

            <Grid item xs={12}>
              <Divider />
            </Grid>

            {/* Customer Information */}

            <Grid item xs={12} md={6}>
              <Typography
                variant="subtitle2"
                color="primary"
                gutterBottom
              >
                Customer Information
              </Typography>

              <Stack spacing={1}>
                <Box display="flex" alignItems="center" gap={1}>
                  <Person fontSize="small" color="action" />

                  <Typography variant="body2">
                    {complaint.userName || "N/A"}
                  </Typography>
                </Box>

                <Box display="flex" alignItems="center" gap={1}>
                  <Email fontSize="small" color="action" />

                  <Typography variant="body2">
                    {complaint.userEmail || "N/A"}
                  </Typography>
                </Box>

                <Box display="flex" alignItems="center" gap={1}>
                  <Phone fontSize="small" color="action" />

                  <Typography variant="body2">
                    {complaint.userPhone || "N/A"}
                  </Typography>
                </Box>
              </Stack>
            </Grid>

            {/* Provider Information */}

            {complaint.providerName && (
              <Grid item xs={12} md={6}>
                <Typography
                  variant="subtitle2"
                  color="primary"
                  gutterBottom
                >
                  Provider Information
                </Typography>

                <Stack spacing={1}>
                  <Box display="flex" alignItems="center" gap={1}>
                    <Person fontSize="small" color="action" />

                    <Typography variant="body2">
                      {complaint.providerName}
                    </Typography>
                  </Box>

                  {complaint.providerEmail && (
                    <Box display="flex" alignItems="center" gap={1}>
                      <Email fontSize="small" color="action" />

                      <Typography variant="body2">
                        {complaint.providerEmail}
                      </Typography>
                    </Box>
                  )}
                </Stack>
              </Grid>
            )}

            {/* Complaint Details */}

            <Grid item xs={12}>
              <Typography
                variant="subtitle2"
                color="primary"
                gutterBottom
              >
                Complaint Details
              </Typography>

              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  bgcolor: "grey.50",
                }}
              >
                <Stack spacing={2}>
                  <Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                    >
                      Category
                    </Typography>

                    <Box
                      display="flex"
                      alignItems="center"
                      gap={1}
                      mt={0.5}
                    >
                      <Category fontSize="small" color="action" />

                      <Typography variant="body2">
                        {complaint.category || "General"}
                      </Typography>
                    </Box>
                  </Box>

                  <Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                    >
                      Description
                    </Typography>

                    <Typography
                      variant="body2"
                      sx={{
                        mt: 0.5,
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {complaint.description ||
                        "No description provided"}
                    </Typography>
                  </Box>

                  {complaint.bookingId && (
                    <Box>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                      >
                        Related Booking
                      </Typography>

                      <Typography variant="body2">
                        #{complaint.bookingId}
                      </Typography>
                    </Box>
                  )}
                </Stack>
              </Paper>
            </Grid>

            {/* Resolution Information */}

            {complaint.resolutionMessage && (
              <Grid item xs={12}>
                <Typography
                  variant="subtitle2"
                  color="primary"
                  gutterBottom
                >
                  Resolution
                </Typography>

                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    bgcolor: "#d1fae5",
                  }}
                >
                  <Typography variant="body2">
                    {complaint.resolutionMessage}
                  </Typography>

                  {complaint.resolvedAt && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      display="block"
                      sx={{ mt: 1 }}
                    >
                      Resolved on: {formatDate(complaint.resolvedAt)}
                    </Typography>
                  )}
                </Paper>
              </Grid>
            )}
          </Grid>
        </DialogContent>

        <DialogActions>
          <Button onClick={onClose} disabled={updating}>
            Close
          </Button>

          {complaint.status !== "RESOLVED" &&
            complaint.status !== "CLOSED" && (
              <Button
                variant="contained"
                color="success"
                onClick={() => setShowResolveDialog(true)}
                startIcon={<CheckCircle />}
                disabled={updating}
              >
                Resolve Complaint
              </Button>
            )}
        </DialogActions>
      </Dialog>

      {/* Resolve Confirmation Dialog */}

      <Dialog
        open={showResolveDialog}
        onClose={() => {
          if (!updating) {
            setShowResolveDialog(false);
          }
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Resolve Complaint
        </DialogTitle>

        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Resolution Message"
            multiline
            rows={4}
            fullWidth
            required
            value={resolutionMessage}
            onChange={(e) => setResolutionMessage(e.target.value)}
            placeholder="Please provide details about how this complaint was resolved..."
          />
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setShowResolveDialog(false)}
            disabled={updating}
          >
            Cancel
          </Button>

          <Button
            onClick={handleResolve}
            variant="contained"
            color="success"
            disabled={updating || !resolutionMessage.trim()}
          >
            {updating ? (
              <CircularProgress size={22} color="inherit" />
            ) : (
              "Mark as Resolved"
            )}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

// ==========================================================
// MAIN COMPONENT
// ==========================================================

export default function ComplaintsPage() {
  const { addNotification } = useNotifications();

  // ========================================================
  // STATE MANAGEMENT
  // ========================================================

  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);

  const [status, setStatus] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const [selectedComplaint, setSelectedComplaint] = useState(null);

  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  const [actionMenuAnchor, setActionMenuAnchor] = useState(null);
  const [selectedComplaintId, setSelectedComplaintId] = useState(null);

  const requestIdRef = useRef(0);

  const [complaintsPage, setComplaintsPage] = useState({
    content: [],
    totalPages: 0,
    totalElements: 0,
    number: 0,
    size: 10,
  });

  // ========================================================
  // NOTIFICATION HELPER
  // ========================================================

  const notify = useCallback(
    (type, title, message) => {
      addNotification({
        type,
        title,
        message,
      });
    },
    [addNotification]
  );

  // ========================================================
  // DEBOUNCED SEARCH
  // ========================================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm.trim());
      setPage(0);
    }, DEBOUNCE_DELAY);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // ========================================================
  // LOAD COMPLAINTS
  // ========================================================

  const loadComplaints = useCallback(async () => {
    const currentRequestId = ++requestIdRef.current;

    setLoading(true);

    try {
      const params = {
        page,
        size,
        ...(status ? { status } : {}),
        ...(debouncedSearchTerm
          ? { search: debouncedSearchTerm }
          : {}),
      };

      const response = await api.get("/admin/complaints", {
        params,
      });

      // Ignore outdated requests
      if (currentRequestId !== requestIdRef.current) {
        return;
      }

      const normalizedData = normalizeComplaintsResponse(
        response.data,
        page,
        size
      );

      setComplaintsPage(normalizedData);
    } catch (error) {
      if (currentRequestId !== requestIdRef.current) {
        return;
      }

      console.error("Failed to load complaints:", error);

      notify(
        "error",
        "Loading Failed",
        error.response?.data?.message ||
          "Failed to load complaints"
      );

      setComplaintsPage({
        content: [],
        totalPages: 0,
        totalElements: 0,
        number: page,
        size,
      });
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [
    page,
    size,
    status,
    debouncedSearchTerm,
    notify,
  ]);

  useEffect(() => {
    loadComplaints();

    return () => {
      requestIdRef.current += 1;
    };
  }, [loadComplaints]);

  // ========================================================
  // CLOSE DETAILS MODAL
  // ========================================================

  const closeDetailsModal = useCallback(() => {
    if (updating) return;

    setDetailsModalOpen(false);
    setSelectedComplaint(null);
  }, [updating]);

  // ========================================================
  // RESOLVE COMPLAINT
  // ========================================================

  const resolveComplaint = async (
    complaintId,
    resolutionMessage
  ) => {
    if (!complaintId || !resolutionMessage?.trim()) {
      return false;
    }

    setUpdating(true);

    try {
      await api.post(
        `/admin/complaints/${encodeURIComponent(complaintId)}/resolve`,
        null,
        {
          params: {
            resolutionMessage,
          },
        }
      );

      notify(
        "success",
        "Complaint Resolved",
        "The complaint has been marked as resolved"
      );

      setDetailsModalOpen(false);
      setSelectedComplaint(null);

      await loadComplaints();

      return true;
    } catch (error) {
      console.error("Failed to resolve complaint:", error);

      notify(
        "error",
        "Resolution Failed",
        error.response?.data?.message ||
          "Failed to resolve complaint"
      );

      return false;
    } finally {
      setUpdating(false);
    }
  };

  // ========================================================
  // UPDATE COMPLAINT STATUS
  // ========================================================

  const updateStatus = async (complaintId, newStatus) => {
    if (!complaintId || !STATUS_OPTIONS.includes(newStatus)) {
      return;
    }

    setUpdating(true);

    setActionMenuAnchor(null);

    try {
      await api.put(
        `/admin/complaints/${encodeURIComponent(complaintId)}/status`,
        null,
        {
          params: {
            status: newStatus,
          },
        }
      );

      notify(
        "success",
        "Status Updated",
        `Complaint status changed to ${
          COMPLAINT_STATUS[newStatus]?.label || newStatus
        }`
      );

      await loadComplaints();
    } catch (error) {
      console.error("Failed to update status:", error);

      notify(
        "error",
        "Update Failed",
        error.response?.data?.message ||
          "Failed to update complaint status"
      );
    } finally {
      setUpdating(false);
    }
  };

  // ========================================================
  // EXPORT COMPLAINTS
  // ========================================================

  const handleExport = async () => {
    try {
      const response = await api.get(
        "/admin/complaints/export",
        {
          params: {
            ...(status ? { status } : {}),
            ...(debouncedSearchTerm
              ? { search: debouncedSearchTerm }
              : {}),
          },
          responseType: "blob",
        }
      );

      const blob = new Blob([response.data], {
        type: "text/csv;charset=utf-8;",
      });

      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;

      link.setAttribute(
        "download",
        `complaints_${format(new Date(), "yyyy-MM-dd")}.csv`
      );

      document.body.appendChild(link);

      link.click();

      link.remove();

      window.URL.revokeObjectURL(url);

      notify(
        "success",
        "Export Successful",
        "Complaints exported successfully"
      );
    } catch (error) {
      console.error("Export failed:", error);

      notify(
        "error",
        "Export Failed",
        error.response?.data?.message ||
          "Failed to export complaints"
      );
    }
  };

  // ========================================================
  // STATISTICS
  // ========================================================

  const stats = useMemo(() => {
    const content = complaintsPage.content || [];

    return {
      total: complaintsPage.totalElements,

      // These status counts are for the current page only.
      pending: content.filter(
        (c) => c.status === "PENDING"
      ).length,

      resolved: content.filter(
        (c) => c.status === "RESOLVED"
      ).length,

      escalated: content.filter(
        (c) => c.status === "ESCALATED"
      ).length,
    };
  }, [
    complaintsPage.content,
    complaintsPage.totalElements,
  ]);

  // ========================================================
  // CLEAR FILTERS
  // ========================================================

  const clearFilters = () => {
    setStatus("");
    setSearchTerm("");
    setDebouncedSearchTerm("");
    setPage(0);
  };

  // ========================================================
  // OPEN COMPLAINT DETAILS
  // ========================================================

  const openComplaintDetails = (complaint) => {
    setSelectedComplaint(complaint);
    setDetailsModalOpen(true);
    setActionMenuAnchor(null);
  };

  // ========================================================
  // RENDER
  // ========================================================

  return (
    <Box sx={{ p: { xs: 2, sm: 3 } }}>

      {/* HEADER */}

      <Box
        display="flex"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        gap={2}
        mb={3}
      >
        <Box>
          <Typography
            variant="h4"
            fontWeight="bold"
            gutterBottom
          >
            Complaints Management
          </Typography>

          <Typography
            variant="body2"
            color="text.secondary"
          >
            Manage and resolve customer complaints
          </Typography>
        </Box>

        <Box display="flex" gap={1}>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            onClick={loadComplaints}
            disabled={loading || updating}
          >
            Refresh
          </Button>

          <Button
            variant="outlined"
            startIcon={<Download />}
            onClick={handleExport}
            disabled={loading || updating}
          >
            Export
          </Button>
        </Box>
      </Box>

      {/* STATISTICS CARDS */}

      <Grid container spacing={2} sx={{ mb: 3 }}>

        <Grid item xs={6} sm={3}>
          <Card>
            <CardContent>
              <Typography
                variant="caption"
                color="text.secondary"
              >
                Total Complaints
              </Typography>

              <Typography variant="h4" fontWeight="bold">
                {stats.total}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card
            sx={{
              borderTop: "3px solid #f59e0b",
            }}
          >
            <CardContent>
              <Typography
                variant="caption"
                color="text.secondary"
              >
                Pending (Current Page)
              </Typography>

              <Typography
                variant="h4"
                fontWeight="bold"
                color="warning.main"
              >
                {stats.pending}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card
            sx={{
              borderTop: "3px solid #10b981",
            }}
          >
            <CardContent>
              <Typography
                variant="caption"
                color="text.secondary"
              >
                Resolved (Current Page)
              </Typography>

              <Typography
                variant="h4"
                fontWeight="bold"
                color="success.main"
              >
                {stats.resolved}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={6} sm={3}>
          <Card
            sx={{
              borderTop: "3px solid #ef4444",
            }}
          >
            <CardContent>
              <Typography
                variant="caption"
                color="text.secondary"
              >
                Escalated (Current Page)
              </Typography>

              <Typography
                variant="h4"
                fontWeight="bold"
                color="error.main"
              >
                {stats.escalated}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

      </Grid>

      {/* FILTERS */}

      <Paper
        sx={{
          p: 2,
          mb: 3,
          borderRadius: 2,
        }}
      >
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={2}
        >

          {/* SEARCH */}

          <TextField
            placeholder="Search by ID, customer, provider..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            size="small"
            sx={{
              minWidth: { xs: "100%", sm: 250 },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              ),
            }}
          />

          {/* STATUS FILTER */}

          <FormControl
            size="small"
            sx={{
              minWidth: 150,
            }}
          >
            <InputLabel>Status</InputLabel>

            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
              label="Status"
            >
              <MenuItem value="">
                All Status
              </MenuItem>

              {STATUS_OPTIONS.map((s) => (
                <MenuItem key={s} value={s}>
                  {COMPLAINT_STATUS[s].label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* CLEAR FILTERS */}

          <Button
            variant="outlined"
            startIcon={<FilterList />}
            onClick={clearFilters}
          >
            Clear Filters
          </Button>

        </Box>
      </Paper>

      {/* COMPLAINTS TABLE */}

      <Paper
        sx={{
          borderRadius: 2,
          overflow: "hidden",
        }}
      >

        {loading ? (
          <Box p={4}>
            <LinearProgress />

            <Typography
              align="center"
              sx={{ mt: 2 }}
            >
              Loading complaints...
            </Typography>
          </Box>
        ) : complaintsPage.content.length === 0 ? (
          <Box
            p={4}
            textAlign="center"
          >
            <ReportProblem
              sx={{
                fontSize: 48,
                color: "text.secondary",
                mb: 2,
              }}
            />

            <Typography color="text.secondary">
              No complaints found
            </Typography>
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table>

                {/* TABLE HEADER */}

                <TableHead>
                  <TableRow
                    sx={{
                      bgcolor: "grey.50",
                    }}
                  >
                    <TableCell>ID</TableCell>

                    <TableCell>Customer</TableCell>

                    <TableCell>Category</TableCell>

                    <TableCell>Description</TableCell>

                    <TableCell>Status</TableCell>

                    <TableCell>Created</TableCell>

                    <TableCell align="center">
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>

                {/* TABLE BODY */}

                <TableBody>
                  {complaintsPage.content.map((complaint) => {
                    const complaintId = getComplaintId(complaint);

                    const isClosed =
                      complaint.status === "RESOLVED" ||
                      complaint.status === "CLOSED";

                    return (
                      <TableRow
                        key={complaintId}
                        hover
                      >

                        {/* ID */}

                        <TableCell>
                          <Typography
                            variant="body2"
                            fontWeight="500"
                          >
                            #
                            {String(complaintId)
                              .slice(-8)
                              .toUpperCase()}
                          </Typography>
                        </TableCell>

                        {/* CUSTOMER */}

                        <TableCell>
                          <Box
                            display="flex"
                            alignItems="center"
                            gap={1}
                          >
                            <Avatar
                              sx={{
                                width: 32,
                                height: 32,
                                bgcolor: "primary.main",
                              }}
                            >
                              {complaint.userName?.charAt(0) || "U"}
                            </Avatar>

                            <Box>
                              <Typography variant="body2">
                                {complaint.userName || "N/A"}
                              </Typography>

                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                {complaint.userEmail || "No email"}
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>

                        {/* CATEGORY */}

                        <TableCell>
                          <Chip
                            label={complaint.category || "General"}
                            size="small"
                            variant="outlined"
                          />
                        </TableCell>

                        {/* DESCRIPTION */}

                        <TableCell>
                          <Tooltip
                            title={complaint.description || ""}
                          >
                            <Typography
                              variant="body2"
                              sx={{
                                maxWidth: 250,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {complaint.description?.substring(0, 60) ||
                                "No description"}
                            </Typography>
                          </Tooltip>
                        </TableCell>

                        {/* STATUS */}

                        <TableCell>
                          {getStatusChip(complaint.status)}
                        </TableCell>

                        {/* CREATED DATE */}

                        <TableCell>
                          <Typography variant="body2">
                            {formatDate(complaint.createdAt)}
                          </Typography>
                        </TableCell>

                        {/* ACTIONS */}

                        <TableCell align="center">

                          {/* VIEW DETAILS */}

                          <Tooltip title="View Details">
                            <IconButton
                              size="small"
                              onClick={() =>
                                openComplaintDetails(complaint)
                              }
                            >
                              <Visibility />
                            </IconButton>
                          </Tooltip>

                          {/* ACTION MENU */}

                          {!isClosed && (
                            <>
                              <IconButton
                                size="small"
                                disabled={updating}
                                onClick={(e) => {
                                  setSelectedComplaintId(complaintId);
                                  setActionMenuAnchor(e.currentTarget);
                                }}
                              >
                                <MoreVert />
                              </IconButton>

                              <Menu
                                anchorEl={actionMenuAnchor}
                                open={
                                  Boolean(actionMenuAnchor) &&
                                  selectedComplaintId === complaintId
                                }
                                onClose={() => {
                                  setActionMenuAnchor(null);
                                  setSelectedComplaintId(null);
                                }}
                              >

                                <MenuItem
                                  disabled={complaint.status === "IN_REVIEW"}
                                  onClick={() =>
                                    updateStatus(
                                      complaintId,
                                      "IN_REVIEW"
                                    )
                                  }
                                >
                                  <Visibility
                                    fontSize="small"
                                    sx={{ mr: 1 }}
                                  />

                                  Mark In Review
                                </MenuItem>

                                <MenuItem
                                  onClick={() =>
                                    openComplaintDetails(complaint)
                                  }
                                >
                                  <Message
                                    fontSize="small"
                                    sx={{ mr: 1 }}
                                  />

                                  Resolve
                                </MenuItem>

                                <MenuItem
                                  disabled={complaint.status === "ESCALATED"}
                                  onClick={() =>
                                    updateStatus(
                                      complaintId,
                                      "ESCALATED"
                                    )
                                  }
                                >
                                  <AssignmentLate
                                    fontSize="small"
                                    sx={{ mr: 1 }}
                                  />

                                  Escalate
                                </MenuItem>

                                <MenuItem
                                  onClick={() =>
                                    updateStatus(
                                      complaintId,
                                      "CLOSED"
                                    )
                                  }
                                >
                                  <DoneAll
                                    fontSize="small"
                                    sx={{ mr: 1 }}
                                  />

                                  Close Complaint
                                </MenuItem>

                              </Menu>
                            </>
                          )}

                        </TableCell>

                      </TableRow>
                    );
                  })}
                </TableBody>

              </Table>
            </TableContainer>

            {/* PAGINATION */}

            <TablePagination
              component="div"
              count={complaintsPage.totalElements}
              page={page}
              onPageChange={(_, newPage) => {
                setPage(newPage);
              }}
              rowsPerPage={size}
              onRowsPerPageChange={(e) => {
                setSize(parseInt(e.target.value, 10));
                setPage(0);
              }}
              rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
            />

          </>
        )}

      </Paper>

      {/* COMPLAINT DETAILS MODAL */}

      {detailsModalOpen && selectedComplaint && (
        <ComplaintDetailsModal
          complaint={selectedComplaint}
          onClose={closeDetailsModal}
          onResolve={resolveComplaint}
          updating={updating}
        />
      )}

      {/* LOADING OVERLAY */}

      {updating && (
        <Box
          sx={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            bgcolor: "rgba(0,0,0,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
        >
          <CircularProgress color="inherit" />
        </Box>
      )}

    </Box>
  );
}
