
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Paper,
  Typography,
  Button,
  CircularProgress,
  Alert,
} from "@mui/material";
import {
  FaClock,
  FaSync,
  FaSignOutAlt,
} from "react-icons/fa";
import { useAuth } from "../../contexts/AuthContext";

const ProviderPending = () => {
  const { refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState("");

  // Check latest verification status
  const handleRefresh = async () => {
    if (checking) return;

    setChecking(true);
    setMessage("");

    try {
      const result = await refreshUser();

      if (!result?.success) {
        setMessage(
          result?.error ||
          "Unable to check verification status. Please try again."
        );
        return;
      }

      const latestUser =
        result.user || result.data || {};

      if (
        latestUser.verified === true ||
        latestUser.isVerified === true
      ) {
        navigate("/dashboard/provider", {
          replace: true,
        });
      } else {
        setMessage(
          "Your verification is still pending. Please try again later."
        );
      }
    } catch (error) {
      console.error("Verification check failed:", error);

      setMessage(
        "Something went wrong. Please try again."
      );
    } finally {
      setChecking(false);
    }
  };

  // Logout
  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", {
        replace: true,
      });
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "#f8fafc",
        p: 2,
      }}
    >
      <Paper
        elevation={4}
        sx={{
          maxWidth: 500,
          width: "100%",
          p: { xs: 3, sm: 5 },
          borderRadius: 4,
          textAlign: "center",
        }}
      >
        <Box
          sx={{
            width: 90,
            height: 90,
            borderRadius: "50%",
            bgcolor: "#fef3c7",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            mx: "auto",
            mb: 3,
          }}
        >
          <FaClock size={45} color="#d97706" />
        </Box>

        <Typography
          variant="h4"
          fontWeight={800}
          color="#1e293b"
          gutterBottom
        >
          Verification Pending
        </Typography>

        <Typography
          color="text.secondary"
          sx={{ mb: 3, lineHeight: 1.8 }}
        >
          Your provider account is waiting for admin
          approval. Please wait until the admin verifies
          your account.
        </Typography>

        <Alert
          severity="warning"
          sx={{
            mb: 3,
            textAlign: "left",
            borderRadius: 2,
          }}
        >
          Your provider dashboard will be available
          after successful verification.
        </Alert>

        {message && (
          <Alert
            severity="info"
            sx={{ mb: 3, textAlign: "left" }}
          >
            {message}
          </Alert>
        )}

        <Button
          fullWidth
          variant="contained"
          onClick={handleRefresh}
          disabled={checking}
          startIcon={
            checking ? (
              <CircularProgress
                size={18}
                color="inherit"
              />
            ) : (
              <FaSync />
            )
          }
          sx={{
            py: 1.5,
            mb: 2,
            bgcolor: "#6366f1",
            borderRadius: 2,
            textTransform: "none",
            fontWeight: 700,
            "&:hover": {
              bgcolor: "#4f46e5",
            },
          }}
        >
          {checking ? "Checking..." : "Refresh Status"}
        </Button>

        <Button
          fullWidth
          variant="outlined"
          color="error"
          onClick={handleLogout}
          startIcon={<FaSignOutAlt />}
          sx={{
            py: 1.3,
            borderRadius: 2,
            textTransform: "none",
            fontWeight: 700,
          }}
        >
          Logout
        </Button>
      </Paper>
    </Box>
  );
};

export default ProviderPending;
