"use client";

import React, { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  X,
  MessageSquare,
  Sparkles,
  Send,
  Compass,
  ArrowRight,
  ShieldCheck,
  Building,
  KeyRound,
  FileCheck2,
  HardHat,
  Home,
  Clock,
  ChevronDown,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";

interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  action?: {
    label: string;
    href?: string;
    onClickType?: "login" | "vendor" | "customer" | "forgot";
  };
  timestamp: string;
}

interface PredefinedFaq {
  category: string;
  question: string;
  shortLabel: string;
  icon: string;
  answer: string;
  action?: {
    label: string;
    onClickType?: "login" | "vendor" | "customer" | "forgot";
  };
}

const PREDEFINED_FAQS: PredefinedFaq[] = [
  {
    category: "Security & OTP",
    shortLabel: "1-Minute OTP Reset",
    icon: "🔐",
    question: "How does the 1-Minute OTP Password Reset work?",
    answer:
      "Our secure recovery flow issues a single-use 6-digit code protected by attempt limits and a 1-minute expiration countdown. Once verified, you can set a strong new password and all prior sessions are revoked.",
    action: {
      label: "Try OTP Reset on Login",
      onClickType: "forgot",
    },
  },
  {
    category: "Registration",
    shortLabel: "Vendor B2B Empanelment",
    icon: "🏢",
    question: "How do I register as a Vendor or Material Contractor?",
    answer:
      "Click 'Register for free' on the Portal Login screen and choose 'Vendor B2B'. Complete your Registered Company Name, Authorized Signatory, 15-digit GSTIN Tax ID, CIN/MSME registration, Contracting Trade (Steel, Facades, MEP), and Annual Turnover bracket to qualify for RERA tender bidding.",
    action: {
      label: "Open Vendor Registration",
      onClickType: "vendor",
    },
  },
  {
    category: "Registration",
    shortLabel: "Customer KYC Account",
    icon: "🏡",
    question: "How do I create a Verified Customer Account?",
    answer:
      "Select 'Customer KYC' under Free Registration. Provide your Full Legal Name (as on Government ID), verified email, contact phone, Government ID (Aadhaar / PAN / Passport), and Property Interest (Villas, Sky Mansions) to unlock certified masterplans and 3D dossiers.",
    action: {
      label: "Open Customer Sign Up",
      onClickType: "customer",
    },
  },
  {
    category: "Engineering",
    shortLabel: "Engineering Standards",
    icon: "🏗️",
    question: "What engineering and materials standards are used?",
    answer:
      "Anuradha Construction landmarks are engineered for generational durability using Fe-550D high-yield steel reinforcement, M40/M50 grade self-compacting concrete, seismic damping systems, triple-gasketed European acoustic fenestrations (38 dB acoustic isolation), and Italian Statuario marble shared enclaves.",
  },
  {
    category: "Architecture",
    shortLabel: "3D Masterplan Dossiers",
    icon: "📐",
    question: "Can I inspect the 3D architectural masterplans online?",
    answer:
      "Yes! Our interactive 3D site plans and cylindrical card carousels allow you to explore daylight orientation, micro-climatic wind flow simulations, and floor blueprints directly on the site in real-time.",
  },
  {
    category: "Concierge",
    shortLabel: "Book Private Consultation",
    icon: "📞",
    question: "How do I book a private architect consultation?",
    answer:
      "Click the golden 'Consultation →' pill in the top navigation bar or reach our executive desk at +91 80 4123 5678. Our senior master architects will curate a private blueprint walk-through tailored to your specifications.",
    action: {
      label: "Open Consultation Portal",
      onClickType: "login",
    },
  },
];

export default function BabyRobotChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<"bottom-right" | "bottom-left" | "top-right">("bottom-right");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [bubbleText, setBubbleText] = useState("Hi! I'm Anura 🤖");
  const [bubbleVisible, setBubbleVisible] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Initial welcome message
  useEffect(() => {
    setMessages([
      {
        id: "msg-welcome",
        sender: "bot",
        text: "Hello! 👋 I'm **Anura**, your personal 3D baby robot guide for Anuradha Construction. I travel across the entire application with you!\n\nClick any of the predefined questions below or type a message to learn about our landmark residences, vendor empanelment, or 1-minute OTP password recovery!",
        timestamp: "Just now",
      },
    ]);
  }, []);

  // Periodic bubble speech tips (paused when chat open or document hidden)
  useEffect(() => {
    if (isOpen) return;
    const speechTips = [
      "Hi! I'm Anura 🤖",
      "Need help with 1-Min OTP? 🔐",
      "Ask about Vendor or KYC! 🏢",
      "Explore Fe-550D Steel & M50 🏗️",
      "I travel across the entire app! 🚀",
      "Click me for instant answers! ✨",
    ];
    let idx = 0;
    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      idx = (idx + 1) % speechTips.length;
      setBubbleText(speechTips[idx]);
    }, 5500);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Auto-scroll messages to bottom
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [messages, isTyping, isOpen]);

  // Handle predefined FAQ click (instant 0ms reply)
  const handleFaqClick = (faq: PredefinedFaq) => {
    const nowLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: faq.question,
      timestamp: nowLabel,
    };
    const botMsg: ChatMessage = {
      id: `bot-${Date.now() + 1}`,
      sender: "bot",
      text: faq.answer,
      action: faq.action,
      timestamp: nowLabel,
    };

    setIsTyping(false);
    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  // Handle custom user text submit (instant 0ms reply)
  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = inputValue.trim();
    if (!query) return;

    const nowLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: query,
      timestamp: nowLabel,
    };

    setInputValue("");
    setIsTyping(false);

    let reply = "";
    let action: ChatMessage["action"] = undefined;
    const q = query.toLowerCase();

    if (q.includes("otp") || q.includes("password") || q.includes("reset") || q.includes("forgot")) {
      reply =
        "To reset your password with our secure **One-Time Password (OTP)**:\n1. Click 'Forgot Password?' on the Login screen.\n2. Enter your registered email and click 'Request One-Time Password'.\n3. A single-use 6-digit code with a **1-minute live countdown** is sent to your email.\n4. Enter the 6-digit code to verify and set your new password!";
      action = { label: "Go to Login & OTP", onClickType: "forgot" };
    } else if (q.includes("vendor") || q.includes("gst") || q.includes("contract") || q.includes("b2b")) {
      reply =
        "For **Vendor B2B Empanelment**, we require GSTIN (15-digit Tax ID), CIN or MSME registration, your contracting trade (Structural Steel, Concrete, MEP, Facades), and annual financial turnover bracket. Certified vendors receive priority access to multi-crore EPC tenders.";
      action = { label: "Open Vendor Registration", onClickType: "vendor" };
    } else if (q.includes("customer") || q.includes("kyc") || q.includes("register") || q.includes("account") || q.includes("signup")) {
      reply =
        "**Customer KYC Registration** unlocks private deed verification, high-resolution 3D walkthroughs, and personal architectural consultations. Simply enter your Legal Name, verified email, phone number, and Government ID.";
      action = { label: "Open Customer Sign Up", onClickType: "customer" };
    } else if (q.includes("steel") || q.includes("concrete") || q.includes("standard") || q.includes("fe-550d") || q.includes("m50") || q.includes("quality")) {
      reply =
        "Every Anuradha Construction project is built to generational engineering standards: **Fe-550D high-yield corrosion-resistant steel**, **M50 self-compacting concrete**, and seismic damping systems engineered to withstand severe geological tremors.";
    } else if (q.includes("consult") || q.includes("book") || q.includes("contact") || q.includes("phone") || q.includes("call")) {
      reply =
        "You can schedule a private 1-on-1 walkthrough with our chief architects! Click the golden 'Consultation →' pill in the top navbar or call our concierge desk at **+91 80 4123 5678**.";
      action = { label: "Open Consultation Enclave", onClickType: "login" };
    } else if (q.includes("hello") || q.includes("hi") || q.includes("hey") || q.includes("namaste")) {
      reply =
        "Hello there! 👋 I am **Anura**, your baby robot companion. I travel across all pages of the portal to assist you with landmark properties, vendor compliance, and account recovery. How may I help you today?";
    } else {
      reply =
        `Thank you for asking! Anuradha Construction is dedicated to luxury architectural craftsmanship. You can explore our **1-Minute OTP Recovery**, **Customer KYC**, **Vendor B2B Empanelment**, or **Structural Standards (Fe-550D Steel & M50 Concrete)**. Pick any predefined question below for instant answers!`;
    }

    const botMsg: ChatMessage = {
      id: `bot-${Date.now() + 1}`,
      sender: "bot",
      text: reply,
      action,
      timestamp: nowLabel,
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  // Travel robot to next corner of the screen
  const handleTravelScreen = () => {
    if (position === "bottom-right") {
      setPosition("bottom-left");
    } else if (position === "bottom-left") {
      setPosition("top-right");
    } else {
      setPosition("bottom-right");
    }
  };

  // Handle action click
  const handleActionClick = (action: ChatMessage["action"]) => {
    if (!action) return;
    const modeMap: Record<string, string> = {
      login: "login",
      vendor: "register-vendor",
      customer: "register-customer",
      forgot: "forgot",
    };
    const targetMode = action.onClickType ? modeMap[action.onClickType] || "login" : "login";

    if (window.location.pathname === "/") {
      window.dispatchEvent(
        new CustomEvent("open-consultation-modal", { detail: { mode: targetMode } })
      );
    } else {
      window.location.href = `/login?mode=${encodeURIComponent(targetMode)}`;
    }
  };

  const pathname = usePathname();
  const isLoginPage = pathname === "/login" || pathname === "/signin";

  const effectivePosition = position === "bottom-right" && isLoginPage ? "bottom-left" : position;

  // Position classes (Viewport-safe alignment across 320px-1920px; avoids covering mobile login forms)
  const getPositionClasses = () => {
    switch (effectivePosition) {
      case "bottom-left":
        return isLoginPage
          ? "bottom-3 right-3 md:right-auto md:bottom-10 md:left-14"
          : "bottom-3 left-3 sm:bottom-10 sm:left-10 md:left-14";
      case "top-right":
        return "top-20 right-3 sm:top-28 sm:right-10 md:right-14";
      case "bottom-right":
      default:
        return "bottom-3 right-3 sm:bottom-10 sm:right-12 md:right-16 lg:right-20";
    }
  };

  return (
    <aside aria-label="Anura AI Assistant" className={`fixed z-[90] transition-all duration-150 ease-out select-none ${getPositionClasses()}`}>
      {/* ══════════════════════════════════════════════════════════════════
          CHAT WINDOW MODAL
          ══════════════════════════════════════════════════════════════════ */}
      {isOpen && (
        <div
          role="dialog"
          aria-labelledby="anura-chat-title"
          className="mb-3 w-[calc(100vw-1.5rem)] max-w-[360px] sm:w-[410px] sm:max-w-[calc(100vw-3rem)] h-[min(520px,78dvh)] sm:h-[540px] sm:max-h-[85vh] bg-white/95 backdrop-blur-xl border border-slate-200/90 rounded-3xl shadow-[0_20px_60px_rgba(15,23,42,0.22),0_4px_16px_rgba(234,88,12,0.1)] flex flex-col overflow-hidden animate-pop-in text-slate-800"
        >
          {/* ── HEADER ── */}
          <div className="p-3.5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-center justify-between border-b border-slate-700/60 shadow-sm">
            <div className="flex items-center gap-2.5">
              {/* Cute 3D Mini Robot Avatar */}
              <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-white via-slate-100 to-slate-200 border border-white/60 p-1 shadow-md flex items-center justify-center">
                {/* Glowing cyan visor with blinking eyes */}
                <div className="w-7 h-5 rounded-lg bg-slate-900 border border-cyan-400/80 flex items-center justify-center gap-1 shadow-[0_0_8px_rgba(6,182,212,0.5)]">
                  <div className="w-1.5 h-2 rounded-full bg-cyan-400 shadow-[0_0_4px_#22d3ee] animate-eye-blink" />
                  <div className="w-1.5 h-2 rounded-full bg-cyan-400 shadow-[0_0_4px_#22d3ee] animate-eye-blink" />
                </div>
                {/* Glowing antenna dot */}
                <div className="absolute -top-1 right-2 w-2 h-2 rounded-full bg-amber-400 border border-white shadow-[0_0_6px_#f59e0b] animate-ping" />
              </div>

              <div>
                <div className="flex items-center gap-1.5">
                  <h3 id="anura-chat-title" className="text-sm font-extrabold tracking-tight text-white flex items-center gap-1">
                    Anura AI
                    <span className="text-[10px] bg-orange-500/90 text-white px-1.5 py-0.2 rounded-full font-semibold">
                      3D Bot
                    </span>
                  </h3>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-cyan-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Travels Entire App • Online</span>
                </div>
              </div>
            </div>

            {/* Header Control Buttons */}
            <div className="flex items-center gap-1.5">
              {/* Travel Button */}
              <button
                type="button"
                onClick={handleTravelScreen}
                title="Make Baby Robot travel across screen corners"
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer text-xs flex items-center gap-1 border border-slate-700"
              >
                <span>🚀</span>
                <span className="hidden sm:inline text-[10px] font-bold">Travel</span>
              </button>

              {/* Reset Chat */}
              <button
                type="button"
                onClick={() => {
                  setMessages([
                    {
                      id: `reset-${Date.now()}`,
                      sender: "bot",
                      text: "Chat refreshed! Feel free to click any predefined questions below or ask Anura anything.",
                      timestamp: "Just now",
                    },
                  ]);
                }}
                title="Reset Conversation"
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Minimize Chatbot"
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition-colors cursor-pointer border border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ── MESSAGES CONTAINER ── */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-gradient-to-b from-slate-50/70 via-white to-slate-50/50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.sender === "user" ? "justify-end" : "justify-start"} animate-fade-in`}
              >
                {msg.sender === "bot" && (
                  <div className="w-7 h-7 shrink-0 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center p-1 shadow-sm mt-0.5">
                    <div className="w-5 h-3.5 rounded bg-slate-950 flex items-center justify-center gap-0.5 border border-cyan-400/60">
                      <div className="w-1 h-1 rounded-full bg-cyan-400" />
                      <div className="w-1 h-1 rounded-full bg-cyan-400" />
                    </div>
                  </div>
                )}

                <div
                  className={`max-w-[82%] p-3 rounded-2xl text-xs sm:text-[13px] leading-relaxed shadow-sm ${
                    msg.sender === "user"
                      ? "bg-[#ea580c] text-white rounded-tr-sm"
                      : "bg-white border border-slate-200/90 text-slate-800 rounded-tl-sm shadow-[0_2px_8px_rgba(0,0,0,0.03)]"
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>

                  {/* Action Link / Button if provided */}
                  {msg.action && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => handleActionClick(msg.action)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ea580c] hover:bg-[#d94e1b] text-white text-[11px] font-bold shadow-sm transition-all cursor-pointer"
                      >
                        <span>{msg.action.label}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <span
                    className={`block mt-1 text-[10px] ${
                      msg.sender === "user" ? "text-orange-200 text-right" : "text-slate-400 text-left"
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>
              </div>
            ))}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex items-center gap-2 text-slate-500 text-xs animate-fade-in">
                <div className="w-6 h-6 rounded-lg bg-slate-900 flex items-center justify-center border border-cyan-400/40">
                  <div className="w-1 h-1 rounded-full bg-cyan-400 animate-ping" />
                </div>
                <div className="p-2.5 rounded-2xl bg-white border border-slate-200 flex items-center gap-1.5 shadow-sm">
                  <span className="text-[11px] font-semibold text-slate-600">Anura is thinking</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ea580c] animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ea580c] animate-bounce [animation-delay:0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ea580c] animate-bounce [animation-delay:0.4s]" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* ── PREDEFINED QUESTIONS QUICK ACCESS TRAY ── */}
          <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 overflow-x-auto select-none no-scrollbar">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 px-1">
              <Sparkles className="w-3 h-3 text-orange-500" />
              <span>Predefined Questions (Click for Answer):</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {PREDEFINED_FAQS.map((faq, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleFaqClick(faq)}
                  className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-orange-50 border border-slate-200/90 hover:border-orange-300 text-slate-700 hover:text-[#ea580c] text-xs font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>{faq.icon}</span>
                  <span>{faq.shortLabel}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── INPUT SUBMISSION FORM ── */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 bg-white border-t border-slate-200/80 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask Anura anything about our application..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/90 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#ea580c] focus:ring-4 focus:ring-orange-500/10 shadow-inner transition-all outline-none"
            />
            <button
              type="submit"
              disabled={!inputValue.trim()}
              aria-label="Send message"
              className="w-10 h-10 rounded-xl bg-[#ea580c] hover:bg-[#d94e1b] text-white flex items-center justify-center shadow-md active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          3D CUTE WHITE BABY ROBOT LAUNCHER / CHARACTER
          ══════════════════════════════════════════════════════════════════ */}
      <div className="relative flex flex-col items-center">
        {/* Playful Floating Speech Bubble (Desktop/Tablet only so it never obscures mobile forms/cards) */}
        {!isOpen && bubbleVisible && (
          <div
            className={`hidden sm:block absolute -top-14 z-20 pointer-events-auto max-w-[calc(100vw-2rem)] ${
              effectivePosition === "bottom-left"
                ? "left-1/2 -translate-x-1/2"
                : "right-auto left-1/2 -translate-x-1/2"
            }`}
          >
            <div className="relative whitespace-nowrap px-3.5 py-1.5 rounded-full bg-slate-900/95 text-white text-xs font-bold shadow-[0_10px_25px_rgba(0,0,0,0.35)] border border-amber-400/50 flex items-center gap-2">
              <span className="flex items-center gap-1.5 truncate">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block shrink-0" />
                {bubbleText}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setBubbleVisible(false);
                }}
                aria-label="Close tooltip"
                className="text-slate-400 hover:text-white ml-0.5 text-xs font-extrabold cursor-pointer px-1 shrink-0"
              >
                ×
              </button>
              {/* Speech bubble tail pointing straight at the robot's antenna star */}
              <div
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-slate-900 border-r border-b border-amber-400/50 rotate-45"
              />
            </div>
          </div>
        )}

        {/* ── THE 3D CUTE BABY ROBOT AVATAR BUTTON ── */}
        <button
          type="button"
          onClick={() => {
            setIsOpen(!isOpen);
            setBubbleVisible(false);
          }}
          aria-label="Open 3D Baby Robot Chatbot"
          className="group relative cursor-pointer outline-none focus:outline-none transition-transform duration-150"
        >
          {/* Bobbing 3D Robot Container */}
          <div className="relative">
            {/* Cute 3D White Baby Robot SVG Sculpture */}
            <svg
              width={80}
              height={80}
              className="w-12 h-12 sm:w-20 sm:h-20 drop-shadow-[0_12px_20px_rgba(15,23,42,0.35)] transition-transform duration-150 group-hover:scale-105"
              viewBox="0 0 100 100"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                {/* 3D Glossy White Head Radial Gradient */}
                <radialGradient id="head3D" cx="35%" cy="30%" r="65%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="55%" stopColor="#f8fafc" />
                  <stop offset="85%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#94a3b8" />
                </radialGradient>

                {/* 3D Chubby Body Gradient */}
                <radialGradient id="body3D" cx="35%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="60%" stopColor="#f1f5f9" />
                  <stop offset="90%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#64748b" />
                </radialGradient>

                {/* Soft Cheeks Blush Glow (GPU-friendly opacity halo, no feGaussianBlur) */}
                <radialGradient id="blushSoft" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fb7185" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* ── ANTENNA WITH GOLDEN SPARKLE STAR BEACON ── */}
              <path d="M 50 18 L 50 9" stroke="#94a3b8" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="50" cy="13" r="2" fill="#cbd5e1" />
              {/* Cute 4-Point Golden Star */}
              <g className="animate-antenna-pulse">
                <circle cx="50" cy="8" r="6" fill="#fbbf24" opacity="0.22" />
                <path
                  d="M 50 2 Q 52 7 57 8 Q 52 9 50 14 Q 48 9 43 8 Q 48 7 50 2 Z"
                  fill="#fbbf24"
                />
                <circle cx="50" cy="8" r="2.8" fill="#f59e0b" />
                <circle cx="50" cy="8" r="1.2" fill="#ffffff" />
              </g>

              {/* ── ROUNDED 3D HEADPHONES / EAR PUFFS ── */}
              {/* Left Ear */}
              <rect x="14" y="24" width="7" height="19" rx="3.5" fill="#ea580c" stroke="#f97316" strokeWidth="0.8" />
              <rect x="16" y="27" width="3" height="13" rx="1.5" fill="#fef08a" opacity="0.9" />
              {/* Right Ear */}
              <rect x="79" y="24" width="7" height="19" rx="3.5" fill="#ea580c" stroke="#f97316" strokeWidth="0.8" />
              <rect x="81" y="27" width="3" height="13" rx="1.5" fill="#fef08a" opacity="0.9" />

              {/* ── 3D GLOSSY WHITE SPHERICAL CHIBI HEAD ── */}
              <circle cx="50" cy="34" r="30" fill="url(#head3D)" stroke="#ffffff" strokeWidth="1.2" />
              {/* Head Curved Specular Highlight */}
              <ellipse cx="42" cy="18" rx="15" ry="6" fill="#ffffff" opacity="0.85" />
              <ellipse cx="38" cy="16" rx="6" ry="2.5" fill="#ffffff" opacity="0.95" />

              {/* ── HIGH-TECH CURVED GLASS VISOR ── */}
              <rect x="25" y="24" width="50" height="20" rx="10" fill="#090d16" stroke="#1e293b" strokeWidth="1.2" />
              {/* Glass Visor Curved Sheen Reflection */}
              <path d="M 27 26 Q 50 23 73 26 Q 68 31 32 31 Z" fill="#ffffff" opacity="0.22" />

              {/* ── KAWAII CYAN LED EYES (ANIMATED BLINK + SPARKLE CATCHLIGHTS) ── */}
              <g className="animate-eye-blink">
                {/* Left Eye */}
                <ellipse cx="38" cy="34" rx="6.2" ry="8" fill="#22d3ee" opacity="0.22" />
                <ellipse cx="38" cy="34" rx="4.5" ry="6.5" fill="#22d3ee" />
                {/* Left Eye Dual Catchlights (Pixar/Anime sparkle) */}
                <circle cx="36.5" cy="31.5" r="2.2" fill="#ffffff" />
                <circle cx="39.8" cy="36.5" r="1.1" fill="#ffffff" />

                {/* Right Eye */}
                <ellipse cx="62" cy="34" rx="6.2" ry="8" fill="#22d3ee" opacity="0.22" />
                <ellipse cx="62" cy="34" rx="4.5" ry="6.5" fill="#22d3ee" />
                {/* Right Eye Dual Catchlights */}
                <circle cx="60.5" cy="31.5" r="2.2" fill="#ffffff" />
                <circle cx="63.8" cy="36.5" r="1.1" fill="#ffffff" />
              </g>

              {/* ── SWEET ROSY CYBER-BLUSH ── */}
              <ellipse cx="31" cy="39" rx="4.2" ry="2" fill="url(#blushSoft)" />
              <ellipse cx="69" cy="39" rx="4.2" ry="2" fill="url(#blushSoft)" />

              {/* ── CUTE SMILING ARC ── */}
              <path
                d="M 46 38.5 Q 50 42 54 38.5"
                stroke="#22d3ee"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
                opacity="0.9"
              />

              {/* ── 3D CHUBBY PORCELAIN BODY ── */}
              <ellipse cx="50" cy="67" rx="23" ry="18" fill="url(#body3D)" stroke="#f8fafc" strokeWidth="0.8" />
              {/* Tummy Specular Soft Highlight */}
              <ellipse cx="44" cy="62" rx="14" ry="9" fill="#ffffff" opacity="0.6" />

              {/* ── PULSING HEART POWER CORE ── */}
              <rect x="42" y="59" width="16" height="12" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />
              <g className="animate-heart-pulse">
                <path
                  d="M 50 63 C 50 61 47 60 45.5 62 C 44 64 46 66.5 50 69 C 54 66.5 56 64 54.5 62 C 53 60 50 61 50 63 Z"
                  fill="#ea580c"
                />
                <circle cx="50" cy="65" r="1.5" fill="#ffffff" />
              </g>

              {/* ── CHUBBY ARMS ── */}
              {/* Left Arm: Resting on cute tummy */}
              <path d="M 28 64 Q 22 70 26 75" stroke="url(#body3D)" strokeWidth="6.5" strokeLinecap="round" />
              <circle cx="26" cy="76" r="3.2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />

              {/* Right Arm: ACTIVELY WAVING HELLO (ANIMATED!) */}
              <g className="animate-robot-wave">
                <path d="M 72 63 Q 82 58 83 49" stroke="url(#body3D)" strokeWidth="6.5" strokeLinecap="round" />
                {/* Waving Mitten Hand with Tiny Thumb */}
                <circle cx="83" cy="47" r="4.2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
                <circle cx="79.5" cy="48" r="1.8" fill="#ffffff" />
                {/* Cute greeting fingers line */}
                <path d="M 81 44 L 83 42" stroke="#94a3b8" strokeWidth="1" strokeLinecap="round" />
              </g>

              {/* ── FLOATING ANTI-GRAVITY PROPULSION RING ── */}
              <ellipse cx="50" cy="83" rx="14" ry="4.5" fill="#1e293b" stroke="#ea580c" strokeWidth="1.2" />

              {/* Glowing Cyan Thruster Rocket Flame */}
              <path
                d="M 43 85 Q 50 98 57 85"
                fill="#22d3ee"
                opacity="0.9"
                className="animate-thruster"
              />
              <path d="M 46 85 Q 50 92 54 85" fill="#ffffff" />

              {/* Ambient Floating Sparkle Particles */}
              <circle cx="18" cy="45" r="1.5" fill="#22d3ee" opacity="0.75" className="animate-ping" />
              <circle cx="82" cy="78" r="1.2" fill="#fbbf24" opacity="0.8" className="animate-pulse" />
            </svg>
          </div>

          {/* Dynamic Floating Shadow Beneath */}
          <div className="w-16 h-3 bg-slate-950/45 rounded-full blur-xs mx-auto animate-robot-shadow mt-1" />

          {/* Online Notification Pill / Ping */}
          <span className="absolute bottom-2 right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-white shadow-sm" />
          </span>
        </button>
      </div>
    </aside>
  );
}
