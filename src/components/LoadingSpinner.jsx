import React from "react";
import PropTypes from "prop-types";
import { motion, useReducedMotion } from "framer-motion";

export const SIZES = {
  xs: 16,
  sm: 24,
  md: 36,
  lg: 48,
  xl: 64,
};
export const COLORS = {
  primary: "#1976d2",
  secondary: "#64748b",
  success: "#16a34a",
  danger: "#dc2626",
  warning: "#f59e0b",
  white: "#ffffff",
  black: "#000000",
};

export const SPINNER_VARIANTS = [
  "circle",
  "dots",
  "pulse",
  "wave",
  "cube",
  "skeleton",
];

const spinnerStyles = `
@keyframes spinnerShimmer {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .loading-spinner-no-motion,
  .loading-spinner-no-motion * {
    animation: none !important;
    transition: none !important;
  }
}
`;

const LoadingSpinner = ({
  variant = "circle",
  size = "md",
  color = "primary",
  text = "Loading...",
  fullScreen = false,
  inline = false,
  className = "",
  style = {},
  speed = 1000,
  showText = false,
  textPosition = "bottom",
  overlay = false,
  opacity = 0.5,
  theme = "light",
  centered = true,
  ariaLabel = "Loading",
  backdropBlur = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const parsedSpeed = Number(speed);
  const safeSpeed = Math.max(
    100,
    Number.isFinite(parsedSpeed) && parsedSpeed > 0
      ? parsedSpeed
      : 1000
  );

  const parsedOpacity = Number(opacity);
  const safeOpacity = Math.min(
    1,
    Math.max(
      0,
      Number.isFinite(parsedOpacity) ? parsedOpacity : 0.5
    )
  );

  const parsedSize =
    typeof size === "number"
      ? size
      : SIZES[size] || SIZES.md;

  const spinnerSize =
    Number.isFinite(parsedSize) && parsedSize > 0
      ? parsedSize
      : SIZES.md;

  const colorValue =
    COLORS[color] || color || COLORS.primary;

  const shouldAnimate = !prefersReducedMotion;
  const duration = safeSpeed / 1000;

  const containerStyle = {
    display: inline ? "inline-flex" : "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    position: fullScreen ? "fixed" : "relative",
    inset: fullScreen ? 0 : undefined,
    zIndex: fullScreen ? 9999 : "auto",
    width: fullScreen ? "100%" : "auto",
    minHeight: fullScreen ? "100vh" : "auto",
    padding: fullScreen ? 20 : 0,
    background:
      fullScreen && overlay
        ? theme === "dark"
          ? `rgba(0, 0, 0, ${safeOpacity})`
          : `rgba(255, 255, 255, ${safeOpacity})`
        : "transparent",
    backdropFilter:
      backdropBlur && fullScreen
        ? "blur(6px)"
        : "none",
    textAlign: "center",
    ...style,
  };

  const renderCircle = () => (
    <motion.div
      aria-hidden="true"
      animate={
        shouldAnimate
          ? { rotate: 360 }
          : { rotate: 0 }
      }
      transition={
        shouldAnimate
          ? {
              duration,
              repeat: Infinity,
              ease: "linear",
            }
          : { duration: 0 }
      }
      style={{
        width: spinnerSize,
        height: spinnerSize,
        border: "4px solid rgba(128, 128, 128, 0.2)",
        borderTopColor: colorValue,
        borderRadius: "50%",
        boxSizing: "border-box",
      }}
    />
  );

  const renderDots = () => (
    <div
      aria-hidden="true"
      style={{
        display: "flex",
        alignItems: "center",
        gap: Math.max(4, spinnerSize / 8),
      }}
    >
      {[0, 1, 2].map((item) => (
        <motion.div
          key={item}
          animate={
            shouldAnimate
              ? {
                  y: [0, -spinnerSize / 3, 0],
                  opacity: [0.5, 1, 0.5],
                }
              : { y: 0, opacity: 1 }
          }
          transition={
            shouldAnimate
              ? {
                  duration,
                  repeat: Infinity,
                  delay: item * (duration / 5),
                  ease: "easeInOut",
                }
              : { duration: 0 }
          }
          style={{
            width: spinnerSize / 4,
            height: spinnerSize / 4,
            backgroundColor: colorValue,
            borderRadius: "50%",
          }}
        />
      ))}
    </div>
  );

  const renderPulse = () => (
    <motion.div
      aria-hidden="true"
      animate={
        shouldAnimate
          ? {
              scale: [0.7, 1, 0.7],
              opacity: [0.5, 1, 0.5],
            }
          : { scale: 1, opacity: 1 }
      }
      transition={
        shouldAnimate
          ? {
              duration,
              repeat: Infinity,
              ease: "easeInOut",
            }
          : { duration: 0 }
      }
      style={{
        width: spinnerSize,
        height: spinnerSize,
        backgroundColor: colorValue,
        borderRadius: "50%",
      }}
    />
  );

  const renderWave = () => (
    <div
      aria-hidden="true"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        height: spinnerSize,
      }}
    >
      {[0, 1, 2, 3, 4].map((item) => (
        <motion.div
          key={item}
          animate={
            shouldAnimate
              ? { scaleY: [0.4, 1, 0.4] }
              : { scaleY: 1 }
          }
          transition={
            shouldAnimate
              ? {
                  duration,
                  repeat: Infinity,
                  delay: item * (duration / 8),
                  ease: "easeInOut",
                }
              : { duration: 0 }
          }
          style={{
            width: Math.max(3, spinnerSize / 10),
            height: spinnerSize,
            backgroundColor: colorValue,
            borderRadius: 4,
          }}
        />
      ))}
    </div>
  );

  const renderCube = () => (
    <motion.div
      aria-hidden="true"
      animate={
        shouldAnimate
          ? { rotateX: 180, rotateY: 180 }
          : { rotateX: 0, rotateY: 0 }
      }
      transition={
        shouldAnimate
          ? {
              duration,
              repeat: Infinity,
              ease: "linear",
            }
          : { duration: 0 }
      }
      style={{
        width: spinnerSize,
        height: spinnerSize,
        backgroundColor: colorValue,
        borderRadius: 5,
        transformStyle: "preserve-3d",
        perspective: 500,
      }}
    />
  );

  const renderSkeleton = () => (
    <div
      aria-hidden="true"
      style={{
        width: spinnerSize * 2,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {[100, 80, 60].map((width, index) => (
        <div
          key={index}
          style={{
            height: index === 0 ? 12 : 8,
            width: `${width}%`,
            borderRadius: 6,
            background: shouldAnimate
              ? `linear-gradient(
                  90deg,
                  rgba(128,128,128,0.15) 25%,
                  rgba(128,128,128,0.35) 50%,
                  rgba(128,128,128,0.15) 75%
                )`
              : "rgba(128,128,128,0.2)",
            backgroundSize: "200% 100%",
            animation: shouldAnimate
              ? `spinnerShimmer ${duration}s linear infinite`
              : "none",
          }}
        />
      ))}
    </div>
  );


  const renderSpinner = () => {
    switch (variant) {
      case "dots":
        return renderDots();

      case "pulse":
        return renderPulse();

      case "wave":
        return renderWave();

      case "cube":
        return renderCube();

      case "skeleton":
        return renderSkeleton();

      case "circle":
      default:
        return renderCircle();
    }
  };

  const textStyle = {
    margin: 0,
    fontSize: 14,
    fontWeight: 500,
    color: theme === "dark" ? "#ffffff" : "#475569",
  };


  const spinnerContent = (
    <>
      <style>{spinnerStyles}</style>

      <div
        className={`${className} ${
          prefersReducedMotion ? "loading-spinner-no-motion" : ""
        }`.trim()}
        style={containerStyle}
        role="status"
        aria-live="polite"
        aria-label={ariaLabel}
      >
        {showText && textPosition === "top" && (
          <p style={textStyle}>{text}</p>
        )}

        {renderSpinner()}

        {showText && textPosition === "bottom" && (
          <p style={textStyle}>{text}</p>
        )}

        <span
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            padding: 0,
            margin: -1,
            overflow: "hidden",
            clip: "rect(0, 0, 0, 0)",
            whiteSpace: "nowrap",
            border: 0,
          }}
        >
          {ariaLabel}
        </span>
      </div>
    </>
  );

  if (centered && !inline) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          width: "100%",
          minHeight: fullScreen ? "100vh" : "auto",
        }}
      >
        {spinnerContent}
      </div>
    );
  }

  return spinnerContent;
};

LoadingSpinner.propTypes = {
  variant: PropTypes.oneOf(SPINNER_VARIANTS),
  size: PropTypes.oneOfType([
    PropTypes.oneOf(["xs", "sm", "md", "lg", "xl"]),
    PropTypes.number,
  ]),
  color: PropTypes.string,
  text: PropTypes.string,
  fullScreen: PropTypes.bool,
  inline: PropTypes.bool,
  className: PropTypes.string,
  style: PropTypes.object,
  speed: PropTypes.number,
  showText: PropTypes.bool,
  textPosition: PropTypes.oneOf(["top", "bottom"]),
  overlay: PropTypes.bool,
  opacity: PropTypes.number,
  theme: PropTypes.oneOf(["light", "dark"]),
  centered: PropTypes.bool,
  ariaLabel: PropTypes.string,
  backdropBlur: PropTypes.bool,
};

export default LoadingSpinner;
