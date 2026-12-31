import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  Add as AddIcon,
  Refresh as RefreshIcon,
  ReportProblem as ReportProblemIcon,
} from "@mui/icons-material";

import api from "../../api/api";

const COMPLAINT_CATEGORIES = [
  { value: "SERVICE_QUALITY", label: "Service Quality" },
  { value: "PROVIDER_BEHAVIOUR", label: "Provider Behaviour" },
  { value: "PAYMENT_ISSUE", label: "Payment Issue" },
  { value: "REFUND_ISSUE", label: "Refund Issue" },
  { value: "LATE_SERVICE", label: "Late Service" },
  { value: "OTHER", label: "Other" },
];

const getBookingId = (booking) =>
  booking?.bookingId ?? booking?.id ?? booking?._id ?? "";

const getComplaintId = (complaint) =>
  complaint?.complaintId ??
  complaint?.id ??
  complaint?._id ??
  "";

const getComplaintList = (response) => {
  const data = response?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.content)) return data.data.content;

  return [];
};

const getStatusColor = (status) => {
  switch (String(status || "").toUpperCase()) {
    case "RESOLVED":
    case "CLOSED":
      return "success";
    case "IN_REVIEW":
    case "ESCALATED":
      return "warning";
    case "REJECTED":
      return "error";
    case "PENDING":
    default:
      return "default";
  }
};

const formatStatus = (status) =>
  String(status || "PENDING")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "Not available";

  return parsedDate.toLocaleString();
};

export default function CustomerComplaints({
  bookings = [],
  requestedBooking = null,
  requestKey = 0,
}) {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);

  const [form, setForm] = useState({
    bookingId: "",
    category: "",
    description: "",
  });

  const availableBookings = useMemo(
    () =>
      (Array.isArray(bookings) ? bookings : []).filter(
        (booking) => getBookingId(booking) !== ""
      ),
    [bookings]
  );

  const fetchComplaints = useCallback(async () => {
    try {
      setLoading(true);
      setListError("");

      const response = await api.get("/complaints/my");
      setComplaints(getComplaintList(response));
    } catch (error) {
      console.error("Failed to fetch complaints:", error);

      setListError(
        error?.response?.data?.message ||
          "Unable to load complaints. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  useEffect(() => {
    if (!requestKey || !requestedBooking) return;

    const bookingId = getBookingId(requestedBooking);

    setForm({
      bookingId: String(bookingId),
      category: "",
      description: "",
    });

    setFormError("");
    setSuccessMessage("");
    setDialogOpen(true);
  }, [requestKey, requestedBooking]);

  const openNewComplaint = () => {
    setForm({
      bookingId: availableBookings[0]
        ? String(getBookingId(availableBookings[0]))
        : "",
      category: "",
      description: "",
    });

    setFormError("");
    setSuccessMessage("");
    setDialogOpen(true);
  };

  const closeDialog = () => {
    if (submitting) return;

    setDialogOpen(false);
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.bookingId) {
      setFormError("Please select a booking.");
      return;
    }

    if (!form.category) {
      setFormError("Please select a complaint category.");
      return;
    }

    if (!form.description.trim()) {
      setFormError("Please enter your complaint details.");
      return;
    }

    if (form.description.trim().length < 10) {
      setFormError("Please enter at least 10 characters.");
      return;
    }

    try {
      setSubmitting(true);
      setFormError("");
      setSuccessMessage("");

      const selectedBooking = availableBookings.find(
        (booking) => String(getBookingId(booking)) === form.bookingId
      );

      const bookingId = selectedBooking
        ? getBookingId(selectedBooking)
        : form.bookingId;

      await api.post("/complaints", {
        bookingId,
        category: form.category,
        description: form.description.trim(),
      });

      setSuccessMessage("Your complaint has been submitted successfully.");

      setForm({
        bookingId: "",
        category: "",
        description: "",
      });

      setDialogOpen(false);

      await fetchComplaints();
    } catch (error) {
      console.error("Failed to submit complaint:", error);

      setFormError(
        error?.response?.data?.message ||
          "Unable to submit complaint. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ mt: 3 }}>
      <Card elevation={2} sx={{ borderRadius: 3 }}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            alignItems={{ xs: "stretch", sm: "center" }}
            justifyContent="space-between"
            spacing={2}
          >
            <Box>
              <Stack direction="row" alignItems="center" spacing={1}>
                <ReportProblemIcon color="primary" />
                <Typography variant="h6" fontWeight={700}>
                  My Complaints
                </Typography>
              </Stack>

              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                View and track your service complaints.
              </Typography>
            </Box>

            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={fetchComplaints}
                disabled={loading}
              >
                Refresh
              </Button>

              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={openNewComplaint}
              >
                Raise Complaint
              </Button>
            </Stack>
          </Stack>

          {successMessage && (
            <Alert
              severity="success"
              sx={{ mt: 2 }}
              onClose={() => setSuccessMessage("")}
            >
              {successMessage}
            </Alert>
          )}

          {listError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {listError}
            </Alert>
          )}

          <Divider sx={{ my: 2 }} />

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress />
            </Box>
          ) : complaints.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 4 }}>
              <ReportProblemIcon
                sx={{ fontSize: 42, color: "text.secondary", mb: 1 }}
              />

              <Typography fontWeight={600}>
                No complaints found
              </Typography>

              <Typography variant="body2" color="text.secondary">
                You have not submitted any complaints yet.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={2}>
              {complaints.map((complaint, index) => (
                <Card
                  key={getComplaintId(complaint) || index}
                  variant="outlined"
                  sx={{ borderRadius: 2 }}
                >
                  <CardContent>
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      justifyContent="space-between"
                      alignItems={{ xs: "flex-start", sm: "center" }}
                      spacing={1}
                    >
                      <Box>
                        <Typography fontWeight={700}>
                          Complaint #
                          {getComplaintId(complaint) || index + 1}
                        </Typography>

                        <Typography variant="body2" color="text.secondary">
                          Booking ID:{" "}
                          {complaint.bookingId ?? "Not available"}
                        </Typography>
                      </Box>

                      <Chip
                        label={formatStatus(complaint.status)}
                        color={getStatusColor(complaint.status)}
                        size="small"
                      />
                    </Stack>

                   <Typography variant="body2" sx={{ mt: 1 }}>
  <strong>Category:</strong>{" "}
  {String(complaint.category || "Other").replaceAll("_", " ")}
</Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 1, whiteSpace: "pre-wrap" }}
                    >
                      {complaint.description || "No description available."}
                    </Typography>

                    <Typography
                      variant="caption"
                      color="text.secondary"
                      display="block"
                      sx={{ mt: 1 }}
                    >
                      Submitted: {formatDate(complaint.createdAt)}
                    </Typography>

                    {complaint.resolutionMessage && (
                      <Alert severity="success" sx={{ mt: 2 }}>
                        <Typography fontWeight={700} variant="body2">
                          Admin Resolution
                        </Typography>
                        <Typography variant="body2">
                          {complaint.resolutionMessage}
                        </Typography>
                      </Alert>
                    )}
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        fullWidth
        maxWidth="sm"
      >
        <form onSubmit={handleSubmit}>
          <DialogTitle fontWeight={700}>
            Raise a Complaint
          </DialogTitle>

          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {formError && <Alert severity="error">{formError}</Alert>}

              <FormControl fullWidth required>
                <InputLabel id="complaint-booking-label">
                  Select Booking
                </InputLabel>

                <Select
                  labelId="complaint-booking-label"
                  value={form.bookingId}
                  label="Select Booking"
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      bookingId: event.target.value,
                    }))
                  }
                >
                  {availableBookings.map((booking, index) => {
                    const bookingId = getBookingId(booking);

                    return (
                      <MenuItem
                        key={String(bookingId)}
                        value={String(bookingId)}
                      >
                        Booking #{bookingId || index + 1}
                      </MenuItem>
                    );
                  })}
                </Select>
              </FormControl>

              {availableBookings.length === 0 && (
                <Alert severity="info">
                  No bookings are available. Please create a booking first.
                </Alert>
              )}

              <FormControl fullWidth required>
                <InputLabel id="complaint-category-label">
                  Complaint Category
                </InputLabel>

                <Select
                  labelId="complaint-category-label"
                  value={form.category}
                  label="Complaint Category"
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      category: event.target.value,
                    }))
                  }
                >
                  {COMPLAINT_CATEGORIES.map((category) => (
                    <MenuItem key={category.value} value={category.value}>
                      {category.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField
                label="Complaint Description"
                value={form.description}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    description: event.target.value,
                  }))
                }
                multiline
                minRows={4}
                fullWidth
                required
                inputProps={{ maxLength: 1000 }}
                helperText={`${form.description.length}/1000 characters`}
                placeholder="Explain your issue in detail..."
              />
            </Stack>
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={closeDialog} disabled={submitting}>
              Cancel
            </Button>

            <Button
              type="submit"
              variant="contained"
              disabled={submitting || availableBookings.length === 0}
            >
              {submitting ? (
                <CircularProgress size={22} color="inherit" />
              ) : (
                "Submit Complaint"
              )}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}