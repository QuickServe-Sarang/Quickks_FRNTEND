import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import api, { adminService } from "../../api/api";

export const LIVE_INTERVAL = 10000;

export const normalizeRole = (role) =>
  String(role || "CUSTOMER")
    .toUpperCase()
    .replace(/^ROLE_/, "");

export const getUserRecordId = (user) => user?.userId ?? user?.id;

export const getStatusKey = (user) => {
  const status = String(user?.status || "").toUpperCase();
  const approval = String(user?.approvalStatus || "").toUpperCase();
  const isProvider = normalizeRole(user?.role) === "PROVIDER";

  if (user?.deleted || status === "DELETED") return "DELETED";
  if (status === "REJECTED" || approval === "REJECTED") return "REJECTED";
  if (status === "SUSPENDED") return "SUSPENDED";
  if (
    status.startsWith("PENDING") ||
    approval.startsWith("PENDING") ||
    (isProvider && (user?.approved === false || user?.isApproved === false))
  ) {
    return "PENDING";
  }
  if (status === "INACTIVE") return "INACTIVE";
  if (status === "ACTIVE") return "ACTIVE";
  if (user?.enabled === false) return "SUSPENDED";
  if (user?.isActive === false) return "INACTIVE";
  return "ACTIVE";
};

export const isPendingProvider = (user) =>
  normalizeRole(user?.role) === "PROVIDER" && getStatusKey(user) === "PENDING";

export const fetchPendingProvidersPage = async (params = {}) => {
  const query = {
    role: "PROVIDER",
    status: "PENDING",
    page: 0,
    size: 100,
    sortBy: "createdAt",
    sortDir: "desc",
    ...params,
  };

  if (typeof adminService?.getAllUsers === "function") {
    return adminService.getAllUsers(query);
  }

  const res = await api.get("/api/v1/admin/users", { params: query });
  return res?.data?.data ?? res?.data;
};

export const approveUser = (id) => {
  if (typeof adminService?.approveProvider === "function") {
    return adminService.approveProvider(id);
  }
  if (typeof adminService?.updateUser === "function") {
    return adminService.updateUser(id, { status: "ACTIVE", enabled: true });
  }
  return api.patch(`/api/v1/admin/users/${id}/status`, {
    status: "ACTIVE",
    action: "APPROVE",
  });
};

export const rejectUser = (id) => {
  if (typeof adminService?.rejectProvider === "function") {
    return adminService.rejectProvider(id);
  }
  if (typeof adminService?.updateUser === "function") {
    return adminService.updateUser(id, { status: "REJECTED", enabled: false });
  }
  return api.patch(`/api/v1/admin/users/${id}/status`, {
    status: "REJECTED",
    action: "REJECT",
  });
};

// Refreshes on a timer and when the tab regains focus; never overlaps requests.
export function useLiveRefresh(refresh, enabled) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const busyRef = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;

    let active = true;

    const tick = async () => {
      if (!active || document.hidden || busyRef.current) return;
      busyRef.current = true;
      try {
        await refreshRef.current();
      } finally {
        busyRef.current = false;
      }
    };

    const timer = setInterval(tick, LIVE_INTERVAL);
    const handleVisibility = () => {
      if (!document.hidden) tick();
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled]);
}

// Lists pending providers regardless of the table's page or filters.
export function PendingApprovals({ refreshKey, onApprove, onReject, updating }) {
  const [pending, setPending] = useState([]);
  const [failed, setFailed] = useState(false);
  const [toReject, setToReject] = useState(null);
  const [submittingId, setSubmittingId] = useState(null);
  const latestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRef.current;
    try {
      const res = await fetchPendingProvidersPage();
      const rawList = Array.isArray(res)
        ? res
        : Array.isArray(res?.content)
        ? res.content
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.users)
        ? res.users
        : [];

      if (request !== latestRef.current) return;
      setPending(rawList.filter(isPendingProvider));
      setFailed(false);
    } catch {
      if (request === latestRef.current) setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleApproveClick = async (id) => {
    if (updating || submittingId !== null) return;
    setSubmittingId(id);
    try {
      await onApprove(id);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (toReject === null || updating || submittingId !== null) return;
    const targetId = toReject;
    setSubmittingId(targetId);
    try {
      await onReject(targetId);
      setToReject(null);
    } finally {
      setSubmittingId(null);
    }
  };

  if (failed && !pending.length) {
    return (
      <Alert severity="warning" sx={{ mb: 3 }}>
        Couldn&apos;t load pending approvals.
      </Alert>
    );
  }

  if (!pending.length) return null;

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3, borderColor: "warning.main" }}>
      <Typography variant="h6" gutterBottom>
        Providers waiting for approval: {pending.length}
      </Typography>
      <Stack spacing={1.5} sx={{ maxHeight: 320, overflowY: "auto" }}>
        {pending.map((user) => {
          const id = getUserRecordId(user);
          const isRowBusy = Boolean(updating) || submittingId === id;

          return (
            <Box
              key={id}
              display="flex"
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              gap={1}
            >
              <Box>
                <Typography variant="body2" fontWeight={600}>
                  {user.fullName || user.name || "Unknown user"}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {user.email || `ID: ${id}`}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  disabled={isRowBusy}
                  onClick={() => handleApproveClick(id)}
                >
                  Approve
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  disabled={isRowBusy}
                  onClick={() => setToReject(id)}
                >
                  Reject
                </Button>
              </Stack>
            </Box>
          );
        })}
      </Stack>

      <Dialog
        open={toReject !== null}
        onClose={() => {
          if (submittingId === null && !updating) setToReject(null);
        }}
      >
        <DialogTitle>Reject this provider?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            They won&apos;t be able to work as a provider.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            disabled={submittingId !== null || Boolean(updating)}
            onClick={() => setToReject(null)}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={submittingId !== null || Boolean(updating)}
            onClick={handleConfirmReject}
          >
            Reject
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}