"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Eye,
  EyeOff,
  ArrowLeft,
  Building2,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Mail,
  User,
  Phone,
  Home,
  ChevronRight,
  HardHat,
  FileCheck2,
  BadgeCheck,
  Building,
  Clock,
  RefreshCw,
  AlertCircle,
  Check,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";

export type ModalMode =
  | "login"
  | "login-mfa"
  | "select-type"
  | "register-customer"
  | "register-vendor"
  | "verify-email"
  | "forgot";

interface ConsultationLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: ModalMode;
}

export default function ConsultationLoginModal({
  isOpen,
  onClose,
  defaultMode = "login",
}: ConsultationLoginModalProps) {
  const router = useRouter();
  const [mode, setMode] = useState<ModalMode>(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  // Customer Security & KYC Fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [govtId, setGovtId] = useState("");
  const [residenceType, setResidenceType] = useState("Resident Indian (Domestic)");
  const [propertyInterest, setPropertyInterest] = useState("Luxury Villas & Estates");
  const [customer2FA, setCustomer2FA] = useState(true);
  const [agreeCustomerTerms, setAgreeCustomerTerms] = useState(false);

  // Vendor Security & Business Compliance Fields
  const [companyName, setCompanyName] = useState("");
  const [authorizedSignatory, setAuthorizedSignatory] = useState("");
  const [gstin, setGstin] = useState("");
  const [panCin, setPanCin] = useState("");
  const [reraRegistration, setReraRegistration] = useState("");
  const [vendorType, setVendorType] = useState("Property Developer / Builder");
  const [businessAddress, setBusinessAddress] = useState("");
  const [vendorCategory, setVendorCategory] = useState("Residential Properties & Villas");
  const [annualTurnover, setAnnualTurnover] = useState("₹5 Cr - ₹25 Cr");
  const [vendorMFA, setVendorMFA] = useState(true);
  const [agreeVendorCode, setAgreeVendorCode] = useState(false);

  // OTP / MFA / Recovery State
  const [resetStep, setResetStep] = useState<"email" | "otp" | "new-password">("email");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [otpTimer, setOtpTimer] = useState(60);
  const [canResendOtp, setCanResendOtp] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [mfaChallengeToken, setMfaChallengeToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [otpVerificationState, setOtpVerificationState] = useState<
    "idle" | "verifying" | "success" | "error"
  >("idle");
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // 3D Card Interactive Tilt Physics (direct DOM update, zero React re-renders)
  const cardRef = useRef<HTMLDivElement>(null);
  const tiltRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(defaultMode);
      setResetStep("email");
      setOtp(["", "", "", "", "", ""]);
      setOtpTimer(60);
      setCanResendOtp(false);
      setOtpVerificationState("idle");
      setResetToken("");
      setMfaChallengeToken("");
      setStatusMessage(null);
      document.body.style.overflow = "hidden";
      router.prefetch("/dashboard/user");
      router.prefetch("/dashboard/vendor");
      router.prefetch("/dashboard/admin");
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen, defaultMode]);

  const isOtpInputVisible =
    (mode === "forgot" && resetStep === "otp") ||
    mode === "login-mfa" ||
    mode === "verify-email";

  // Live OTP Countdown Timer
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isOtpInputVisible && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => {
          if (prev <= 1) {
            setCanResendOtp(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isOtpInputVisible, otpTimer]);

  const handleOtpChange = (index: number, value: string) => {
    if (otpVerificationState !== "idle") {
      setOtpVerificationState("idle");
      setStatusMessage(null);
    }
    const cleaned = value.replace(/\D/g, "");
    if (!cleaned) {
      const nextOtp = [...otp];
      nextOtp[index] = "";
      setOtp(nextOtp);
      return;
    }
    const digit = cleaned.slice(-1);
    const nextOtp = [...otp];
    nextOtp[index] = digit;
    setOtp(nextOtp);

    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (otpVerificationState !== "idle") {
      setOtpVerificationState("idle");
      setStatusMessage(null);
    }
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setOtpVerificationState("idle");
    setStatusMessage(null);
    const pasteData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasteData) {
      const nextOtp = [...otp];
      for (let i = 0; i < pasteData.length; i++) {
        nextOtp[i] = pasteData[i];
      }
      setOtp(nextOtp);
      const focusIndex = Math.min(pasteData.length, 5);
      otpInputRefs.current[focusIndex]?.focus();
    }
  };

  const handleResendOtp = async () => {
    if (!canResendOtp || isSubmitting) return;
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      if (mode === "forgot") {
        const { ok, data } = await apiFetch<{ message?: string; error?: string }>(
          "/api/auth/forgot-password",
          {
            method: "POST",
            body: JSON.stringify({ email }),
          }
        );
        if (!ok) {
          setStatusMessage({ type: "error", text: data.error || "Unable to resend OTP." });
          return;
        }
        setOtpTimer(60);
        setCanResendOtp(false);
        setOtp(["", "", "", "", "", ""]);
        setOtpVerificationState("idle");
        setStatusMessage({
          type: "success",
          text: data.message || "A fresh 6-digit OTP has been issued.",
        });
      }
    } finally {
      setIsSubmitting(false);
      otpInputRefs.current[0]?.focus();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const cardRectRef = useRef<DOMRect | null>(null);

  const handleMouseEnter = () => {
    if (cardRef.current) {
      cardRectRef.current = cardRef.current.getBoundingClientRect();
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = cardRectRef.current ?? (cardRectRef.current = el.getBoundingClientRect());
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const tiltX = -(y / (rect.height / 2)) * 4;
    const tiltY = (x / (rect.width / 2)) * 4;
    const regMode = mode === "register-customer" || mode === "register-vendor";
    if (tiltRafRef.current !== null) cancelAnimationFrame(tiltRafRef.current);
    tiltRafRef.current = requestAnimationFrame(() => {
      tiltRafRef.current = null;
      if (!cardRef.current) return;
      cardRef.current.style.transform = regMode
        ? `rotateX(${tiltX * 0.2}deg) rotateY(${tiltY * 0.2}deg)`
        : `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
    });
  };

  const handleMouseLeave = () => {
    cardRectRef.current = null;
    if (tiltRafRef.current !== null) cancelAnimationFrame(tiltRafRef.current);
    const regMode = mode === "register-customer" || mode === "register-vendor";
    if (cardRef.current) {
      cardRef.current.style.transform = regMode
        ? "rotateX(0deg) rotateY(0deg)"
        : "perspective(1000px) rotateX(0deg) rotateY(0deg)";
    }
  };

  if (!isOpen) return null;

  const completeAuthenticatedEntry = (welcomeText: string, redirectPath = "/dashboard/user") => {
    setStatusMessage({ type: "success", text: welcomeText });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("anuradha-auth-changed"));
    }
    router.replace(redirectPath);
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setStatusMessage(null);

    const needsEmail =
      mode === "login" ||
      mode === "register-customer" ||
      mode === "register-vendor" ||
      mode === "verify-email" ||
      (mode === "forgot" && resetStep === "email");

    if (needsEmail && (!email || !email.includes("@"))) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid official email address.",
      });
      return;
    }

    if (mode === "login") {
      if (!password) {
        setStatusMessage({ type: "error", text: "Please enter your password." });
        return;
      }
      setIsSubmitting(true);
      try {
        const { ok, data } = await apiFetch<{
          mfaRequired?: boolean;
          challengeToken?: string;
          redirectPath?: string;
          message?: string;
          error?: string;
        }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });

        if (!ok) {
          setStatusMessage({ type: "error", text: data.error || "Sign-in failed." });
          return;
        }

        if (data.mfaRequired && data.challengeToken) {
          setMfaChallengeToken(data.challengeToken);
          setOtp(["", "", "", "", "", ""]);
          setOtpTimer(180);
          setCanResendOtp(false);
          setOtpVerificationState("idle");
          setMode("login-mfa");
          setStatusMessage({
            type: "info",
            text: data.message || "Enter your 6-digit MFA verification code.",
          });
          setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
          return;
        }

        completeAuthenticatedEntry(
          "Login verified! Redirecting to your workspace...",
          data.redirectPath || "/dashboard/user"
        );
      } catch {
        setStatusMessage({ type: "error", text: "Network error during login." });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === "login-mfa") {
      const code = otp.join("");
      if (code.length < 6) {
        setOtpVerificationState("error");
        setStatusMessage({ type: "error", text: "Enter the complete 6-digit MFA code." });
        return;
      }
      setIsSubmitting(true);
      setOtpVerificationState("verifying");
      try {
        const { ok, data } = await apiFetch<{
          authenticated?: boolean;
          redirectPath?: string;
          error?: string;
        }>("/api/auth/verify-mfa", {
          method: "POST",
          body: JSON.stringify({ challengeToken: mfaChallengeToken, otp: code }),
        });

        if (!ok || !data.authenticated) {
          setOtpVerificationState("error");
          setStatusMessage({ type: "error", text: data.error || "Invalid MFA code." });
          return;
        }

        setOtpVerificationState("success");
        completeAuthenticatedEntry(
          "MFA Verified! Entering your dashboard...",
          data.redirectPath || "/dashboard/user"
        );
      } catch {
        setOtpVerificationState("error");
        setStatusMessage({ type: "error", text: "Network error verifying MFA." });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === "register-customer") {
      if (password !== confirmPassword) {
        setStatusMessage({ type: "error", text: "Passwords do not match." });
        return;
      }
      if (!agreeCustomerTerms) {
        setStatusMessage({
          type: "error",
          text: "Please consent to the Private Client RERA & Data Privacy Terms.",
        });
        return;
      }

      setIsSubmitting(true);
      try {
        const { ok, data } = await apiFetch<{
          message?: string;
          error?: string;
          requiresEmailVerification?: boolean;
        }>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            accountType: "customer",
            fullName,
            email,
            phone,
            govtId,
            residenceType,
            propertyInterest,
            mfaEnabled: customer2FA,
            agreeTerms: agreeCustomerTerms,
            password,
            confirmPassword,
          }),
        });

        if (!ok) {
          setStatusMessage({ type: "error", text: data.error || "Customer registration failed." });
          return;
        }

        setOtp(["", "", "", "", "", ""]);
        setOtpTimer(600);
        setCanResendOtp(false);
        setOtpVerificationState("idle");
        setMode("verify-email");
        setStatusMessage({
          type: "success",
          text: data.message || "Customer account created! Enter the 6-digit verification code.",
        });
        setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
      } catch {
        setStatusMessage({ type: "error", text: "Network error during registration." });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === "register-vendor") {
      if (password !== confirmPassword) {
        setStatusMessage({ type: "error", text: "Passwords do not match." });
        return;
      }
      if (!agreeVendorCode) {
        setStatusMessage({
          type: "error",
          text: "Please certify compliance with the Vendor Safety & Quality Standards.",
        });
        return;
      }

      setIsSubmitting(true);
      try {
        const { ok, data } = await apiFetch<{ message?: string; error?: string }>(
          "/api/auth/register",
          {
            method: "POST",
            body: JSON.stringify({
              accountType: "vendor",
              companyName,
              authorizedSignatory,
              phone,
              email,
              gstin,
              cinMsme: panCin,
              reraRegistration,
              vendorType,
              businessAddress,
              vendorCategory,
              annualTurnover,
              mfaEnabled: vendorMFA,
              agreeCode: agreeVendorCode,
              password,
              confirmPassword,
            }),
          }
        );

        if (!ok) {
          setStatusMessage({ type: "error", text: data.error || "Vendor registration failed." });
          return;
        }

        setOtp(["", "", "", "", "", ""]);
        setOtpTimer(600);
        setCanResendOtp(false);
        setOtpVerificationState("idle");
        setMode("verify-email");
        setStatusMessage({
          type: "success",
          text: data.message || "Vendor account created! Verify your corporate email.",
        });
        setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
      } catch {
        setStatusMessage({ type: "error", text: "Network error during vendor registration." });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === "verify-email") {
      const code = otp.join("");
      if (code.length < 6) {
        setOtpVerificationState("error");
        setStatusMessage({ type: "error", text: "Enter the complete 6-digit verification code." });
        return;
      }
      setIsSubmitting(true);
      setOtpVerificationState("verifying");
      try {
        const { ok, data } = await apiFetch<{ verified?: boolean; error?: string; message?: string }>(
          "/api/auth/verify-email",
          {
            method: "POST",
            body: JSON.stringify({ email, otp: code }),
          }
        );
        if (!ok || !data.verified) {
          setOtpVerificationState("error");
          setStatusMessage({ type: "error", text: data.error || "Verification failed." });
          return;
        }
        setOtpVerificationState("success");
        setStatusMessage({
          type: "success",
          text: data.message || "Email verified! You may now sign in.",
        });
        setMode("login");
        setOtpVerificationState("idle");
        setPassword("");
      } catch {
        setOtpVerificationState("error");
        setStatusMessage({ type: "error", text: "Network error verifying email." });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === "forgot") {
      if (resetStep === "email") {
        setIsSubmitting(true);
        try {
          const { ok, data } = await apiFetch<{
            message?: string;
            error?: string;
            expiresInSeconds?: number;
          }>("/api/auth/forgot-password", {
            method: "POST",
            body: JSON.stringify({ email }),
          });
          if (!ok) {
            setStatusMessage({ type: "error", text: data.error || "Unable to issue OTP." });
            return;
          }
          setResetStep("otp");
          setOtpTimer(data.expiresInSeconds || 60);
          setCanResendOtp(false);
          setOtp(["", "", "", "", "", ""]);
          setOtpVerificationState("idle");
          setStatusMessage({
            type: "success",
            text: data.message || `If ${email} is registered, a 6-digit OTP has been issued.`,
          });
          setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
        } catch {
          setStatusMessage({ type: "error", text: "Network error requesting OTP." });
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      if (resetStep === "otp") {
        const enteredOtp = otp.join("");
        if (enteredOtp.length < 6) {
          setOtpVerificationState("error");
          setStatusMessage({
            type: "error",
            text: "Please enter the complete 6-digit OTP verification code.",
          });
          return;
        }

        setIsSubmitting(true);
        setOtpVerificationState("verifying");
        setStatusMessage({
          type: "info",
          text: "Verifying 6-digit cryptographic OTP token...",
        });

        try {
          const { ok, data } = await apiFetch<{
            verified?: boolean;
            resetToken?: string;
            error?: string;
          }>("/api/auth/verify-otp", {
            method: "POST",
            body: JSON.stringify({ email, otp: enteredOtp }),
          });

          if (!ok || !data.verified || !data.resetToken) {
            setOtpVerificationState("error");
            setStatusMessage({
              type: "error",
              text: data.error || "Invalid or expired OTP code.",
            });
            setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
            return;
          }

          setResetToken(data.resetToken);
          setOtpVerificationState("idle");
          setResetStep("new-password");
          setStatusMessage({
            type: "success",
            text: "One-Time Password verified! Create your new strong password.",
          });
        } catch {
          setOtpVerificationState("error");
          setStatusMessage({ type: "error", text: "Network error verifying OTP." });
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      if (resetStep === "new-password") {
        if (newPassword !== confirmNewPassword) {
          setStatusMessage({ type: "error", text: "Passwords do not match." });
          return;
        }

        setIsSubmitting(true);
        try {
          const { ok, data } = await apiFetch<{ reset?: boolean; error?: string; message?: string }>(
            "/api/auth/reset-password",
            {
              method: "POST",
              body: JSON.stringify({
                resetToken,
                newPassword,
                confirmNewPassword,
              }),
            }
          );
          if (!ok || !data.reset) {
            setStatusMessage({ type: "error", text: data.error || "Password reset failed." });
            return;
          }

          setStatusMessage({
            type: "success",
            text: data.message || "Password updated! Please sign in with your new password.",
          });
          setPassword("");
          setNewPassword("");
          setConfirmNewPassword("");
          setResetToken("");
          setMode("login");
          setResetStep("email");
        } catch {
          setStatusMessage({ type: "error", text: "Network error resetting password." });
        } finally {
          setIsSubmitting(false);
        }
        return;
      }
    }
  };

  const isRegisterMode = mode === "register-customer" || mode === "register-vendor";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fullpage-login-title"
      className="fixed inset-0 z-[100] w-screen h-[100dvh] min-h-[100dvh] bg-white flex flex-col md:flex-row overflow-y-auto md:overflow-hidden animate-fade-in"
    >
      {/* ── LEFT HALF: FULL-HEIGHT ARCHITECTURAL CYAN SKYSCRAPER ── */}
      <div
        className={`relative w-full h-28 sm:h-40 md:h-full bg-[#f1f6fa] shrink-0 overflow-hidden flex flex-col justify-between p-4 sm:p-6 md:p-10 select-none transition-all duration-150 ${
          isRegisterMode ? "md:w-[28%] lg:w-[26%]" : "md:w-1/2 lg:w-[48%]"
        }`}
      >
        <img
          src="/skyscraper-fullhd-clean.jpg"
          alt="Modern Cyan Glass Architectural Skyscraper"
          width={1200}
          height={1600}
          decoding="sync"
          fetchPriority="high"
          onError={(e) => {
            e.currentTarget.src = "/exact-building-clean.png";
          }}
          className="absolute inset-0 w-full h-full object-cover object-left-bottom transform scale-100 hover:scale-105 transition-transform duration-150 ease-out"
        />

        <div className="absolute inset-y-0 right-0 w-28 sm:w-44 lg:w-60 bg-gradient-to-r from-transparent via-white/50 to-white pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/95 border border-slate-200/80 shadow-sm w-fit">
          <Building2 className="w-4 h-4 text-[#ea580c]" />
          <span className="font-heading font-bold text-xs tracking-wider text-slate-800 uppercase">
            Anuradha Construction
          </span>
        </div>
      </div>

      {/* ── RIGHT HALF: CRISP WHITE VIEWPORT WITH 3D BLOCK CARD ── */}
      <div
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`w-full md:h-full flex-1 bg-white flex flex-col justify-between p-3 pb-20 sm:p-6 md:pb-8 lg:p-8 relative md:overflow-y-auto transition-all duration-150 ${
          isRegisterMode ? "md:w-[72%] lg:w-[74%]" : "md:w-1/2 lg:w-[52%]"
        }`}
      >
        <div className="flex items-center justify-between w-full mb-2 sm:mb-3 gap-2">
          <button
            onClick={onClose}
            type="button"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold shadow-sm transition-all active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Website</span>
          </button>

          <button
            onClick={onClose}
            type="button"
            aria-label="Close Login Screen"
            className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-sm shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className={`w-full mx-auto my-auto py-2 transition-all duration-300 ${
            isRegisterMode ? "max-w-[700px]" : mode === "select-type" ? "max-w-[520px]" : "max-w-[450px]"
          }`}
        >
          <div
            ref={cardRef}
            style={{
              transformStyle: isRegisterMode ? "flat" : "preserve-3d",
              transition: "transform 0.15s ease-out",
            }}
            className="w-full bg-white rounded-2xl sm:rounded-[28px] p-4 sm:p-8 md:p-9 shadow-[0_25px_60px_-15px_rgba(15,23,42,0.12),0_10px_20px_-5px_rgba(15,23,42,0.06),0_0_0_1px_rgba(226,232,240,0.9),inset_0_2px_4px_rgba(255,255,255,0.9)] transition-all duration-300 relative group"
          >
            <div className="mb-0.5">
              <span className="text-[#ea580c] font-semibold text-xs tracking-normal">
                Anuradha Portal
              </span>
            </div>

            {/* VIEW 1: SELECT ACCOUNT TYPE */}
            {mode === "select-type" && (
              <div className="animate-fade-in">
                <h1
                  id="fullpage-login-title"
                  className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2"
                >
                  Create an Account
                </h1>
                <p className="text-xs text-slate-500 mb-5">
                  Choose your account category to register with verified security protocols:
                </p>

                <div className="space-y-3.5 mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register-customer");
                      setStatusMessage(null);
                    }}
                    className="w-full text-left p-4 rounded-2xl border-2 border-slate-200 hover:border-[#ea580c] bg-slate-50/70 hover:bg-orange-50/40 shadow-[0_4px_0_#e2e8f0] hover:shadow-[0_4px_0_#ea580c] active:translate-y-1 active:shadow-none transition-all flex items-center justify-between group cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-500 to-[#ea580c] text-white flex items-center justify-center shrink-0 shadow-md">
                        <Home className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 group-hover:text-[#ea580c] transition-colors">
                            Customer Account
                          </span>
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-orange-100 text-[#ea580c]">
                            KYC Protected
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          For homebuyers, property investors & private consultation bookings with deed verification.
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-[#ea580c] group-hover:translate-x-1 transition-all shrink-0 ml-2" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMode("register-vendor");
                      setStatusMessage(null);
                    }}
                    className="w-full text-left p-4 rounded-2xl border-2 border-slate-200 hover:border-[#ea580c] bg-slate-50/70 hover:bg-orange-50/40 shadow-[0_4px_0_#e2e8f0] hover:shadow-[0_4px_0_#ea580c] active:translate-y-1 active:shadow-none transition-all flex items-center justify-between group cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-slate-800 to-slate-950 text-white flex items-center justify-center shrink-0 shadow-md">
                        <HardHat className="w-5 h-5 text-amber-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 group-hover:text-[#ea580c] transition-colors">
                            Vendor Account
                          </span>
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                            GST & B2B Audited
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          For material suppliers, contractors, architects & procurement tender bids.
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-[#ea580c] group-hover:translate-x-1 transition-all shrink-0 ml-2" />
                  </button>
                </div>

                <div className="text-center pt-2 border-t border-slate-100">
                  <p className="text-xs text-slate-500">
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => setMode("login")}
                      className="text-[#ea580c] font-bold hover:underline transition-colors ml-1 cursor-pointer"
                    >
                      Sign in
                    </button>
                  </p>
                </div>
              </div>
            )}

            {/* VIEW 2: LOGIN / MFA / REGISTER / VERIFY EMAIL / FORGOT PASSWORD */}
            {mode !== "select-type" && (
              <>
                <h1
                  id="fullpage-login-title"
                  className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-1"
                >
                  {mode === "login" && "Login"}
                  {mode === "login-mfa" && "Multi-Factor Verification"}
                  {mode === "register-customer" && "Customer Sign Up"}
                  {mode === "register-vendor" && "Vendor Registration"}
                  {mode === "verify-email" && "Verify Email Address"}
                  {mode === "forgot" && resetStep === "email" && "Request One-Time Password"}
                  {mode === "forgot" && resetStep === "otp" && "Enter One-Time Password"}
                  {mode === "forgot" && resetStep === "new-password" && "Set New Password"}
                </h1>

                <p className="text-xs sm:text-sm text-slate-500 mb-4 leading-relaxed">
                  {mode === "login" && "Enter your credentials to access your private enclave portfolio."}
                  {mode === "login-mfa" && `Enter the 6-digit MFA code issued for ${email}.`}
                  {mode === "register-customer" && "Complete verified KYC registration for deed access & private walkthroughs."}
                  {mode === "register-vendor" && "Empanel your contracting or material supply firm with GST compliance."}
                  {mode === "verify-email" && `Enter the 6-digit email verification code issued for ${email}.`}
                  {mode === "forgot" && resetStep === "email" && "Enter your registered email to receive a secure 6-digit One-Time Password."}
                  {mode === "forgot" && resetStep === "otp" && `Enter the 6-digit verification code dispatched to ${email}`}
                  {mode === "forgot" && resetStep === "new-password" && "Create a strong new password (min 10 chars, upper, lower, number, symbol)."}
                </p>

                {(mode === "register-customer" || mode === "register-vendor") && (
                  <div className="mb-5 p-1.5 rounded-2xl bg-slate-100/90 border border-slate-200/90 grid grid-cols-2 gap-1.5 sm:gap-2 text-[11px] sm:text-sm font-bold shadow-inner">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("register-customer");
                        setStatusMessage(null);
                      }}
                      className={`py-2 px-2 sm:px-3.5 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap ${
                        mode === "register-customer"
                          ? "bg-white text-[#ea580c] shadow-[0_2px_8px_rgba(0,0,0,0.08)] border border-slate-200/60 font-bold"
                          : "text-slate-600 hover:text-slate-900 font-medium"
                      }`}
                    >
                      <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-500 shrink-0" />
                      <span>Customer KYC</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMode("register-vendor");
                        setStatusMessage(null);
                      }}
                      className={`py-2 px-2 sm:px-3.5 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap ${
                        mode === "register-vendor"
                          ? "bg-white text-[#ea580c] shadow-[0_2px_8px_rgba(0,0,0,0.08)] border border-slate-200/60 font-bold"
                          : "text-slate-600 hover:text-slate-900 font-medium"
                      }`}
                    >
                      <HardHat className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-500 shrink-0" />
                      <span>Vendor B2B</span>
                    </button>
                  </div>
                )}

                {statusMessage && (
                  <div
                    role="alert"
                    className={`mb-4 p-3 rounded-xl text-xs sm:text-sm flex items-center gap-2.5 animate-fade-in ${
                      statusMessage.type === "success"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : statusMessage.type === "error"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {statusMessage.type === "success" && (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    )}
                    {statusMessage.type === "error" && (
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    )}
                    <span>{statusMessage.text}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* CUSTOMER REGISTRATION */}
                  {mode === "register-customer" && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Full Legal Name (as on Government ID) *
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Full Legal Name"
                            required
                            className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                          <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Personal Email Address *
                        </label>
                        <div className="relative">
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@company.com"
                            required
                            className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                          <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Mobile (for 2FA) *
                          </label>
                          <div className="relative">
                            <input
                              type="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="+91 98765 43210"
                              required
                              className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                            />
                            <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            PAN / Passport (KYC Identification)
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={govtId}
                              onChange={(e) => setGovtId(e.target.value.toUpperCase())}
                              placeholder="ABCDE1234F"
                              className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 uppercase font-mono focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                            />
                            <BadgeCheck className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Investor Residency Category
                          </label>
                          <select
                            value={residenceType}
                            onChange={(e) => setResidenceType(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all cursor-pointer"
                          >
                            <option value="Resident Indian (Domestic)">Resident Indian (Domestic)</option>
                            <option value="Non-Resident Indian (NRI)">Non-Resident Indian (NRI)</option>
                            <option value="Overseas Citizen (OCI/PIO)">Overseas Citizen (OCI/PIO)</option>
                            <option value="Institutional Investor">Institutional Investor</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Primary Property Interest
                          </label>
                          <select
                            value={propertyInterest}
                            onChange={(e) => setPropertyInterest(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all cursor-pointer"
                          >
                            <option value="Luxury Villas & Estates">Luxury Villas & Estates</option>
                            <option value="Sky Apartments & Penthouses">Sky Apartments & Penthouses</option>
                            <option value="Mansion Plots & Land">Mansion Plots & Land</option>
                            <option value="Gated Enclaves">Gated Enclaves</option>
                            <option value="Commercial Hubs">Commercial Hubs</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Security Password * (10+ chars)
                          </label>
                          <input
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Upper, lower, digit, symbol"
                            required
                            minLength={10}
                            className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Confirm Password *
                          </label>
                          <div className="relative">
                            <input
                              type={showPassword ? "text" : "password"}
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="Re-enter password"
                              required
                              minLength={10}
                              className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                              aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 hover:bg-slate-50 transition-colors cursor-pointer select-none text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={customer2FA}
                            onChange={(e) => setCustomer2FA(e.target.checked)}
                            className="rounded border-slate-300 text-[#ea580c] focus:ring-[#ea580c] w-4 h-4 shrink-0"
                          />
                          <span className="leading-snug">
                            Enable Email 2FA OTP multi-factor security on sign-in
                          </span>
                        </label>

                        <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 hover:bg-slate-50 transition-colors cursor-pointer select-none text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={agreeCustomerTerms}
                            onChange={(e) => setAgreeCustomerTerms(e.target.checked)}
                            className="rounded border-slate-300 text-[#ea580c] focus:ring-[#ea580c] w-4 h-4 shrink-0"
                          />
                          <span className="leading-snug">
                            I agree to RERA statutory disclosures, KYC verification terms & confidential investor protocols
                          </span>
                        </label>
                      </div>
                    </>
                  )}

                  {/* VENDOR REGISTRATION */}
                  {mode === "register-vendor" && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Registered Company / Firm Name *
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="Company Legal Name"
                            required
                            className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                          <Building className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Authorized Signatory Legal Name *
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={authorizedSignatory}
                              onChange={(e) => setAuthorizedSignatory(e.target.value)}
                              placeholder="Managing Director / Lead Partner"
                              required
                              className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                            />
                            <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Official Contact Phone *
                          </label>
                          <div className="relative">
                            <input
                              type="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="+91 80 4123 5678"
                              required
                              className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                            />
                            <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Official Corporate Email Address *
                        </label>
                        <div className="relative">
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="procure@company.com"
                            required
                            className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                          <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            GSTIN (15-Digit Tax ID) *
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={gstin}
                              onChange={(e) => setGstin(e.target.value.toUpperCase())}
                              placeholder="29ABCDE1234F1Z5"
                              required
                              maxLength={15}
                              className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 uppercase font-mono focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                            />
                            <FileCheck2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            CIN / MSME Registration ID
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={panCin}
                              onChange={(e) => setPanCin(e.target.value.toUpperCase())}
                              placeholder="U45200KA2020PTC123456"
                              className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 uppercase font-mono focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                            />
                            <BadgeCheck className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Seller / Property Discipline
                          </label>
                          <select
                            value={vendorCategory}
                            onChange={(e) => setVendorCategory(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all cursor-pointer"
                          >
                            <option value="Residential Properties & Villas">Residential Properties & Villas</option>
                            <option value="Open Plots & Residential Ventures">Open Plots & Residential Ventures</option>
                            <option value="Apartments & Flats">Apartments & Flats</option>
                            <option value="Commercial & Retail Spaces">Commercial & Retail Spaces</option>
                            <option value="Agricultural & Farmlands">Agricultural & Farmlands</option>
                            <option value="Structural Steel & Cement">Structural Steel & Cement</option>
                            <option value="Electrical & MEP Contracting">Electrical & MEP Contracting</option>
                            <option value="Architectural Glass & Facades">Architectural Glass & Facades</option>
                            <option value="Civil Concrete & Foundation">Civil Concrete & Foundation</option>
                            <option value="Interior Millwork & Finishes">Interior Millwork & Finishes</option>
                            <option value="Heavy Machinery & Crane Plant">Heavy Machinery & Crane Plant</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Vendor Entity Type
                          </label>
                          <select
                            value={vendorType}
                            onChange={(e) => setVendorType(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all cursor-pointer"
                          >
                            <option value="Property Developer / Builder">Property Developer / Builder</option>
                            <option value="Individual Property Owner">Individual Property Owner</option>
                            <option value="Land & Venture Promoter">Land & Venture Promoter</option>
                            <option value="Commercial Property Owner">Commercial Property Owner</option>
                            <option value="Authorized Channel Partner">Authorized Channel Partner</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            RERA Registration ID (Optional)
                          </label>
                          <input
                            type="text"
                            value={reraRegistration}
                            onChange={(e) => setReraRegistration(e.target.value.toUpperCase())}
                            placeholder="P0240000XXXX"
                            className="w-full h-11 px-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 uppercase font-mono focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Annual Financial Turnover Bracket
                          </label>
                          <select
                            value={annualTurnover}
                            onChange={(e) => setAnnualTurnover(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all cursor-pointer"
                          >
                            <option value="₹1 Cr - ₹5 Cr">₹1 Cr - ₹5 Cr</option>
                            <option value="₹5 Cr - ₹25 Cr">₹5 Cr - ₹25 Cr</option>
                            <option value="₹25 Cr - ₹100 Cr">₹25 Cr - ₹100 Cr</option>
                            <option value="₹100 Cr+">₹100 Cr+</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Registered Business Address
                        </label>
                        <input
                          type="text"
                          value={businessAddress}
                          onChange={(e) => setBusinessAddress(e.target.value)}
                          placeholder="Floor, Tower, Street, City, PIN"
                          className="w-full h-11 px-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                        />
                      </div>

                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-relaxed">
                        <strong>Admin Verification Policy:</strong> Vendor accounts start in <strong>PENDING</strong> status. After email verification, upload your compliance documents on the Pending Approval screen; Vendor Dashboard access unlocks once approved by Platform Admin.
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Portal Password * (10+ chars)
                          </label>
                          <input
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Upper, lower, digit, symbol"
                            required
                            minLength={10}
                            className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Confirm Password *
                          </label>
                          <div className="relative">
                            <input
                              type={showPassword ? "text" : "password"}
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="Re-enter password"
                              required
                              minLength={10}
                              className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                              aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 hover:bg-slate-50 transition-colors cursor-pointer select-none text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={vendorMFA}
                            onChange={(e) => setVendorMFA(e.target.checked)}
                            className="rounded border-slate-300 text-[#ea580c] focus:ring-[#ea580c] w-4 h-4 shrink-0"
                          />
                          <span className="leading-snug">
                            Enforce Multi-Factor Authentication (MFA) on tender bidding & RFPs
                          </span>
                        </label>

                        <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 hover:bg-slate-50 transition-colors cursor-pointer select-none text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={agreeVendorCode}
                            onChange={(e) => setAgreeVendorCode(e.target.checked)}
                            className="rounded border-slate-300 text-[#ea580c] focus:ring-[#ea580c] w-4 h-4 shrink-0"
                          />
                          <span className="leading-snug">
                            I certify compliance with IS Construction Safety, Tax & Anti-Corruption Codes
                          </span>
                        </label>
                      </div>
                    </>
                  )}

                  {/* LOGIN */}
                  {mode === "login" && (
                    <>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Email
                        </label>
                        <div className="relative">
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@company.com"
                            required
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8fafc] border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                          <Mail className="absolute right-3 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Password
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            required
                            className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#f8fafc] border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="flex justify-end pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setMode("forgot");
                            setResetStep("email");
                            setStatusMessage(null);
                          }}
                          className="text-[11px] text-[#ea580c] font-medium hover:underline transition-colors cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                    </>
                  )}

                  {/* FORGOT PASSWORD STEP 1: EMAIL */}
                  {mode === "forgot" && resetStep === "email" && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Registered Email Address *
                      </label>
                      <div className="relative">
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@company.com"
                          required
                          className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                        />
                        <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      </div>
                      <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
                        A single-use 6-digit One-Time Password with a 60-second expiration will be issued.
                      </p>
                    </div>
                  )}

                  {/* SHARED 6-DIGIT OTP INPUT VIEW (FORGOT OTP, LOGIN MFA, EMAIL VERIFICATION) */}
                  {isOtpInputVisible && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>
                          Account: <strong className="text-slate-800">{email}</strong>
                        </span>
                        {mode === "forgot" && (
                          <button
                            type="button"
                            onClick={() => {
                              setResetStep("email");
                              setOtpVerificationState("idle");
                              setStatusMessage(null);
                            }}
                            className="text-[#ea580c] font-semibold hover:underline cursor-pointer"
                          >
                            Change
                          </button>
                        )}
                      </div>

                      {otpVerificationState === "verifying" && (
                        <div className="flex flex-col items-center justify-center py-2 animate-fade-in">
                          <div className="relative w-12 h-12 flex items-center justify-center">
                            <div className="absolute inset-0 rounded-full border-4 border-orange-200 border-t-[#ea580c] animate-spin" />
                            <div
                              className="w-6 h-6 rounded-full border-2 border-slate-200 border-b-orange-600 animate-spin"
                              style={{ animationDirection: "reverse", animationDuration: "0.8s" }}
                            />
                          </div>
                          <span className="mt-2 text-xs font-bold text-orange-600 animate-pulse">
                            Verifying Cryptographic Token...
                          </span>
                        </div>
                      )}

                      {otpVerificationState === "success" && (
                        <div className="flex flex-col items-center justify-center py-2 animate-pop-in">
                          <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_24px_rgba(16,185,129,0.5)] border-4 border-emerald-100 animate-bounce">
                            <Check className="w-9 h-9 stroke-[3]" />
                          </div>
                          <span className="mt-2 text-sm font-extrabold text-emerald-600 tracking-wide">
                            Verified Successfully!
                          </span>
                        </div>
                      )}

                      {otpVerificationState === "error" && (
                        <div className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold animate-otp-shake">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>Invalid or expired verification code.</span>
                        </div>
                      )}

                      <div className="grid grid-cols-6 gap-1.5 sm:gap-2 pt-1 max-w-[340px] mx-auto w-full">
                        {otp.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={(el) => {
                              otpInputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={1}
                            value={digit}
                            onChange={(e) => handleOtpChange(idx, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                            onPaste={handleOtpPaste}
                            autoFocus={idx === 0}
                            aria-label={`OTP Digit ${idx + 1}`}
                            className={`w-full min-w-0 h-11 sm:h-14 text-center font-bold text-base sm:text-xl rounded-xl shadow-sm transition-all outline-none ${
                              otpVerificationState === "success"
                                ? "bg-emerald-50 border-2 border-emerald-500 text-emerald-700 shadow-[0_0_12px_rgba(16,185,129,0.3)]"
                                : otpVerificationState === "error"
                                ? "bg-rose-50 border-2 border-rose-500 text-rose-800 shadow-[0_0_12px_rgba(244,63,94,0.3)] animate-otp-shake"
                                : "bg-slate-50/90 border-2 border-slate-200 text-slate-900 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/15"
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <div className="flex items-center gap-1.5 font-medium text-slate-600">
                          <Clock
                            className={`w-4 h-4 ${
                              otpTimer > 0 ? "text-orange-500 animate-pulse" : "text-slate-400"
                            }`}
                          />
                          <span>
                            {otpTimer > 0 ? (
                              <>
                                Code expires in{" "}
                                <span className="font-mono font-bold text-orange-600">
                                  {Math.floor(otpTimer / 60)}:
                                  {(otpTimer % 60).toString().padStart(2, "0")}
                                </span>
                              </>
                            ) : (
                              <span className="text-rose-500 font-semibold">Code expired</span>
                            )}
                          </span>
                        </div>

                        {mode === "forgot" && (
                          <button
                            type="button"
                            onClick={handleResendOtp}
                            disabled={!canResendOtp || isSubmitting}
                            className={`flex items-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                              canResendOtp
                                ? "text-[#ea580c] hover:underline"
                                : "text-slate-300 cursor-not-allowed"
                            }`}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Resend OTP</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* FORGOT PASSWORD STEP 3: NEW PASSWORD */}
                  {mode === "forgot" && resetStep === "new-password" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          New Secure Password * (10+ chars)
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Upper, lower, digit, symbol"
                            required
                            minLength={10}
                            className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                          >
                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Confirm New Password *
                        </label>
                        <input
                          type={showNewPassword ? "text" : "password"}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          required
                          minLength={10}
                          className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-50/80 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-sm transition-all"
                        />
                      </div>
                    </div>
                  )}

                  {/* SUBMIT BUTTON */}
                  <button
                    type="submit"
                    disabled={isSubmitting || otpVerificationState === "success"}
                    className={`w-full mt-4 h-12 py-3 px-6 rounded-xl text-white font-bold text-sm sm:text-base tracking-wide transition-all duration-150 flex items-center justify-center gap-2 select-none cursor-pointer ${
                      otpVerificationState === "success"
                        ? "bg-emerald-600 shadow-[0_5px_0_#059669,0_12px_22px_rgba(16,185,129,0.3)]"
                        : otpVerificationState === "error"
                        ? "bg-rose-600 hover:bg-rose-700 shadow-[0_5px_0_#b91c1c,0_12px_22px_rgba(225,29,72,0.3)]"
                        : "bg-[#ea580c] hover:bg-[#d94e1b] shadow-[0_5px_0_#b43c08,0_12px_22px_rgba(234,88,12,0.28)]"
                    } active:translate-y-1 active:shadow-none disabled:opacity-85 disabled:cursor-not-allowed`}
                  >
                    {isSubmitting || otpVerificationState === "verifying" ? (
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        <span>Processing Securely...</span>
                      </div>
                    ) : otpVerificationState === "success" ? (
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-white text-emerald-600 flex items-center justify-center shadow-sm">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                        <span>Verified!</span>
                      </div>
                    ) : (
                      <span>
                        {mode === "login" && "Sign in"}
                        {mode === "login-mfa" && "Verify MFA & Enter Portal"}
                        {mode === "register-customer" && "Create Verified Customer Account"}
                        {mode === "register-vendor" && "Submit Vendor Empanelment"}
                        {mode === "verify-email" && "Verify Email Address"}
                        {mode === "forgot" && resetStep === "email" && "Request One-Time Password"}
                        {mode === "forgot" && resetStep === "otp" && "Verify OTP & Continue"}
                        {mode === "forgot" && resetStep === "new-password" && "Save New Password & Sign In"}
                      </span>
                    )}
                  </button>
                </form>

                <div className="mt-4 text-center text-xs text-slate-500">
                  {mode === "login" ? (
                    <p>
                      Don&apos;t have an account yet?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setMode("select-type");
                          setStatusMessage(null);
                        }}
                        className="text-[#ea580c] font-bold hover:underline transition-colors ml-0.5 cursor-pointer"
                      >
                        Register for free
                      </button>
                    </p>
                  ) : (
                    <div className="flex items-center justify-center gap-3">
                      {(mode === "register-customer" || mode === "register-vendor") && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setMode("select-type");
                              setStatusMessage(null);
                            }}
                            className="text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                          >
                            &larr; Change account type
                          </button>
                          <span>•</span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMode("login");
                          setResetStep("email");
                          setOtpVerificationState("idle");
                          setStatusMessage(null);
                        }}
                        className="text-[#ea580c] font-bold hover:underline transition-colors cursor-pointer"
                      >
                        Sign in
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
