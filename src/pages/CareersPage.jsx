import React, { useEffect, useState, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { BriefcaseBusiness, Code2, ArrowRight, ArrowUp, ArrowLeft } from "lucide-react";
import {
  Box, Container, Typography, Button, Stack, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Snackbar, Alert, CircularProgress, useMediaQuery,
} from "@mui/material";
import { styled, keyframes } from "@mui/material/styles";
import QuickksLogo from "../assets/quickks-logo.png";

const env = import.meta.env || {};
const CONTACT = { EMAIL: "connect@quickks.in" };

const FONT = '"Inter", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif';
const HEAD = '"Sora", "Inter", "Segoe UI", sans-serif';

const C = {
  forest: "#14283F", forest2: "#1D3D58", forest3: "#285B78",
  lime: "#19A994", limeDeep: "#128575", limeSoft: "#E7F6F2",
  cream: "#F6F8FB", muted: "#64748B", line: "#E2E8F0", text: "#1E293B",
  shadowHover: "0 12px 34px -16px rgba(20,40,63,0.26)",
  shadow: "0 2px 8px rgba(20,40,63,0.05), 0 12px 28px -18px rgba(20,40,63,0.18)",
};

const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(25,169,148,0.38); }
  70% { box-shadow: 0 0 0 8px rgba(25,169,148,0); }
  100% { box-shadow: 0 0 0 0 rgba(25,169,148,0); }
`;

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim()) && String(email).length <= 100;

const PrimaryButton = styled(Button)({
  background: C.forest, color: "#fff", borderRadius: 12, textTransform: "none",
  fontWeight: 700, fontFamily: FONT, fontSize: 15, padding: "10px 22px",
  boxShadow: "0 6px 16px -6px rgba(16,42,67,0.6)", transition: "all 0.2s ease",
  "&:hover": { background: C.forest2, transform: "translateY(-1px)" },
  "&.Mui-disabled": { background: "#E7E5DC", color: "#9A9A8E", boxShadow: "none" },
});

const AccentButton = styled(Button)({
  background: C.lime, color: C.forest, borderRadius: 12, textTransform: "none",
  fontWeight: 800, fontFamily: FONT, fontSize: 15, padding: "10px 22px",
  boxShadow: "0 8px 20px -8px rgba(25,169,148,0.42)", transition: "all 0.2s ease",
  "&:hover": { background: "#36BBA8", transform: "translateY(-1px)" },
});

const SoftButton = styled(Button)({
  background: "#fff", color: C.forest, border: `1px solid ${C.line}`, borderRadius: 12,
  textTransform: "none", fontWeight: 700, fontFamily: FONT, padding: "9px 22px",
  "&:hover": { background: C.cream, borderColor: C.forest },
});

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "12px", bgcolor: "#fff", fontFamily: FONT, fontSize: 15,
    "& fieldset": { borderColor: C.line },
    "&:hover fieldset": { borderColor: C.forest },
    "&.Mui-focused fieldset": { borderColor: C.forest, borderWidth: 2 },
  },
};

const Footer = lazy(() =>
  import("../components/Footer").catch(() => ({
    default: () => (
      <Box sx={{ py: 4, textAlign: "center", bgcolor: C.forest }}>
        <Typography sx={{ color: "rgba(255,255,255,0.6)", fontSize: 13, fontFamily: FONT }}>
          © {new Date().getFullYear()} Quickks. {CONTACT.EMAIL}
        </Typography>
      </Box>
    ),
  }))
);

const ROLES = [
  {
    title: "Frontend Developer",
    icon: <Code2 size={27} />,
    desc: "Create modern, responsive and engaging user interfaces for the Quickks platform.",
    skills: ["React.js", "JavaScript", "HTML5", "CSS3", "Material UI", "REST APIs"],
    button: "Apply for Frontend Role",
  },
  {
    title: "Backend Developer",
    icon: <BriefcaseBusiness size={27} />,
    desc: "Build secure APIs, manage databases and develop scalable backend services for Quickks.",
    skills: ["Java", "Spring Boot", "REST APIs", "MySQL", "JPA / Hibernate", "JWT"],
    button: "Apply for Backend Role",
  },
];

export default function CareersPage() {
  const navigate = useNavigate();
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");

  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });
  const [careerDialogOpen, setCareerDialogOpen] = useState(false);
  const [careerRole, setCareerRole] = useState("");
  const [careerForm, setCareerForm] = useState({ email: "", resume: null });
  const [careerSubmitting, setCareerSubmitting] = useState(false);

  // Page open hotana top la scroll
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const openCareerForm = (role) => {
    setCareerRole(role);
    setCareerForm({ email: "", resume: null });
    setCareerSubmitting(false);
    setCareerDialogOpen(true);
  };

  const handleCareerResume = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.(pdf|doc|docx)$/i.test(file.name)) {
      setSnackbar({ open: true, severity: "error", message: "Upload your resume in PDF, DOC or DOCX format." });
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSnackbar({ open: true, severity: "error", message: "Resume must be 5 MB or smaller." });
      event.target.value = "";
      return;
    }
    setCareerForm((v) => ({ ...v, resume: file }));
  };

  const handleCareerSubmit = (event) => {
    event.preventDefault();
    if (!isValidEmail(careerForm.email) || !careerForm.resume) return;
    setCareerSubmitting(true);
    const subject = encodeURIComponent(`Quickks Careers Application - ${careerRole}`);
    const body = encodeURIComponent(
      `Hello Quickks Hiring Team,\n\nI would like to apply for the ${careerRole} position.\n\nApplicant email: ${careerForm.email.trim()}\nResume file selected: ${careerForm.resume.name}\n\nI have attached my resume to this email.\n\nRegards`
    );
    setCareerDialogOpen(false);
    window.location.href = `mailto:${CONTACT.EMAIL}?subject=${subject}&body=${body}`;
    setSnackbar({ open: true, severity: "success", message: "Your email draft is opening. Please attach your selected resume and press Send in your email app." });
    setCareerForm({ email: "", resume: null });
    setCareerSubmitting(false);
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: C.cream, fontFamily: FONT, color: C.text }}>
      <Helmet>
        <title>Careers | Quickks – Frontend & Backend Developer Roles</title>
        <meta name="description" content="Join the Quickks technology team. We are hiring Frontend and Backend developers." />
        <link rel="canonical" href="https://www.quickks.in/careers" />
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Sora:wght@500;600;700;800&display=swap');`}</style>
      </Helmet>

      <style>{`
        .MuiDialog-paper { box-shadow: 0 24px 80px rgba(20,40,63,.18) !important; }
        .career-dialog-paper { max-width: 560px; }
        .career-upload-box label:focus-within { outline: 3px solid rgba(25,169,148,.22); outline-offset: 3px; }
        @media (max-width: 600px) { .career-dialog-paper { margin: 14px; width: calc(100% - 28px); } }
      `}</style>

      {/* Header */}
      <Box component="header" sx={{ position: "sticky", top: 0, zIndex: 1000, bgcolor: "rgba(255,255,255,0.92)", backdropFilter: "blur(14px)", borderBottom: `1px solid ${C.line}` }}>
        <Container maxWidth="lg">
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", py: 1.2 }}>
            <Box component="button" type="button" onClick={() => navigate("/")} aria-label="Quickks home" sx={{ display: "flex", alignItems: "center", gap: 1.1, background: "none", border: "none", cursor: "pointer", p: 0 }}>
              <Box component="img" src={QuickksLogo} alt="" sx={{ width: 34, height: 34, objectFit: "contain", bgcolor: "#fff", border: `1px solid ${C.line}`, borderRadius: "11px", p: "5px" }} />
              <Typography component="span" sx={{ fontFamily: HEAD, fontWeight: 800, fontSize: 22, letterSpacing: "-0.035em", color: C.forest, display: "inline-flex", alignItems: "baseline", lineHeight: 1 }}>
                Quickks<Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: C.lime, ml: "3px", display: "inline-block" }} />
              </Typography>
            </Box>
            <SoftButton size="small" startIcon={<ArrowLeft size={16} />} onClick={() => navigate("/")}>Back to home</SoftButton>
          </Box>
        </Container>
      </Box>

      {/* Hiring section */}
      <Box component="main" sx={{ pt: { xs: 4, md: 8 }, pb: { xs: 6, md: 10 } }}>
        <Container maxWidth="lg">
          <Box
            sx={{
              position: "relative", overflow: "hidden",
              borderRadius: { xs: "24px", md: "32px" },
              p: { xs: 2.5, sm: 4, md: 6 },
              background: `linear-gradient(135deg, ${C.forest} 0%, ${C.forest2} 65%, ${C.forest3} 100%)`,
              boxShadow: C.shadowHover,
              "&::before": { content: '""', position: "absolute", width: 280, height: 280, borderRadius: "50%", right: -90, top: -120, background: `radial-gradient(circle, ${C.lime}35, transparent 70%)`, pointerEvents: "none" },
              "&::after": { content: '""', position: "absolute", width: 220, height: 220, borderRadius: "50%", left: -100, bottom: -130, background: `radial-gradient(circle, ${C.lime}20, transparent 70%)`, pointerEvents: "none" },
            }}
          >
            <Box sx={{ position: "relative", zIndex: 1 }}>
              <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1, px: 1.8, py: 0.8, mb: 2.5, borderRadius: 999, bgcolor: "rgba(25,169,148,0.15)", border: `1px solid ${C.lime}70`, color: C.lime, fontSize: 12, fontWeight: 800, letterSpacing: 1.2, fontFamily: FONT }}>
                <BriefcaseBusiness size={15} />
                WE'RE HIRING
                <Box component="span" aria-hidden="true" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: C.lime, animation: reduced ? "none" : `${pulse} 2s infinite` }} />
              </Box>

              <Typography component="h1" sx={{ color: "#fff", fontFamily: HEAD, fontWeight: 800, fontSize: { xs: 30, sm: 38, md: 46 }, lineHeight: 1.15, letterSpacing: "-0.03em", maxWidth: 650, mb: 1.5 }}>
                Build the Future
                <Box component="span" sx={{ color: C.lime }}> with Quickks</Box>
              </Typography>

              <Typography sx={{ color: "rgba(255,255,255,0.75)", fontFamily: FONT, fontSize: { xs: 14, md: 16 }, lineHeight: 1.8, maxWidth: 650, mb: 4 }}>
                We're growing our technology team! Join Quickks and work with passionate people to build reliable, scalable and user-friendly digital experiences.
              </Typography>

              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" }, gap: 2.5 }}>
                {ROLES.map((role) => (
                  <Box
                    key={role.title}
                    sx={{
                      bgcolor: "#fff", border: `1px solid ${C.line}`, borderRadius: "22px",
                      p: { xs: 2.5, md: 3.2 }, display: "flex", flexDirection: "column",
                      transition: "all 0.25s ease",
                      "&:hover": { transform: "translateY(-6px)", borderColor: C.lime, boxShadow: `0 16px 35px rgba(0,0,0,0.2), 0 0 0 3px ${C.lime}45` },
                    }}
                  >
                    <Box sx={{ width: 54, height: 54, borderRadius: "16px", bgcolor: C.limeSoft, color: C.forest, display: "grid", placeItems: "center", mb: 2 }}>{role.icon}</Box>
                    <Typography component="h2" sx={{ fontFamily: HEAD, fontWeight: 800, fontSize: 22, color: C.forest, mb: 0.8 }}>{role.title}</Typography>
                    <Typography sx={{ fontFamily: FONT, color: C.muted, fontSize: 14, lineHeight: 1.7, mb: 2.2 }}>{role.desc}</Typography>
                    <Typography sx={{ color: C.forest, fontFamily: FONT, fontWeight: 800, fontSize: 13, mb: 1.2 }}>KEY SKILLS</Typography>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.9, mb: 3 }}>
                      {role.skills.map((skill) => (
                        <Box key={skill} sx={{ px: 1.3, py: 0.7, borderRadius: 2, bgcolor: C.cream, color: C.forest, border: `1px solid ${C.line}`, fontFamily: FONT, fontWeight: 600, fontSize: 12 }}>{skill}</Box>
                      ))}
                    </Box>
                    <Box sx={{ mt: "auto" }}>
                      <AccentButton fullWidth endIcon={<ArrowRight size={17} />} onClick={() => openCareerForm(role.title)} sx={{ py: 1.25 }}>
                        {role.button}
                      </AccentButton>
                    </Box>
                  </Box>
                ))}
              </Box>

              <Typography sx={{ textAlign: "center", color: "rgba(255,255,255,0.7)", fontFamily: FONT, fontSize: 13, mt: 3 }}>
                Questions about opportunities?{" "}
                <Box component="a" href={`mailto:${CONTACT.EMAIL}?subject=${encodeURIComponent("Quickks Enquiry")}`} sx={{ color: C.lime, fontWeight: 800, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
                  {CONTACT.EMAIL}
                </Box>
              </Typography>
            </Box>
          </Box>
        </Container>
      </Box>

      <Suspense fallback={<Box sx={{ py: 4, textAlign: "center", bgcolor: C.forest }}><CircularProgress size={24} sx={{ color: C.lime }} /></Box>}>
        <Footer />
      </Suspense>

      {/* Application dialog */}
      <Dialog
        open={careerDialogOpen}
        onClose={() => setCareerDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ className: "career-dialog-paper", sx: { borderRadius: "26px", overflow: "hidden" } }}
      >
        <style>{`
.career-dialog-accent{height:7px;background:linear-gradient(90deg,#14283F 0%,#19A994 100%)}
.career-dialog-paper{box-shadow:0 28px 90px rgba(5,24,39,.28)!important}
.career-application-form{padding:8px 10px 12px}
.career-dialog-title{padding:26px 28px 14px!important}
.career-modal-brand{display:inline-flex;align-items:center;gap:9px;padding:8px 13px;border-radius:999px;background:#E7F6F2;color:#14283F;font:800 11px/1.2 Inter,Arial,sans-serif;letter-spacing:1.1px}
.career-field-label{display:block;margin:0 0 9px;color:#102A43;font:700 13px Inter,Arial,sans-serif}
.career-field-label span{color:#d14343}
.career-upload-box{border:1.5px dashed #8bc7bc;border-radius:16px;background:linear-gradient(145deg,#fbfefd,#edf8f5);transition:border-color .2s,background .2s}
.career-upload-box:hover{border-color:#128575;background:#e7f6f2}
.career-upload-box input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.career-upload-box label{min-height:175px;padding:22px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;cursor:pointer}
.career-upload-icon{width:43px;height:43px;border-radius:13px;display:grid;place-items:center;background:#d9f1eb;color:#14283F}
.career-browse-button{margin-top:4px;padding:8px 15px;border-radius:8px;background:#14283F;color:white;font:700 12px Inter,Arial,sans-serif}
.career-dialog-actions{padding:14px 28px 24px!important;gap:10px}
@media(max-width:600px){.career-dialog-title{padding:22px 20px 12px!important}.career-dialog-actions{padding:12px 20px 20px!important;flex-direction:column-reverse;align-items:stretch}.career-dialog-actions button{width:100%}.career-application-form{padding:4px 4px 8px}}
        `}</style>
        <Box className="career-dialog-accent" />
        <Box component="form" onSubmit={handleCareerSubmit} className="career-application-form">
          <DialogTitle className="career-dialog-title" sx={{ fontFamily: HEAD, color: C.forest, fontWeight: 800 }}>
            <Box className="career-modal-brand"><BriefcaseBusiness size={20} /> QUICKKS CAREERS</Box>
            <Typography component="span" sx={{ display: "block", fontFamily: HEAD, fontWeight: 800, fontSize: { xs: 23, sm: 28 }, color: C.forest, mt: 1.5 }}>
              Apply for {careerRole}
            </Typography>
            <Typography component="span" sx={{ display: "block", color: C.muted, fontFamily: FONT, fontSize: 13, fontWeight: 400, mt: 1 }}>
              Enter your email and choose your resume. Submit to open an email draft addressed to our hiring team.
            </Typography>
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2.5} sx={{ pt: 1 }}>
              <Box>
                <Typography component="label" htmlFor="career-email" className="career-field-label">Email address <span>*</span></Typography>
                <TextField id="career-email" required fullWidth type="email" placeholder="name@example.com" value={careerForm.email} onChange={(e) => setCareerForm((v) => ({ ...v, email: e.target.value }))} inputProps={{ maxLength: 100 }} sx={fieldSx} />
              </Box>
              <Box>
                <Typography component="label" htmlFor="career-resume" className="career-field-label">Upload resume <span>*</span></Typography>
                <Box className="career-upload-box">
                  <input id="career-resume" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={handleCareerResume} required={!careerForm.resume} />
                  <label htmlFor="career-resume">
                    <Box className="career-upload-icon"><ArrowUp size={22} /></Box>
                    <Typography sx={{ color: C.forest, fontWeight: 800, fontSize: 14, fontFamily: FONT }}>{careerForm.resume?.name || "Choose your resume"}</Typography>
                    <Typography sx={{ color: C.muted, fontSize: 12, fontFamily: FONT }}>PDF, DOC or DOCX · Maximum 5 MB · Attach it in your email before sending</Typography>
                    <span className="career-browse-button">Browse files</span>
                  </label>
                </Box>
              </Box>
            </Stack>
            <Typography sx={{ color: C.muted, fontSize: 11.5, mt: 2, fontFamily: FONT }}>* Both fields are required.</Typography>
          </DialogContent>
          <DialogActions className="career-dialog-actions">
            <SoftButton type="button" onClick={() => setCareerDialogOpen(false)}>Cancel</SoftButton>
            <PrimaryButton type="submit" disabled={careerSubmitting || !isValidEmail(careerForm.email) || !careerForm.resume}>
              {careerSubmitting ? "Submitting…" : "Submit Application"} <ArrowRight size={16} style={{ marginLeft: 8 }} />
            </PrimaryButton>
          </DialogActions>
        </Box>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} anchorOrigin={{ vertical: "bottom", horizontal: "left" }}>
        <Alert severity={snackbar.severity} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} sx={{ borderRadius: "14px", fontWeight: 600 }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}