"use client";

import React, { useEffect, useState } from "react";

interface CinematicIntroProps {
  onComplete: () => void;
}

export default function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const [visible, setVisible] = useState(true);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    const timer = setTimeout(() => {
      setFadeOut(true);
      finishTimer = setTimeout(() => {
        setVisible(false);
        onComplete();
      }, 400);
    }, 950);

    return () => {
      clearTimeout(timer);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [onComplete]);

  const dismissNow = () => {
    setFadeOut(true);
    setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 250);
  };

  if (!visible) return null;

  return (
    <div
      onClick={dismissNow}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "#050C18",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity: fadeOut ? 0 : 1,
        transition: "opacity 0.4s cubic-bezier(0.4,0,0.2,1)",
        pointerEvents: fadeOut ? "none" : "all",
        cursor: "pointer",
      }}
    >
      {/* Radial Gold Glow Background (Cafe 3D Scroll Style) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse 60% 45% at 50% 50%, rgba(212,167,44,0.16) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Top Rule Line */}
      <div
        style={{
          width: "44px",
          height: "1px",
          background: "rgba(255,255,255,0.2)",
          marginBottom: "36px",
          animation: "preloader-rise 0.8s ease 0.1s forwards",
          opacity: 0,
        }}
      />

      {/* ANURADHA Wordmark with Shimmer */}
      <div
        style={{
          animation: "preloader-rise 1s cubic-bezier(0.16,1,0.3,1) 0.15s forwards",
          opacity: 0,
          textAlign: "center",
          marginBottom: "4px",
        }}
      >
        <p
          style={{
            fontFamily: "var(--font-manrope)",
            fontSize: "clamp(2.5rem, 6.5vw, 4.8rem)",
            fontWeight: 800,
            letterSpacing: "0.35em",
            textTransform: "uppercase",
            color: "transparent",
            backgroundImage: "linear-gradient(135deg, #ffffff 0%, #D4A72C 38%, #ffffff 60%, #F5E3A1 100%)",
            backgroundClip: "text",
            WebkitBackgroundClip: "text",
            backgroundSize: "200% 100%",
            animation: "preloader-shimmer 2.5s ease infinite",
            margin: 0,
            lineHeight: 1,
          }}
        >
          ANURADHA
        </p>
      </div>

      {/* Center Divider Line */}
      <div
        style={{
          width: "180px",
          height: "1px",
          background: "linear-gradient(to right, transparent, rgba(212,167,44,0.45), transparent)",
          margin: "18px 0",
          animation: "preloader-rise 0.8s ease 0.35s forwards",
          opacity: 0,
        }}
      />

      {/* Subtitle */}
      <p
        style={{
          fontFamily: "var(--font-inter)",
          fontSize: "10px",
          fontWeight: 600,
          letterSpacing: "0.55em",
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.5)",
          animation: "preloader-rise 0.8s ease 0.45s forwards",
          opacity: 0,
          margin: 0,
          marginBottom: "44px",
        }}
      >
        Construction & Architecture
      </p>

      {/* Progress Bar */}
      <div
        style={{
          width: "140px",
          height: "2px",
          background: "rgba(255,255,255,0.08)",
          position: "relative",
          overflow: "hidden",
          animation: "preloader-rise 0.8s ease 0.55s forwards",
          opacity: 0,
          borderRadius: "2px",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(to right, #D4A72C, #F5E3A1)",
            transformOrigin: "left",
            animation: "preloader-bar 0.85s cubic-bezier(0.4,0,0.2,1) 0.1s forwards",
            transform: "scaleX(0)",
          }}
        />
      </div>

      {/* Loading Label */}
      <p
        style={{
          marginTop: "16px",
          fontFamily: "var(--font-inter)",
          fontSize: "9px",
          letterSpacing: "0.4em",
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.3)",
          animation: "preloader-rise 0.8s ease 0.65s forwards",
          opacity: 0,
        }}
      >
        Loading Landmark
      </p>
    </div>
  );
}
