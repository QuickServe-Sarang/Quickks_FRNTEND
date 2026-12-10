import React, { useEffect, useState } from "react";
import {
  Box,
  Container,
  Typography,
  Button,
  Stack,
  ButtonBase,
  Checkbox,
  FormControlLabel,
  Breadcrumbs,
} from "@mui/material";
import { useNavigate, Link as RouterLink } from "react-router-dom";
import { Helmet } from "react-helmet-async";

const TERMS_ACCEPTED_KEY = "quickks_terms_accepted";
const LAST_UPDATED = "December 2026"; // <- tumchya hisabane badla
const SUPPORT_EMAIL = "connect@quickks.in";

const C = {
  navy: "#14283F",
  navyHover: "#1D3D58",
  accent: "#FF9900",
  ink: "#0F172A",
  body: "#334155",
  muted: "#64748B",
  line: "#E2E8F0",
  bg: "#F6F8FB",
  card: "#FFFFFF",
  tint: "#F1F5F9",
};

const FONT =
  '"Plus Jakarta Sans", Inter, "Segoe UI", system-ui, -apple-system, Arial, sans-serif';

const SECTIONS = [
  {
    title: "Information We Collect",
    body: "Depending on how you use Quickks, information may include your name, email address, phone number, account details, service requests and booking information.",
  },
  {
    title: "How We Use Your Information",
    body: "Information may be used to create and manage accounts, process service requests, communicate booking updates, provide customer support and improve the platform.",
  },
  {
    title: "Information Sharing",
    body: "Information may be shared with relevant service professionals when needed to fulfil a service request, or with service providers who support platform operations. Information may also be disclosed when required by applicable law.",
  },
  {
    title: "Data Security",
    body: "Appropriate technical and organizational measures should be used to protect personal information. However, no online platform can guarantee absolute security.",
  },
  {
    title: "Cookies and Similar Technologies",
    body: "Quickks may use cookies or similar technologies for essential platform functionality, preferences, analytics or performance. Details of the technologies actually used should be described in the final policy.",
  },
  {
    title: "Data Retention",
    body: "Personal information should be retained only for as long as necessary for the purposes described in this policy or as required by applicable law.",
  },
  {
    title: "Your Privacy Choices",
    body: "You may contact Quickks to ask questions about your personal information or to request access, correction or deletion, subject to applicable legal requirements.",
  },
  {
    title: "Changes to This Policy",
    body: "This Privacy Policy may be updated when our services or practices change. The updated version will be published on this page.",
  },
  {
    title: "Contact Us",
    body: "If you have questions about this Privacy Policy, contact us at:",
    email: SUPPORT_EMAIL,
  },
];

// Short plain-language pointers to the sections people care about most
const HIGHLIGHTS = [
  { label: "See what personal information we collect", section: 0 },
  { label: "Your details are shared only as needed for a service", section: 2 },
  { label: "Ask for access, correction or deletion", section: 6 },
];

const sectionId = (i) => `privacy-section-${i + 1}`;

const PrivacyPage = () => {
  const navigate = useNavigate();
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [confirmed, setConfirmed] = useState(false);

  // Scroll-spy: highlight the section currently being read
  useEffect(() => {
    const els = SECTIONS.map((_, i) => document.getElementById(sectionId(i)));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = els.indexOf(entry.target);
            if (idx !== -1) setActive(idx);
          }
        });
      },
      { rootMargin: "-15% 0px -75% 0px", threshold: 0 }
    );
    els.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Reading progress bar
  useEffect(() => {
    const onScroll = () => {
      const h =
        document.documentElement.scrollHeight - window.innerHeight || 1;
      setProgress(Math.min(100, Math.max(0, (window.scrollY / h) * 100)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goTo = (i) => {
    document
      .getElementById(sectionId(i))
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleAccept = () => {
    if (!confirmed) return;

    try {
      localStorage.setItem(TERMS_ACCEPTED_KEY, "true");
    } catch (e) {
      console.error("Storage unavailable", e);
    }

    // Navin tab madhe ughadla asel tar band karaycha prayatna
    window.close();

    // Tab band jhali nahi tar Register page war ja
    setTimeout(() => navigate("/register"), 200);
  };

  const readingMinutes = Math.max(
    1,
    Math.round(
      SECTIONS.map((s) => s.body).join(" ").split(/\s+/).length / 200
    )
  );

  return (
    <>
      <Helmet>
        <title>Privacy Policy | Quickks</title>
        <meta
          name="description"
          content="Learn how Quickks handles personal information and privacy."
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </Helmet>

      {/* READING PROGRESS */}
      <Box
        aria-hidden="true"
        sx={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          zIndex: 20,
          bgcolor: "transparent",
          "@media print": { display: "none" },
        }}
      >
        <Box
          sx={{
            height: "100%",
            width: `${progress}%`,
            bgcolor: C.accent,
            transition: "width .1s linear",
          }}
        />
      </Box>

      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: C.bg,
          fontFamily: FONT,
          color: C.body,
          pb: { xs: 22, sm: 14 },
          "@media print": { pb: 0, bgcolor: "#fff" },
        }}
      >
        {/* HERO */}
        <Box
          sx={{
            bgcolor: C.navy,
            color: "#fff",
            pt: { xs: 3, md: 4 },
            pb: { xs: 8, md: 10 },
            "@media print": { bgcolor: "#fff", color: C.ink },
          }}
        >
          <Container maxWidth="lg">
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{ mb: { xs: 4, md: 6 } }}
            >
              <Typography
                onClick={() => navigate("/")}
                sx={{
                  fontFamily: FONT,
                  fontWeight: 800,
                  fontSize: 22,
                  letterSpacing: -0.4,
                  cursor: "pointer",
                }}
              >
                Quickks
                <Box component="span" sx={{ color: C.accent }}>
                  .
                </Box>
              </Typography>

              <Stack
                direction="row"
                spacing={1}
                sx={{ "@media print": { display: "none" } }}
              >
                <Button
                  onClick={() => window.print()}
                  sx={{
                    textTransform: "none",
                    fontFamily: FONT,
                    fontWeight: 600,
                    fontSize: 13.5,
                    color: "rgba(255,255,255,0.85)",
                    borderRadius: 999,
                    px: 2,
                    display: { xs: "none", sm: "inline-flex" },
                    "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
                  }}
                >
                  Print
                </Button>
                <Button
                  onClick={() => navigate("/register")}
                  sx={{
                    textTransform: "none",
                    fontFamily: FONT,
                    fontWeight: 600,
                    fontSize: 13.5,
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.28)",
                    borderRadius: 999,
                    px: 2.2,
                    "&:hover": { bgcolor: "rgba(255,255,255,0.08)" },
                  }}
                >
                  Back to register
                </Button>
              </Stack>
            </Stack>

            <Breadcrumbs
              aria-label="Breadcrumb"
              separator="/"
              sx={{
                mb: 2,
                fontFamily: FONT,
                fontSize: 13,
                color: "rgba(255,255,255,0.55)",
                "& .MuiBreadcrumbs-separator": { mx: 1 },
                "@media print": { display: "none" },
              }}
            >
              <Box
                component={RouterLink}
                to="/register"
                sx={{
                  color: "rgba(255,255,255,0.7)",
                  textDecoration: "none",
                  "&:hover": { color: "#fff" },
                }}
              >
                Create account
              </Box>
              <Box component="span" sx={{ color: "#fff" }}>
                Privacy Policy
              </Box>
            </Breadcrumbs>

            <Typography
              component="h1"
              sx={{
                fontFamily: FONT,
                fontWeight: 800,
                fontSize: { xs: 34, md: 52 },
                lineHeight: 1.08,
                letterSpacing: { xs: -1, md: -1.8 },
                maxWidth: 720,
              }}
            >
              Privacy Policy
            </Typography>

            <Typography
              sx={{
                fontFamily: FONT,
                mt: 2,
                fontSize: { xs: 15, md: 17 },
                lineHeight: 1.65,
                color: "rgba(255,255,255,0.78)",
                maxWidth: 560,
                "@media print": { color: C.body },
              }}
            >
              Your privacy is important to us. This policy explains how
              information may be collected and used when you use Quickks.
            </Typography>

            <Typography
              sx={{
                fontFamily: FONT,
                mt: 3,
                fontSize: 13,
                color: "rgba(255,255,255,0.55)",
                "@media print": { color: C.muted },
              }}
            >
              Last updated {LAST_UPDATED} · {readingMinutes} min read
            </Typography>
          </Container>
        </Box>

        {/* BODY */}
        <Container
          maxWidth="lg"
          sx={{ mt: { xs: -4, md: -5 }, position: "relative" }}
        >
          {/* KEY POINTS */}
          <Box
            sx={{
              bgcolor: C.card,
              border: `1px solid ${C.line}`,
              borderRadius: 3,
              boxShadow: "0 18px 40px -24px rgba(15,23,42,0.25)",
              p: { xs: 2.5, md: 3 },
              mb: 4,
              "@media print": { display: "none" },
            }}
          >
            <Typography
              sx={{
                fontFamily: FONT,
                fontSize: 14,
                fontWeight: 700,
                color: C.ink,
                mb: 1.5,
              }}
            >
              Key points to know
            </Typography>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
                gap: 1.5,
              }}
            >
              {HIGHLIGHTS.map((h) => (
                <ButtonBase
                  key={h.label}
                  onClick={() => goTo(h.section)}
                  sx={{
                    textAlign: "left",
                    justifyContent: "flex-start",
                    alignItems: "flex-start",
                    gap: 1.25,
                    p: 1.75,
                    borderRadius: 2,
                    bgcolor: C.tint,
                    fontFamily: FONT,
                    fontSize: 14,
                    fontWeight: 600,
                    lineHeight: 1.5,
                    color: C.ink,
                    transition: "background-color .2s",
                    "&:hover": { bgcolor: "#E8EEF5" },
                    "&:focus-visible": {
                      outline: `2px solid ${C.navy}`,
                      outlineOffset: 2,
                    },
                  }}
                >
                  <Box
                    component="svg"
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                    sx={{
                      width: 18,
                      height: 18,
                      flexShrink: 0,
                      mt: "2px",
                      color: "#067D62",
                    }}
                  >
                    <path
                      d="M4 10.5l4 4 8-9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Box>
                  {h.label}
                </ButtonBase>
              ))}
            </Box>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "240px 1fr" },
              gap: { xs: 0, md: 5 },
              alignItems: "start",
            }}
          >
            {/* CONTENTS (desktop only) */}
            <Box
              component="nav"
              aria-label="Contents"
              sx={{
                display: { xs: "none", md: "block" },
                position: "sticky",
                top: 24,
                "@media print": { display: "none" },
              }}
            >
              <Typography
                sx={{
                  fontFamily: FONT,
                  fontSize: 13,
                  fontWeight: 700,
                  color: C.ink,
                  mb: 1.5,
                  px: 1.5,
                }}
              >
                On this page
              </Typography>

              <Stack component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {SECTIONS.map((s, i) => {
                  const isActive = i === active;
                  return (
                    <li key={s.title}>
                      <ButtonBase
                        onClick={() => goTo(i)}
                        aria-current={isActive ? "true" : undefined}
                        sx={{
                          width: "100%",
                          justifyContent: "flex-start",
                          textAlign: "left",
                          fontFamily: FONT,
                          fontSize: 13.5,
                          fontWeight: isActive ? 700 : 500,
                          color: isActive ? C.ink : C.muted,
                          py: 0.9,
                          px: 1.5,
                          borderLeft: `2px solid ${
                            isActive ? C.accent : C.line
                          }`,
                          transition: "color .2s, border-color .2s",
                          "&:hover": { color: C.ink },
                          "&:focus-visible": {
                            outline: `2px solid ${C.navy}`,
                            outlineOffset: 2,
                          },
                        }}
                      >
                        {i + 1}. {s.title}
                      </ButtonBase>
                    </li>
                  );
                })}
              </Stack>

              {/* Help */}
              <Box
                sx={{
                  mt: 4,
                  p: 2,
                  borderRadius: 2,
                  bgcolor: C.card,
                  border: `1px solid ${C.line}`,
                }}
              >
                <Typography
                  sx={{
                    fontFamily: FONT,
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: C.ink,
                  }}
                >
                  Have a question?
                </Typography>
                <Typography
                  sx={{
                    fontFamily: FONT,
                    fontSize: 12.5,
                    color: C.muted,
                    mt: 0.5,
                    mb: 1,
                    lineHeight: 1.6,
                  }}
                >
                  Our team replies by email.
                </Typography>
                <Typography
                  component="a"
                  href={`mailto:${SUPPORT_EMAIL}`}
                  sx={{
                    fontFamily: FONT,
                    fontSize: 13,
                    fontWeight: 700,
                    color: C.navy,
                    textDecorationColor: C.accent,
                    textUnderlineOffset: 3,
                    wordBreak: "break-all",
                  }}
                >
                  {SUPPORT_EMAIL}
                </Typography>
              </Box>
            </Box>

            {/* DOCUMENT */}
            <Box
              component="article"
              sx={{
                bgcolor: C.card,
                borderRadius: 3,
                border: `1px solid ${C.line}`,
                boxShadow: "0 18px 40px -24px rgba(15,23,42,0.25)",
                px: { xs: 2.5, sm: 4, md: 7 },
                py: { xs: 1, md: 3 },
              }}
            >
              {SECTIONS.map((s, i) => (
                <Box
                  key={s.title}
                  id={sectionId(i)}
                  component="section"
                  sx={{
                    scrollMarginTop: 24,
                    py: { xs: 3, md: 4 },
                    borderBottom:
                      i < SECTIONS.length - 1
                        ? `1px solid ${C.line}`
                        : "none",
                  }}
                >
                  <Typography
                    component="h2"
                    sx={{
                      fontFamily: FONT,
                      fontSize: { xs: 19, md: 22 },
                      fontWeight: 700,
                      letterSpacing: -0.4,
                      color: C.ink,
                      mb: 1.5,
                    }}
                  >
                    {i + 1}. {s.title}
                  </Typography>

                  <Typography
                    sx={{
                      fontFamily: FONT,
                      fontSize: { xs: 15, md: 16 },
                      lineHeight: 1.8,
                      color: C.body,
                      maxWidth: 640,
                    }}
                  >
                    {s.body}
                  </Typography>

                  {s.email && (
                    <Typography
                      component="a"
                      href={`mailto:${s.email}`}
                      sx={{
                        display: "inline-block",
                        mt: 1,
                        fontFamily: FONT,
                        fontSize: { xs: 15, md: 16 },
                        fontWeight: 700,
                        color: C.navy,
                        textDecorationColor: C.accent,
                        textUnderlineOffset: 4,
                        textDecorationThickness: 2,
                        "&:hover": { color: C.navyHover },
                      }}
                    >
                      {s.email}
                    </Typography>
                  )}
                </Box>
              ))}
            </Box>
          </Box>

          {/* FOOTER */}
          <Typography
            sx={{
              fontFamily: FONT,
              textAlign: "center",
              fontSize: 12.5,
              color: C.muted,
              mt: 5,
            }}
          >
            © {new Date().getFullYear()} Quickks. Fast. Reliable. On time.
          </Typography>
        </Container>

        {/* STICKY ACTION BAR */}
        <Box
          sx={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 10,
            bgcolor: "rgba(255,255,255,0.94)",
            backdropFilter: "blur(10px)",
            borderTop: `1px solid ${C.line}`,
            py: 1.5,
            "@media print": { display: "none" },
          }}
        >
          <Container maxWidth="lg">
            <Stack
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "stretch", sm: "center" }}
              justifyContent="space-between"
              spacing={{ xs: 1, sm: 2 }}
            >
              <FormControlLabel
                sx={{ m: 0, alignItems: "center" }}
                control={
                  <Checkbox
                    size="small"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    sx={{ "&.Mui-checked": { color: C.navy } }}
                  />
                }
                label={
                  <Typography
                    sx={{ fontFamily: FONT, fontSize: 13.5, color: C.body }}
                  >
                    I have read and agree to the Privacy Policy
                  </Typography>
                }
              />

              <Stack
                direction="row"
                spacing={1.5}
                sx={{
                  width: { xs: "100%", sm: "auto" },
                  "& > button": { flex: { xs: 1, sm: "initial" } },
                }}
              >
                <Button
                  variant="outlined"
                  onClick={() => navigate("/register")}
                  sx={{
                    textTransform: "none",
                    fontFamily: FONT,
                    fontWeight: 600,
                    fontSize: 14,
                    color: C.navy,
                    borderColor: C.line,
                    borderRadius: 999,
                    px: 3,
                    height: 44,
                    "&:hover": {
                      borderColor: C.navy,
                      bgcolor: "transparent",
                    },
                  }}
                >
                  Back to register
                </Button>

                <Button
                  variant="contained"
                  disableElevation
                  disabled={!confirmed}
                  onClick={handleAccept}
                  sx={{
                    textTransform: "none",
                    fontFamily: FONT,
                    fontWeight: 700,
                    fontSize: 14,
                    bgcolor: C.navy,
                    borderRadius: 999,
                    px: 3.5,
                    height: 44,
                    "&:hover": { bgcolor: C.navyHover },
                    "&.Mui-disabled": {
                      bgcolor: "#E2E8F0",
                      color: "#94A3B8",
                    },
                  }}
                >
                  Accept privacy policy
                </Button>
              </Stack>
            </Stack>
          </Container>
        </Box>
      </Box>
    </>
  );
};

export default PrivacyPage;