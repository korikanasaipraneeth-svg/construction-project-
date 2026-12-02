"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const TOTAL_FRAMES = 200;
const FRAME_PATH = (n: number) =>
  `/vision-frames/frame-${String(n).padStart(3, "0")}.webp`;

function preloadVisionImagesThrottled(
  images: HTMLImageElement[],
  onKeyReady: () => void,
  isCancelled: () => boolean
) {
  // Wave 1: 50 evenly spaced keyframes (step 4), Wave 2: even frames, Wave 3: remaining odd frames
  const order: number[] = [];
  const seen = new Set<number>([0]);
  for (let i = 4; i < TOTAL_FRAMES; i += 4) {
    order.push(i);
    seen.add(i);
  }
  for (let i = 2; i < TOTAL_FRAMES; i += 2) {
    if (!seen.has(i)) {
      order.push(i);
      seen.add(i);
    }
  }
  for (let i = 1; i < TOTAL_FRAMES; i++) {
    if (!seen.has(i)) order.push(i);
  }

  let cursor = 0;
  const MAX_CONCURRENT = 8;

  const pumpNext = () => {
    if (isCancelled() || cursor >= order.length) return;
    const idx = order[cursor++];
    const img = new Image();
    img.decoding = "async";
    img.onload = img.onerror = () => {
      if (!isCancelled()) {
        if (typeof img.decode === "function") {
          void img.decode().catch(() => {});
        }
        if (idx < 16) onKeyReady();
        pumpNext();
      }
    };
    img.src = FRAME_PATH(idx + 1);
    images[idx] = img;
  };

  for (let w = 0; w < MAX_CONCURRENT && cursor < order.length; w++) {
    pumpNext();
  }
}

// ── INSTANT REAL ESTATE HEADLINE COMPONENT (ZERO TYPEWRITER DELAY) ──
function TypewriterHeading({
  prefix,
  highlight,
}: {
  prefix: string;
  highlight: string;
  active: boolean;
}) {
  return (
    <>
      <span>{prefix}</span>
      <span className="italic font-light text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-gold-400 to-amber-500 font-lucida">
        {highlight}
      </span>
    </>
  );
}

// ── INSTANT NARRATIVE PARAGRAPH COMPONENT (ZERO TYPEWRITER DELAY) ──
function TypewriterParagraph({
  text,
}: {
  text: string;
  active: boolean;
  delay?: number;
}) {
  return <span>{text}</span>;
}

interface ShowcaseScene {
  id: number;
  tag: string;
  title: string;
  desc: string;
}

// ── SIMPLE, WARM, AND PROFESSIONAL ARCHITECTURAL COPY ──
const INTERIOR_SCENES: ShowcaseScene[] = [
  {
    id: 1,
    tag: "01 · LIVING ROOM",
    title: "Spacious Sunlit Living Room",
    desc: "Large glass windows welcome natural daylight, open city views, and fresh air into your home all day long.",
  },
  {
    id: 2,
    tag: "02 · EVENING LOUNGE",
    title: "Cozy Evening Retreat",
    desc: "Warm ambient lighting, a modern fireplace, and a private balcony to relax every evening.",
  },
  {
    id: 3,
    tag: "03 · DINING ROOM",
    title: "Comfortable Family Dining",
    desc: "A warm and welcoming dining space designed for family meals and hosting guests.",
  },
  {
    id: 4,
    tag: "04 · DESIGNER KITCHEN",
    title: "Modern Fully-Fitted Kitchen",
    desc: "Clean quartz countertops, smart storage cabinets, and premium appliances made for easy everyday cooking.",
  },
  {
    id: 5,
    tag: "05 · MASTER BEDROOM",
    title: "Peaceful Master Bedroom",
    desc: "A quiet and private bedroom suite with soft lighting, warm wooden floors, and spacious wardrobes.",
  },
  {
    id: 6,
    tag: "06 · OUR PROMISE",
    title: "Homes Built for a Lifetime",
    desc: "Built with honest craftsmanship, certified materials, and precision engineering you can always trust.",
  },
];

export default function VisionSection() {
  const containerRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef({ index: 0 });
  const imagesRef = useRef<HTMLImageElement[]>([]);

  const [activeScene, setActiveScene] = useState(0);
  const activeSceneRef = useRef(0);

  const targetProgressRef = useRef(0);
  const currentProgressRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    // Cap backing canvas resolution to <= 1.25x DPR & max 1920px wide for fast GPU frame blits
    const resizeCanvas = () => {
      if (!canvas || !ctx) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const scaleLimit = vw * dpr > 1920 ? 1920 / vw : dpr;
      canvas.width = Math.max(1, Math.round(vw * scaleLimit));
      canvas.height = Math.max(1, Math.round(vh * scaleLimit));

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "medium";
      drawFrame(frameRef.current.index);
    };

    // Instantaneous draw frame on 2D canvas with cover math
    let canvasRevealed = false;
    const drawFrame = (index: number) => {
      if (!canvas || !ctx) return;

      let img = imagesRef.current[index];
      if (!img?.complete || !img.naturalWidth) {
        for (let i = index; i >= 0; i--) {
          if (imagesRef.current[i]?.complete && imagesRef.current[i]?.naturalWidth) {
            img = imagesRef.current[i];
            break;
          }
        }
      }

      if (!img?.complete || !img.naturalWidth) return;

      const scale = Math.max(
        canvas.width / img.naturalWidth,
        canvas.height / img.naturalHeight
      );
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      const x = (canvas.width - w) / 2;
      const y = (canvas.height - h) / 2;

      ctx.drawImage(img, x, y, w, h);
      if (!canvasRevealed) {
        canvasRevealed = true;
        canvas.style.opacity = "1";
      }
    };

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    // Load first frame immediately for instant visual display
    const firstImg = new Image();
    firstImg.src = FRAME_PATH(1);
    firstImg.onload = () => {
      imagesRef.current[0] = firstImg;
      drawFrame(0);
    };

    let cancelled = false;
    let preloadStarted = false;
    imagesRef.current = new Array(TOTAL_FRAMES);
    imagesRef.current[0] = firstImg;

    // Preload 200-frame sequence well ahead of scroll viewport
    const preloadObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !preloadStarted) {
          preloadStarted = true;
          preloadObserver.disconnect();
          preloadVisionImagesThrottled(
            imagesRef.current,
            () => drawFrame(frameRef.current.index),
            () => cancelled
          );
        }
      },
      { rootMargin: "1800px 0px" }
    );
    preloadObserver.observe(container);

    // ── ZERO-LATENCY ON-DEMAND SCROLL-DRIVEN SCRUB ENGINE (0 IDLE CPU) ──
    let rafId: number | null = null;

    const renderLoop = () => {
      rafId = null;
      currentProgressRef.current = targetProgressRef.current;

      const p = currentProgressRef.current;
      const nextIndex = Math.min(
        TOTAL_FRAMES - 1,
        Math.max(0, Math.round(p * (TOTAL_FRAMES - 1)))
      );

      if (nextIndex !== frameRef.current.index) {
        frameRef.current.index = nextIndex;
        drawFrame(nextIndex);
      }

      // Real Estate Showcase Scene Tracking
      let newScene = 0;
      if (p < 0.16) newScene = 0;
      else if (p < 0.31) newScene = 1;
      else if (p < 0.46) newScene = 2;
      else if (p < 0.60) newScene = 3;
      else if (p < 0.74) newScene = 4;
      else if (p < 0.88) newScene = 5;
      else newScene = 6;

      if (newScene !== activeSceneRef.current) {
        activeSceneRef.current = newScene;
        setActiveScene(newScene);
      }
    };

    const scheduleRender = () => {
      if (rafId === null && !cancelled) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    // ── INTERACTIVE 3D CAMERA PARALLAX TILT (ZERO-ALLOC quickTo, DESKTOP ONLY) ──
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const wrapperEl = canvasWrapperRef.current;
    let quickRotateY: ((v: number) => void) | null = null;
    let quickRotateX: ((v: number) => void) | null = null;
    let quickX: ((v: number) => void) | null = null;
    let quickY: ((v: number) => void) | null = null;

    const gsapCtx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate(self) {
          targetProgressRef.current = self.progress;
          scheduleRender();
        },
      });

      if (wrapperEl && isFinePointer) {
        gsap.set(wrapperEl, { transformPerspective: 1200 });
        quickRotateY = gsap.quickTo(wrapperEl, "rotationY", { duration: 0.12, ease: "power2.out" });
        quickRotateX = gsap.quickTo(wrapperEl, "rotationX", { duration: 0.12, ease: "power2.out" });
        quickX = gsap.quickTo(wrapperEl, "x", { duration: 0.12, ease: "power2.out" });
        quickY = gsap.quickTo(wrapperEl, "y", { duration: 0.12, ease: "power2.out" });
      }
    }, container);

    const handleMouseMove = (e: MouseEvent) => {
      if (!isFinePointer || !quickRotateY || !quickRotateX || !quickX || !quickY) return;
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      quickRotateY(x * 2.8);
      quickRotateX(-y * 2.8);
      quickX(x * 10);
      quickY(y * 8);
    };

    const handleMouseLeave = () => {
      if (!quickRotateY || !quickRotateX || !quickX || !quickY) return;
      quickRotateX(0);
      quickRotateY(0);
      quickX(0);
      quickY(0);
    };

    if (isFinePointer) {
      container.addEventListener("mousemove", handleMouseMove, { passive: true });
      container.addEventListener("mouseleave", handleMouseLeave);
    }

    return () => {
      cancelled = true;
      preloadObserver.disconnect();
      window.removeEventListener("resize", resizeCanvas);
      if (isFinePointer) {
        container.removeEventListener("mousemove", handleMouseMove);
        container.removeEventListener("mouseleave", handleMouseLeave);
      }
      if (rafId !== null) cancelAnimationFrame(rafId);
      gsapCtx.revert();
    };
  }, []);

  return (
    <section
      ref={containerRef}
      id="vision"
      className="relative w-full bg-navy-950 scroll-mt-28"
      style={{ height: "calc(100lvh + 2400px)" }}
    >
      <div className="sticky top-0 h-[100lvh] min-h-[560px] w-full overflow-hidden bg-navy-950">
        {/* ── 100% FULL-SCREEN CRISP VIEWPORT (ZERO BLURS, ZERO FOG MASKS) ── */}
        <div
          ref={canvasWrapperRef}
          className="absolute inset-0 w-full h-full will-change-transform"
          style={{ transformStyle: "preserve-3d" }}
        >
          <canvas
            ref={canvasRef}
            style={{ opacity: 0 }}
            className="relative z-10 w-full h-full block"
          />
        </div>

      {/* ══════════════════════════════════════════════════════════════
          LUCIDA CALLIGRAPHY REAL ESTATE TYPOGRAPHY OVERLAY
          (Lucida Calligraphy Signature Titles + Lucida Sans Subtitles)
         ══════════════════════════════════════════════════════════════ */}

      {/* ── SCENE 0: GRAND ENTRANCE FACADE (CENTERED, LUCIDA CALLIGRAPHY) ── */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center text-center px-4 sm:px-6 pointer-events-none transition-all duration-100 ease-out z-20 ${
          activeScene === 0
            ? "opacity-100 translate-y-0 scale-100"
            : "opacity-0 -translate-y-6 scale-95"
        }`}
      >
        {/* Delicate Architectural Horizon Label */}
        <div className="inline-flex items-center gap-3 mb-5 sm:mb-6">
          <div className="w-8 sm:w-12 h-px bg-gradient-to-r from-transparent to-gold-400/80" />
          <span
            className="font-lucida-sans text-[10px] sm:text-[11px] uppercase tracking-[0.35em] text-gold-300 font-medium drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
            style={{ fontFamily: "'Lucida Sans', 'Lucida Grande', 'Plus Jakarta Sans', sans-serif" }}
          >
            ANURADHA ARCHITECTURAL ENCLAVE
          </span>
          <div className="w-8 sm:w-12 h-px bg-gradient-to-l from-transparent to-gold-400/80" />
        </div>

        {/* Main Title: Genuine Lucida Calligraphy */}
        <h2
          className="font-lucida text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-normal text-white tracking-wide leading-[1.12] max-w-4xl drop-shadow-[0_4px_30px_rgba(0,0,0,0.98)]"
          style={{ fontFamily: "'Lucida Calligraphy', 'Lucida Handwriting', 'Italianno', cursive, serif" }}
        >
          <TypewriterHeading
            prefix="Designed Around "
            highlight="Tomorrow."
            active={activeScene === 0}
          />
        </h2>

        {/* Subtitle from Image 2 in Clean Lucida Sans */}
        <p
          className="mt-5 sm:mt-7 max-w-xl font-lucida-sans text-xs sm:text-sm md:text-base text-slate-200/90 font-light tracking-wide leading-relaxed drop-shadow-[0_2px_14px_rgba(0,0,0,0.98)]"
          style={{ fontFamily: "'Lucida Sans', 'Lucida Grande', 'Plus Jakarta Sans', sans-serif" }}
        >
          <TypewriterParagraph
            text="Our vision is to create meaningful spaces through thoughtful planning, modern architecture, quality, and attention to detail."
            active={activeScene === 0}
            delay={550}
          />
        </p>

        {/* Subtle Scroll Cue */}
        <div className="mt-8 sm:mt-10 flex flex-col items-center gap-2 opacity-80">
          <span
            className="font-lucida-sans text-[9px] sm:text-[10px] uppercase tracking-[0.3em] text-gold-300/80 font-normal"
            style={{ fontFamily: "'Lucida Sans', 'Lucida Grande', 'Plus Jakarta Sans', sans-serif" }}
          >
            Scroll to Tour Home
          </span>
          <div className="w-px h-6 bg-gradient-to-b from-gold-400 to-transparent animate-pulse" />
        </div>
      </div>

      {/* ── SCENES 1 THROUGH 6: FLOATING INTERIOR ROOM SHOWCASES (LUCIDA CALLIGRAPHY) ── */}
      {INTERIOR_SCENES.map((scene) => (
        <div
          key={scene.id}
          className={`absolute inset-x-0 bottom-16 sm:bottom-14 md:bottom-16 flex justify-center px-4 sm:px-6 pointer-events-none transition-all duration-100 ease-out z-20 ${
            activeScene === scene.id
              ? "opacity-100 translate-y-0 scale-100"
              : "opacity-0 translate-y-6 scale-95"
          }`}
        >
          <div className="max-w-2xl text-center">
            {/* Category Tag with delicate flanking lines */}
            <div className="inline-flex items-center gap-2.5 mb-2.5">
              <span className="w-5 h-px bg-gold-400/60" />
              <span
                className="font-lucida-sans text-[9px] sm:text-[11px] uppercase tracking-[0.3em] text-gold-300 font-medium drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
                style={{ fontFamily: "'Lucida Sans', 'Lucida Grande', 'Plus Jakarta Sans', sans-serif" }}
              >
                {scene.tag}
              </span>
              <span className="w-5 h-px bg-gold-400/60" />
            </div>

            {/* Genuine Lucida Calligraphy Title */}
            <h3
              className="font-lucida text-2xl sm:text-4xl md:text-5xl font-normal text-white tracking-wide leading-tight drop-shadow-[0_4px_24px_rgba(0,0,0,0.98)]"
              style={{ fontFamily: "'Lucida Calligraphy', 'Lucida Handwriting', 'Italianno', cursive, serif" }}
            >
              <TypewriterParagraph
                text={scene.title}
                active={activeScene === scene.id}
                delay={50}
              />
            </h3>

            {/* Simple, Clear, Friendly English Description */}
            <p
              className="mt-2.5 sm:mt-3 font-lucida-sans text-xs sm:text-sm md:text-base text-slate-200/90 font-light tracking-wide leading-relaxed max-w-lg mx-auto drop-shadow-[0_2px_12px_rgba(0,0,0,0.98)]"
              style={{ fontFamily: "'Lucida Sans', 'Lucida Grande', 'Plus Jakarta Sans', sans-serif" }}
            >
              <TypewriterParagraph
                text={scene.desc}
                active={activeScene === scene.id}
                delay={350}
              />
            </p>
          </div>
        </div>
      ))}
      </div>
    </section>
  );
}
