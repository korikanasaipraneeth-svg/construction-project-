"use client";

import React, { useState, useEffect, useRef } from "react";
import TiltCard from "./TiltCard";
import { Sparkles, ArrowRight } from "lucide-react";

interface Step {
  num: string;
  title: string;
  subtitle: string;
  desc: string;
  stat: string;
  image: string;
}

// ── INSTANT TEXT COMPONENT (ZERO TYPEWRITER LATENCY) ──
function TypewriterText({
  text,
  active,
  className = "",
  onComplete,
}: {
  text: string;
  active: boolean;
  speed?: number;
  delay?: number;
  className?: string;
  showCursor?: boolean;
  cursorColor?: string;
  onComplete?: () => void;
}) {
  useEffect(() => {
    if (active) {
      onComplete?.();
    }
  }, [active, onComplete]);

  return <span className={className}>{text}</span>;
}

// ── STORYTELLING STEP ITEM WITH INSTANT IN-VIEW REVEAL ──
function StorytellingStepItem({ step, idx }: { step: Step; idx: number }) {
  const itemRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = itemRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      {
        threshold: 0.05,
        rootMargin: "200px 0px",
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={itemRef}
      className={`grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center transition-all duration-150 ${
        inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
      } ${idx % 2 === 1 ? "lg:flex-row-reverse" : ""}`}
    >
      {/* 3D Tilt Image Card */}
      <div className={`lg:col-span-6 ${idx % 2 === 1 ? "lg:order-2" : ""}`}>
        <TiltCard tiltAmount={6} duration={0.4}>
          <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-white/10 group bg-navy-950">
            <img
              src={step.image}
              alt={step.title}
              width={1200}
              height={800}
              loading="lazy"
              decoding="async"
              onError={(e) => {
                // Verified high-yield structural steel & architectural engineering fallback
                e.currentTarget.src =
                  "https://images.unsplash.com/photo-1541971875076-8f970d573be6?auto=format&fit=crop&w=1200&q=80";
              }}
              className="w-full h-[240px] sm:h-[340px] md:h-[400px] object-cover group-hover:scale-105 transition-transform duration-150 brightness-95"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent" />

            <div className="absolute top-3 sm:top-4 left-3 sm:left-4 px-3 py-1.5 rounded-full bg-navy-950/85 backdrop-blur-md border border-white/10 text-white font-mono text-xs">
              PHASE {step.num}
            </div>

            <div className="absolute bottom-3 sm:bottom-4 left-3 sm:left-4 right-3 sm:right-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
              <span className="font-mono text-gold-400 font-semibold">{step.subtitle}</span>
              <span className="px-2.5 py-1 rounded-full bg-gold-500/20 text-gold-300 border border-gold-500/30 font-mono">
                {step.stat}
              </span>
            </div>
          </div>
        </TiltCard>
      </div>

      {/* Narrative Text Column with Typewriter Effect */}
      <div className={`lg:col-span-6 space-y-4 min-w-0 ${idx % 2 === 1 ? "lg:order-1" : ""}`}>
        {/* Step Micro Badge */}
        <div className="flex items-center gap-3">
          <span className="font-heading font-black text-3xl sm:text-4xl gold-gradient-text">
            {step.num}
          </span>
          <div className="h-[2px] w-10 sm:w-12 bg-gradient-to-r from-gold-500 to-transparent" />
          <span className="font-mono text-xs uppercase tracking-widest text-slate-400 dark:text-slate-500 font-semibold">
            {step.subtitle}
          </span>
        </div>

        {/* Step Title */}
        <h3
          className="font-lucida text-xl sm:text-3xl text-navy-950 dark:text-white leading-snug font-normal italic drop-shadow-sm sm:min-h-[2.4em]"
          style={{ fontFamily: "'Lucida Calligraphy', 'Lucida Bright', cursive, serif" }}
        >
          <TypewriterText
            text={step.title}
            active={inView}
          />
        </h3>

        {/* Step Description */}
        <p className="font-sans text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed font-light sm:min-h-[4.5em]">
          <TypewriterText
            text={step.desc}
            active={inView}
          />
        </p>

        {/* Call-to-Action Link */}
        <div className="pt-2">
          <a
            href="#contact"
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-gold-600 dark:text-gold-400 hover:text-navy-900 dark:hover:text-white transition-colors group"
          >
            <span>Inquire About Engineering Standards</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </a>
        </div>
      </div>
    </div>
  );
}

export default function ArchitecturalStorytelling() {
  const steps: Step[] = [
    {
      num: "01",
      title: "Topographical Analysis & Solar Orientation",
      subtitle: "Site Harmony",
      desc: "Every plot undergoes solar path mapping, micro-climatic wind tunnel simulations, and geotechnical core sampling before architectural drawings begin.",
      stat: "100% Daylight Optimized",
      image: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80",
    },
    {
      num: "02",
      title: "Precision Engineering & Cantilever Mastery",
      subtitle: "Structural Rigor",
      desc: "High-yield Fe-550D steel reinforcement, M40/M50 grade high-performance self-compacting concrete, and seismic damping systems for generational safety.",
      stat: "Fe-550D High-Yield Steel",
      // Verified 200 OK architectural high-yield steel framework and cantilever construction photo
      image: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80",
    },
    {
      num: "03",
      title: "Bespoke Materiality & Acoustic Insulation",
      subtitle: "Sensory Refinement",
      desc: "Triple-gasketed European acoustic fenestrations, double-insulated party walls, and Italian statuario marble accents in all shared enclaves.",
      stat: "38 dB Acoustic Isolation",
      image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
    },
  ];

  const ribbonItems = [
    "STRUCTURAL RIGOR",
    "BIOPHILIC LIVING",
    "SEISMIC EXCELLENCE",
    "TIMELESS VALUE",
    "ZERO COMPROMISE",
    "RERA CERTIFIED",
    "ANURADHA CONSTRUCTION",
    "PRECISION CRAFT",
  ];

  return (
    <section
      id="storytelling"
      className="cv-auto relative py-12 sm:py-16 bg-white dark:bg-[#071324] transition-colors duration-100 overflow-hidden"
    >
      {/* ── TOP UNDULATING RIBBON TICKER ── */}
      <div className="relative w-full py-4 bg-navy-950 border-y border-gold-500/30 overflow-hidden mb-20 shadow-inner">
        <div className="animate-ribbon flex items-center gap-12 whitespace-nowrap">
          {[...ribbonItems, ...ribbonItems, ...ribbonItems].map((text, i) => (
            <div key={i} className="flex items-center gap-6">
              <span className="font-heading font-extrabold text-xs sm:text-sm tracking-[0.35em] uppercase gold-gradient-text">
                {text}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-gold-400" />
            </div>
          ))}
        </div>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* ── SECTION HEADER ── */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-24">
          <h2 className="font-heading text-3xl sm:text-5xl lg:text-6xl font-normal text-navy-950 dark:text-white tracking-tight leading-tight">
            Architectural{" "}
            <span
              className="gold-gradient-text font-lucida italic font-normal drop-shadow-sm"
              style={{ fontFamily: "'Lucida Calligraphy', 'Lucida Handwriting', cursive, serif" }}
            >
              Storytelling.
            </span>
          </h2>

          <p className="mt-4 font-sans text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed font-light">
            How an Anuradha Construction landmark transitions from visionary blueprint into enduring reality.
          </p>
        </div>

        {/* ── THREE STORYTELLING PHASES WITH IN-VIEW TYPEWRITER ── */}
        <div className="space-y-16 sm:space-y-24">
          {steps.map((step, idx) => (
            <StorytellingStepItem key={step.num} step={step} idx={idx} />
          ))}
        </div>
      </div>
    </section>
  );
}
