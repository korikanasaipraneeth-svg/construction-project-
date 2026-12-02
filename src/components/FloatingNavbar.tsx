"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTheme } from "./ThemeContext";
import {
  Sun,
  Moon,
  Menu,
  X,
  ArrowRight,
  PhoneCall,
  Home,
  Building2,
  Compass,
  Layers,
  Mail,
} from "lucide-react";
import type { ModalMode } from "./ConsultationLoginModal";
import { apiFetch } from "@/lib/client-api";

const ConsultationLoginModal = dynamic(() => import("./ConsultationLoginModal"), {
  ssr: false,
});

interface FloatingNavbarProps {
  onOpenConsultation?: () => void;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { name: "Home", href: "#hero", icon: Home },
  { name: "About", href: "#about", icon: Building2 },
  { name: "Vision", href: "#vision", icon: Compass },
  { name: "Projects", href: "#projects", icon: Layers },
  { name: "Contact", href: "#contact", icon: Mail },
];

export default function FloatingNavbar({
  onOpenConsultation,
}: FloatingNavbarProps = {}) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [activeSection, setActiveSection] = useState("hero");
  const activeSectionRef = useRef("hero");
  const [activeIndex, setActiveIndex] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [modalDefaultMode, setModalDefaultMode] = useState<ModalMode>("login");
  const [authUser, setAuthUser] = useState<{
    fullName: string;
    role: string;
    redirectPath?: string;
  } | null>(null);
  const [activeIndicatorBounds, setActiveIndicatorBounds] = useState({
    left: 0,
    width: 0,
    center: 0,
  });
  const [navMounted, setNavMounted] = useState(false);

  // Check active authenticated session on mount & auth state changes
  useEffect(() => {
    let active = true;
    const checkSession = () => {
      const hasSessionHint =
        typeof document !== "undefined" && /(?:^|;\s*)anuradha_csrf=/.test(document.cookie);
      if (!hasSessionHint) {
        if (active) setAuthUser(null);
        return;
      }
      apiFetch<{
        authenticated?: boolean;
        redirectPath?: string;
        user?: { fullName: string; role: string } | null;
      }>(
        "/api/auth/me",
        {},
        false
      )
        .then(({ ok, data }) => {
          if (active && ok && data.authenticated && data.user) {
            const targetPath = data.redirectPath || "/dashboard/user";
            setAuthUser({ ...data.user, redirectPath: targetPath });
            router.prefetch(targetPath);
          } else if (active) {
            setAuthUser(null);
          }
        })
        .catch(() => {
          if (active) setAuthUser(null);
        });
    };

    checkSession();
    window.addEventListener("anuradha-auth-changed", checkSession);
    return () => {
      active = false;
      window.removeEventListener("anuradha-auth-changed", checkSession);
    };
  }, []);

  // Global listener to open consultation/login modal from anywhere
  useEffect(() => {
    const handleOpen = (e: Event) => {
      const custom = e as CustomEvent<{ mode?: ModalMode }>;
      if (custom.detail?.mode) {
        setModalDefaultMode(custom.detail.mode);
      } else {
        setModalDefaultMode("login");
      }
      setIsLoginModalOpen(true);
    };
    window.addEventListener("open-consultation-modal", handleOpen);
    return () => window.removeEventListener("open-consultation-modal", handleOpen);
  }, []);

  const handleOpenConsultation = () => {
    if (authUser) {
      router.push(authUser.redirectPath || "/dashboard/user");
      return;
    }
    if (onOpenConsultation) {
      onOpenConsultation();
    }
    setModalDefaultMode("login");
    setIsLoginModalOpen(true);
  };

  const prevScrollY = useRef(0);
  const hiddenRef = useRef(false);
  const scrolledRef = useRef(false);
  const navContainerRef = useRef<HTMLDivElement>(null);
  const tabTrackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Calculate active indicator position & width via offsetLeft/offsetWidth (zero forced reflow)
  const updateIndicatorPos = (idx: number) => {
    const tabEl = tabRefs.current[idx];
    if (tabEl) {
      const left = tabEl.offsetLeft;
      const width = tabEl.offsetWidth;
      const center = left + width / 2;
      setActiveIndicatorBounds({ left, width, center });
    }
  };

  useEffect(() => {
    setNavMounted(true);
    const rafId = requestAnimationFrame(() => {
      updateIndicatorPos(activeIndex);
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    updateIndicatorPos(activeIndex);
  }, [activeIndex, theme]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      updateIndicatorPos(activeIndex);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [activeIndex]);

  // RAF-gated scroll listener for hide/reveal (no layout reflows) + IntersectionObserver for active section
  useEffect(() => {
    let rafId: number | null = null;
    const updateScrollState = () => {
      rafId = null;
      const currentScrollY = window.scrollY;
      const nextScrolled = currentScrollY > 80;
      if (nextScrolled !== scrolledRef.current) {
        scrolledRef.current = nextScrolled;
        setIsScrolled(nextScrolled);
      }

      if (currentScrollY > 400 && currentScrollY > prevScrollY.current + 12) {
        if (!hiddenRef.current) {
          hiddenRef.current = true;
          setHidden(true);
        }
      } else if (currentScrollY < prevScrollY.current - 8 || currentScrollY < 180) {
        if (hiddenRef.current) {
          hiddenRef.current = false;
          setHidden(false);
        }
      }
      prevScrollY.current = currentScrollY;
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateScrollState);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    const sectionIds = NAV_ITEMS.map((l) => l.href.substring(1));
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            const idx = sectionIds.indexOf(id);
            if (idx !== -1 && activeSectionRef.current !== id) {
              activeSectionRef.current = id;
              setActiveSection(id);
              setActiveIndex(idx);
            }
          }
        }
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0.01 }
    );

    const observeSections = () => {
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el) sectionObserver.observe(el);
      }
    };
    observeSections();
    // Re-check once after dynamic below-the-fold sections mount
    const recheckTimer = window.setTimeout(observeSections, 100);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.clearTimeout(recheckTimer);
      sectionObserver.disconnect();
    };
  }, []);

  const handleTabClick = (idx: number, href: string) => {
    setActiveIndex(idx);
    const section = href.substring(1);
    activeSectionRef.current = section;
    setActiveSection(section);
    setMobileMenuOpen(false);
    updateIndicatorPos(idx);

    const target = document.querySelector(href);
    if (target) {
      target.scrollIntoView({ behavior: "auto" });
    }
  };

  // Lock body scroll and support Escape key while mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  const isLightOnLight = theme === "light" && activeSection !== "hero";

  return (
    <>
      <header
        className={`fixed top-3 sm:top-6 left-0 right-0 z-50 flex justify-center px-3 sm:px-4 transition-transform duration-150 ease-out pointer-events-none ${
          hidden ? "-translate-y-28 opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        {/* ── ULTRA-TRANSPARENT LIQUID FROSTED GLASS CAPSULE WITH BALANCED EDGE SPACING ── */}
        <div
          ref={navContainerRef}
          className={`pointer-events-auto relative flex items-center justify-between gap-2 sm:gap-3 lg:gap-5 px-3 sm:px-5 lg:px-7 py-2 sm:py-2.5 rounded-full transition-all duration-300 max-w-6xl w-full backdrop-blur-md ${
            isLightOnLight
              ? "bg-white/92 border border-slate-200/90 shadow-[0_16px_40px_rgba(11,31,58,0.12),inset_0_1.5px_2px_rgba(255,255,255,0.9)]"
              : "bg-[#040A14]/85 dark:bg-black/75 border border-white/25 dark:border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.65),inset_0_1.5px_2px_rgba(255,255,255,0.25)]"
          }`}
        >
          {/* Brand Monogram & Logo */}
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              handleTabClick(0, "#hero");
            }}
            className="flex items-center gap-2.5 sm:gap-3 group relative z-10 shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold-400 via-amber-500 to-amber-600 p-[1.5px] shadow-sm flex items-center justify-center">
              <div className="w-full h-full rounded-[10px] bg-navy-950 flex items-center justify-center">
                <span className="font-heading font-black text-xs gold-gradient-text tracking-tighter">
                  AC
                </span>
              </div>
            </div>
            <div className="flex flex-col">
              <span
                className={`font-heading font-extrabold text-xs sm:text-sm tracking-wider uppercase transition-colors ${
                  isLightOnLight
                    ? "text-navy-950 dark:text-white group-hover:text-amber-600"
                    : "text-white group-hover:text-gold-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
                }`}
              >
                ANURADHA
              </span>
              <span
                className={`font-sans text-[8px] sm:text-[9px] tracking-[0.22em] uppercase font-bold -mt-0.5 ${
                  isLightOnLight
                    ? "text-amber-700"
                    : "text-gold-400 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
                }`}
              >
                CONSTRUCTION
              </span>
            </div>
          </a>

          {/* ── FLUID LIQUID GLASS NAVIGATION TAB TRACK ── */}
          <div className="hidden md:flex items-center relative py-1">
            <div
              ref={tabTrackRef}
              className={`relative flex items-center gap-1 px-1.5 py-1 rounded-full transition-all duration-300 backdrop-blur-xl ${
                isLightOnLight
                  ? "bg-slate-100/90 border border-slate-200/90"
                  : "bg-white/[0.06] border border-white/15 shadow-inner"
              }`}
            >
              {/* ── SLIDING ACTIVE TAB HIGHLIGHT PILL ── */}
              {navMounted && activeIndicatorBounds.width > 0 && (
                <div
                  className="absolute inset-y-1 rounded-full pointer-events-none transition-all duration-150 ease-out z-0"
                  style={{
                    left: `${activeIndicatorBounds.left}px`,
                    width: `${activeIndicatorBounds.width}px`,
                  }}
                >
                  <div
                    className={`w-full h-full rounded-full backdrop-blur-md relative ${
                      isLightOnLight
                        ? "bg-gradient-to-r from-amber-400/25 via-gold-400/35 to-amber-400/25 border border-amber-500/50 shadow-[0_0_16px_rgba(212,167,44,0.25)]"
                        : "bg-gradient-to-r from-amber-500/35 via-gold-400/40 to-amber-500/35 border border-gold-400/75 shadow-[0_0_20px_rgba(212,167,44,0.35),inset_0_1px_2px_rgba(255,255,255,0.35)]"
                    }`}
                  >
                    {/* Illuminated top micro-accent */}
                    <div
                      className={`absolute -top-[1px] left-1/2 -translate-x-1/2 w-4 h-[2px] rounded-full ${
                        isLightOnLight
                          ? "bg-amber-600 shadow-[0_0_8px_rgba(217,119,6,0.8)]"
                          : "bg-gold-400 shadow-[0_0_8px_rgba(212,167,44,0.9)]"
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* Navigation Items (Perfect Single Horizontal Baseline, Full Contrast in Light & Dark) */}
              {NAV_ITEMS.map((item, idx) => {
                const isActive = activeIndex === idx;
                const Icon = item.icon;

                return (
                  <button
                    key={item.name}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    onClick={() => handleTabClick(idx, item.href)}
                    className={`relative px-2.5 lg:px-3.5 py-1.5 rounded-full text-[11px] lg:text-xs font-heading tracking-wide transition-all duration-300 flex items-center gap-1.5 sm:gap-2 z-10 whitespace-nowrap group ${
                      isActive
                        ? isLightOnLight
                          ? "text-amber-950 font-bold"
                          : "text-white font-bold"
                        : isLightOnLight
                        ? "text-slate-600 hover:text-navy-950 hover:bg-black/5 font-semibold"
                        : "text-white/85 hover:text-white hover:bg-white/10 font-semibold"
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 transition-all duration-300 ${
                        isActive
                          ? isLightOnLight
                            ? "text-amber-700 scale-110 drop-shadow-sm"
                            : "text-gold-400 scale-110 drop-shadow-[0_0_8px_rgba(212,167,44,0.8)]"
                          : isLightOnLight
                          ? "text-slate-500 group-hover:text-navy-950 group-hover:scale-105"
                          : "text-gold-400/90 group-hover:text-gold-300 group-hover:scale-105 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                      }`}
                    />
                    <span
                      className={
                        isActive
                          ? isLightOnLight
                            ? "text-amber-950 font-bold"
                            : "text-white font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
                          : isLightOnLight
                          ? "text-slate-600 group-hover:text-navy-950 font-semibold"
                          : "text-white/90 group-hover:text-white font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
                      }
                    >
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 lg:gap-3 relative z-10 shrink-0">
            {/* Dark / Light Theme Toggle in Glassy Circle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Light and Dark Mode"
              className={`w-10 h-10 lg:w-9 lg:h-9 rounded-full flex items-center justify-center border transition-all hover:scale-105 active:scale-95 backdrop-blur-md ${
                isLightOnLight
                  ? "bg-slate-100/90 border-slate-300/80 text-navy-950 hover:bg-slate-200/90 shadow-sm"
                  : "border-white/20 bg-white/10 hover:bg-white/20 text-gold-400 shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.35)]"
              }`}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-gold-400 transition-transform hover:rotate-90" />
              ) : (
                <Moon className={`w-4 h-4 lg:w-3.5 lg:h-3.5 transition-transform hover:-rotate-12 ${isLightOnLight ? "text-slate-800" : "text-gold-400"}`} />
              )}
            </button>

            {/* Consultation / Portal CTA Pill */}
            <button
              type="button"
              onClick={handleOpenConsultation}
              className="hidden md:inline-flex items-center justify-center gap-1.5 lg:gap-2 min-w-[126px] lg:min-w-[138px] px-3.5 lg:px-5 py-1.5 sm:py-2 rounded-full gold-gradient-bg text-navy-950 font-heading font-bold text-[10px] lg:text-xs tracking-wider uppercase transition-transform duration-150 hover:scale-105 active:scale-95 shadow-glass-gold shrink-0 cursor-pointer"
            >
              <span>{authUser ? "Dashboard" : "Consultation"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            {/* Mobile Menu Hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close Navigation Menu" : "Open Navigation Menu"}
              aria-expanded={mobileMenuOpen}
              className={`md:hidden w-10 h-10 rounded-full flex items-center justify-center border ${
                isLightOnLight
                  ? "border-slate-300/80 bg-slate-100/90 text-navy-950"
                  : "border-white/25 bg-white/10 text-white"
              }`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-3xl md:hidden animate-fade-in flex flex-col justify-center px-4 sm:px-6 py-6"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="p-5 sm:p-6 rounded-3xl border border-gold-500/30 bg-[#0A1220]/95 shadow-2xl flex flex-col gap-4 text-white max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-5 h-5 text-gold-400 shrink-0" />
                <span className="font-heading font-bold text-xs sm:text-sm truncate">ANURADHA CONSTRUCTION</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile menu"
                className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2 py-2">
              {NAV_ITEMS.map((item, idx) => {
                const Icon = item.icon;
                const isActive = activeIndex === idx;

                return (
                  <button
                    key={item.name}
                    onClick={() => handleTabClick(idx, item.href)}
                    className={`px-4 py-3 rounded-2xl text-sm font-semibold transition-all flex items-center justify-between ${
                      isActive
                        ? "bg-[#059669]/25 text-emerald-300 border border-[#059669]/50"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4 text-gold-400" />
                      <span>{item.name}</span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleOpenConsultation();
                }}
                className="w-full py-3 rounded-xl gold-gradient-bg text-navy-950 font-heading font-bold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-glass-gold cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>{authUser ? "Open Dashboard" : "Schedule Consultation"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── CONSULTATION & CLIENT LOGIN MODAL (LAZY MOUNTED) ── */}
      {isLoginModalOpen && (
        <ConsultationLoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          defaultMode={modalDefaultMode}
        />
      )}
    </>
  );
}
