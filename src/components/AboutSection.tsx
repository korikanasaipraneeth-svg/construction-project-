"use client";

import React, { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";
import {
  Compass,
  CheckCircle2,
  Shield,
  Ruler,
  Sparkles,
  Building2,
  Layers,
  Building,
  Clock,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";

// ── ROTATING WORDS DATA & COMPONENT ──
const ROTATING_WORDS = [
  "Living.",
  "Architecture.",
  "Tomorrow.",
  "Landmarks.",
  "Heritage.",
];

function RotatingWord() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setIndex((prev) => (prev + 1) % ROTATING_WORDS.length);
    }, 2400);

    return () => clearInterval(interval);
  }, []);

  return (
    <span
      className="inline-block min-w-[11.5ch] font-serif italic text-gold-500 dark:text-gold-400 whitespace-nowrap"
      style={{ fontWeight: 400 }}
    >
      {ROTATING_WORDS[index]}
    </span>
  );
}

const PILLARS_DATA = [
  {
    id: "precision",
    index: "01",
    title: "Architectural Precision",
    desc: "Every facade, cantilever, and interior layout is rigorously planned with millimeter tolerance.",
    icon: Ruler,
    image: "/hero-frames/frame-144.webp",
    alt: "Anuradha Construction Landmark Architectural Facade",
    specTag: "ARCHITECTURAL BLUEPRINT",
    specTitle: "Millimeter-Tolerance Structural Framing",
    specDetail: "Seismic Zone III Compliant Structural Integrity",
    promiseTag: "PRECISION STANDARD",
    promiseTitle: "Zero Tolerance Quality Protocol",
    promiseBadge: "Laser-Calibrated Alignment",
    highlights: [
      "Monolithic RCC shear walls for peak seismic resilience",
      "100% laser-leveled slab deflection tolerances under 2mm",
      "BIM 4D digital twin coordination from foundation to roof",
    ],
  },
  {
    id: "materials",
    index: "02",
    title: "Enduring Materials",
    desc: "High-grade seismic-certified RCC framing, low-E double-glazed thermal glass, and sustainable stone.",
    icon: Shield,
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=85",
    alt: "Pristine Luxury Natural Stone and Architectural Glass Interior",
    specTag: "MATERIAL INTEGRITY",
    specTitle: "Grade-A Certified Sustainable Stone & Steel",
    specDetail: "Low-E Double Glazed Acoustic & Thermal Envelope",
    promiseTag: "LIFESPAN GUARANTEE",
    promiseTitle: "50-Year Structural Integrity Warranty",
    promiseBadge: "Corrosion-Inhibited Rebar",
    highlights: [
      "Italian Statuario marble & textured acoustic wall systems",
      "Saint-Gobain double-glazed low-E thermal insulating glass",
      "Weatherproof silicone-siloxane hydrophobic protective seal",
    ],
  },
  {
    id: "biophilic",
    index: "03",
    title: "Biophilic Harmony",
    desc: "Balconies and central atriums designed to maximize cross-ventilation, daylighting, and greenery.",
    icon: Compass,
    image: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1400&q=85",
    alt: "Sunlit Biophilic Modern Villa with Open Glass Terraces and Greenery",
    specTag: "SUSTAINABLE ARCHITECTURE",
    specTitle: "Passive Solar & Cross-Ventilation Architecture",
    specDetail: "Dual-Aspect Living Spaces with Microclimate Control",
    promiseTag: "ECO-CERTIFICATION",
    promiseTitle: "IGBC Green Homes Platinum Standard",
    promiseBadge: "Net-Zero Water Treatment",
    highlights: [
      "Cascading green balconies reducing ambient temperature by 4°C",
      "100% on-site rainwater harvesting & greywater recycling systems",
      "Circadian-rhythm natural daylight penetration across 85% of living areas",
    ],
  },
];

export default function AboutSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [activePillar, setActivePillar] = useState(0);

  const currentPillar = PILLARS_DATA[activePillar];

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      // Snappy zero-lag reveal for corporate philosophy headings
      gsap.fromTo(
        ".about-reveal-line",
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.18,
          stagger: 0.03,
          ease: "power2.out",
          scrollTrigger: {
            trigger: "#about-header-trigger",
            start: "top 95%",
          },
        }
      );

      // Snappy reveal for architectural image card
      gsap.fromTo(
        ".about-visual-card",
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.18,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".about-visual-card",
            start: "top 95%",
          },
        }
      );

      // Snappy stagger for pillar cards
      gsap.fromTo(
        ".about-pillar-card",
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.16,
          stagger: 0.03,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ".about-pillars-container",
            start: "top 95%",
          },
        }
      );
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="about"
      className="relative pt-12 pb-12 sm:pt-16 sm:pb-16 bg-white dark:bg-[#071324] transition-colors duration-500 overflow-hidden scroll-mt-28"
    >
      {/* Ambient Lighting Background */}
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-gold-500/[0.04] dark:bg-gold-500/[0.08] blur-[120px] pointer-events-none" />

      {/* ── LANDMARK STATS RIBBON (ELEVATED BRIDGE FROM FULL-PAGE HERO WITH COUNT-UP) ── */}
      <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-16 sm:mb-20">
        <div className="relative rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white/85 dark:bg-[#0B1F3A]/80 backdrop-blur-md shadow-elevation-2 py-6 px-6 sm:px-8 overflow-hidden">
          {/* Ambient Mesh Glow */}
          <div className="absolute -top-24 -left-24 w-64 h-64 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 min-[380px]:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 md:gap-6 md:divide-x divide-slate-200/80 dark:divide-white/10">
            {/* Stat 1 */}
            <div className="p-3 md:p-0 md:px-4 rounded-xl md:rounded-none bg-slate-50/70 dark:bg-white/[0.03] md:bg-transparent md:dark:bg-transparent flex items-center gap-3.5 group">
              <div className="w-11 h-11 rounded-2xl bg-gold-500/10 dark:bg-gold-500/20 border border-gold-500/30 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-gold-500/20 transition-all duration-300">
                <Layers className="w-5 h-5 text-gold-500" />
              </div>
              <div className="min-w-0">
                <span className="block font-heading font-black text-xl sm:text-2xl text-navy-950 dark:text-white">
                  0 M+
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                  Sq.Ft Delivered
                </span>
              </div>
            </div>

            {/* Stat 2 */}
            <div className="p-3 md:p-0 md:px-4 rounded-xl md:rounded-none bg-slate-50/70 dark:bg-white/[0.03] md:bg-transparent md:dark:bg-transparent flex items-center gap-3.5 group">
              <div className="w-11 h-11 rounded-2xl bg-gold-500/10 dark:bg-gold-500/20 border border-gold-500/30 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-gold-500/20 transition-all duration-300">
                <Building className="w-5 h-5 text-gold-500" />
              </div>
              <div className="min-w-0">
                <span className="block font-heading font-black text-xl sm:text-2xl text-navy-950 dark:text-white">
                  0+
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                  Master Landmark Projects
                </span>
              </div>
            </div>

            {/* Stat 3 */}
            <div className="p-3 md:p-0 md:px-4 rounded-xl md:rounded-none bg-slate-50/70 dark:bg-white/[0.03] md:bg-transparent md:dark:bg-transparent flex items-center gap-3.5 group">
              <div className="w-11 h-11 rounded-2xl bg-gold-500/10 dark:bg-gold-500/20 border border-gold-500/30 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-gold-500/20 transition-all duration-300">
                <Clock className="w-5 h-5 text-gold-500" />
              </div>
              <div className="min-w-0">
                <span className="block font-heading font-black text-xl sm:text-2xl text-navy-950 dark:text-white">
                  0%
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                  On-Time Delivery
                </span>
              </div>
            </div>

            {/* Stat 4 */}
            <div className="p-3 md:p-0 md:px-4 rounded-xl md:rounded-none bg-slate-50/70 dark:bg-white/[0.03] md:bg-transparent md:dark:bg-transparent flex items-center gap-3.5 group">
              <div className="w-11 h-11 rounded-2xl bg-gold-500/10 dark:bg-gold-500/20 border border-gold-500/30 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-gold-500/20 transition-all duration-300">
                <ShieldCheck className="w-5 h-5 text-gold-500" />
              </div>
              <div className="min-w-0">
                <span className="block font-heading font-black text-xl sm:text-2xl text-navy-950 dark:text-white">
                  0%
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-sans">
                  RERA Compliance
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* ── SECTION HEADER (LINE-BY-LINE REVEAL & ROTATING WORDS) ── */}
        <div id="about-header-trigger" className="flex flex-col items-start max-w-3xl mb-16 sm:mb-20">
          <h2 className="about-reveal-line font-heading text-3xl sm:text-5xl lg:text-6xl font-light tracking-tight text-navy-950 dark:text-white leading-[1.12]">
            <span className="block font-sans font-light text-slate-900 dark:text-white">
              More Than Construction.
            </span>
            <span className="block mt-1 font-sans font-light">
              A Vision for <RotatingWord />
            </span>
          </h2>

          <p className="about-reveal-line mt-6 font-sans text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed font-light">
            ANURADHA CONSTRUCTION represents a commitment to thoughtful spaces, architectural excellence, and quality-driven development. Every project begins with a vision to create environments that inspire better living.
          </p>
        </div>

        {/* ── MAIN CONTENT (INTERACTIVE ARCHITECTURAL VISUAL & EDITORIAL PILLARS) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Full-Bleed Architectural Showcase (Stable, Grounded, No Jitter) */}
          <div className="lg:col-span-6 about-visual-card min-w-0">
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-slate-200/90 dark:border-gold-500/30 group bg-[#071324] h-[500px] sm:h-[560px] flex flex-col justify-between gap-6 p-4 sm:p-7">
              {/* Stacked Images for Butter-Smooth 60fps Crossfade */}
              {PILLARS_DATA.map((pillar, idx) => (
                <div
                  key={pillar.id}
                  className={`absolute inset-0 transition-opacity duration-150 ease-in-out ${
                    activePillar === idx ? "opacity-100 z-0" : "opacity-0 -z-10 pointer-events-none"
                  }`}
                >
                  <img
                    src={pillar.image}
                    alt={pillar.alt}
                    width={1400}
                    height={933}
                    loading={idx === 0 ? "eager" : "lazy"}
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-150 ease-out brightness-[0.94]"
                  />
                  {/* Multi-stop architectural gradient veil */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#040A14]/95 via-[#040A14]/40 to-[#040A14]/25 pointer-events-none" />
                </div>
              ))}

              {/* Top Glass Pill: Specification Tag & Live Indicator */}
              <div className="relative z-10 self-start max-w-full">
                <div className="inline-flex flex-wrap items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-navy-950/80 dark:bg-black/80 backdrop-blur-xl border border-white/20 text-white shadow-lg transition-all duration-300 max-w-full">
                  <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse shrink-0" />
                  <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-gold-400 font-semibold">
                    {currentPillar.specTag}
                  </span>
                  <span className="text-white/30 text-xs">·</span>
                  <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-widest text-slate-200 font-medium">
                    Pillar {currentPillar.index}
                  </span>
                </div>
              </div>

              {/* Bottom Integrated Glassmorphic Panel: Title, Guarantee & 3 Technical Specs */}
              <div className="relative z-10 w-full p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-white/95 dark:bg-[#071426]/92 backdrop-blur-md border border-slate-200/90 dark:border-white/10 shadow-2xl transition-all duration-500">
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-3 border-b border-slate-200/80 dark:border-white/10 mb-3">
                  <div className="min-w-0">
                    <span className="block font-mono text-[9px] sm:text-[10px] uppercase tracking-widest text-gold-600 dark:text-gold-400 font-semibold mb-0.5">
                      {currentPillar.promiseTag}
                    </span>
                    <h3 className="font-heading font-extrabold text-base sm:text-lg text-navy-950 dark:text-white leading-tight">
                      {currentPillar.promiseTitle}
                    </h3>
                  </div>
                  <div className="self-start sm:self-auto inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-gold-500/10 dark:bg-gold-500/20 border border-gold-500/30 max-w-full">
                    <CheckCircle2 className="w-3.5 h-3.5 text-gold-500 shrink-0" />
                    <span className="font-mono text-[9px] sm:text-[10px] font-bold text-amber-700 dark:text-gold-300 uppercase tracking-wider truncate">
                      {currentPillar.promiseBadge}
                    </span>
                  </div>
                </div>

                {/* Technical Highlights relevant to selected pillar */}
                <div className="space-y-1.5">
                  <p className="font-sans text-xs text-slate-500 dark:text-slate-400 mb-2 font-medium">
                    {currentPillar.specDetail}
                  </p>
                  <ul className="space-y-1.5">
                    {currentPillar.highlights.map((point, i) => (
                      <li
                        key={i}
                        className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 font-sans font-light"
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-gold-500 shrink-0" />
                        <span className="leading-snug">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Editorial Pillar Buttons */}
          <div className="lg:col-span-6 space-y-4 sm:space-y-5 about-pillars-container">
            {PILLARS_DATA.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activePillar === idx;

              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => setActivePillar(idx)}
                  className={`w-full text-left about-pillar-card group relative p-6 sm:p-7 rounded-2xl sm:rounded-3xl backdrop-blur-xl border transition-all duration-300 hover:-translate-y-1 overflow-hidden cursor-pointer ${
                    isActive
                      ? "bg-amber-500/[0.08] dark:bg-amber-500/[0.14] border-amber-500/80 dark:border-gold-400/80 shadow-[0_12px_36px_rgba(212,167,44,0.18)] ring-1 ring-gold-400/50"
                      : "bg-white/70 dark:bg-[#0B1F3A]/60 border-slate-200/80 dark:border-white/10 hover:border-gold-400/40 hover:bg-white/90 dark:hover:bg-[#0B1F3A]/80 shadow-sm"
                  }`}
                >
                  {/* Active / Hover Mesh Glow */}
                  <div
                    className={`absolute inset-0 bg-gradient-to-r from-gold-500/[0.12] via-amber-400/[0.08] to-transparent transition-opacity duration-300 pointer-events-none ${
                      isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                    }`}
                  />

                  <div className="relative z-10 flex items-start gap-4 sm:gap-5">
                    {/* Icon container */}
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 transition-all duration-300 shadow-sm ${
                        isActive
                          ? "bg-amber-500/20 border-amber-500/40 scale-110 shadow-[0_0_14px_rgba(212,167,44,0.25)]"
                          : "bg-gold-500/10 dark:bg-gold-500/20 border-gold-500/30 group-hover:scale-110 group-hover:bg-gold-500/20"
                      }`}
                    >
                      <Icon className="w-5 h-5 text-gold-500" />
                    </div>

                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span
                            className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                              isActive
                                ? "bg-amber-500 text-navy-950 font-black shadow-sm"
                                : "bg-gold-500/10 dark:bg-gold-500/20 text-gold-600 dark:text-gold-400"
                            }`}
                          >
                            {item.index}
                          </span>
                          <h3
                            className={`font-heading font-semibold text-lg sm:text-xl transition-colors ${
                              isActive
                                ? "text-amber-800 dark:text-gold-300 font-bold"
                                : "text-navy-950 dark:text-white group-hover:text-gold-600 dark:group-hover:text-gold-400"
                            }`}
                          >
                            {item.title}
                          </h3>
                        </div>
                        <ArrowRight
                          className={`w-4 h-4 text-gold-500 transition-all duration-300 ${
                            isActive
                              ? "opacity-100 translate-x-1 scale-110 text-amber-600 dark:text-gold-400"
                              : "opacity-0 group-hover:opacity-100 group-hover:translate-x-1"
                          }`}
                        />
                      </div>

                      <p className="font-sans text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-light">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
