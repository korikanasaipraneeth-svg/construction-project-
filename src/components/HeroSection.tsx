"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";

const TOTAL_FRAMES = 144;
const FRAME_PATH = (n: number) =>
  `/hero-frames/frame-${String(n).padStart(3, "0")}.webp`;

function preloadImagesThrottled(
  images: HTMLImageElement[],
  onFirstReady: () => void,
  isCancelled: () => boolean
) {
  // Wave 1: 36 evenly spaced keyframes (step 4) for instant full-scrub coverage
  // Wave 2: intermediate even frames (step 2), then Wave 3: remaining odd frames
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
        if (idx < 12) onFirstReady();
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

export default function HeroSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef({ index: 0 });
  const imagesRef = useRef<HTMLImageElement[]>([]);

  const targetProgressRef = useRef(0);
  const currentProgressRef = useRef(0);

  const textContainerRef = useRef<HTMLDivElement>(null);
  const leftScrimRef = useRef<HTMLDivElement>(null);
  const topScrimRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const line1Ref = useRef<HTMLSpanElement>(null);
  const line2Ref = useRef<HTMLSpanElement>(null);
  const ruleRef = useRef<HTMLDivElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);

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

    let canvasRevealed = false;

    // Draw frame onto 2D canvas with object-cover scaling
    const drawFrame = (index: number) => {
      if (!canvas || !ctx) return;

      // Find loaded frame or nearest fallback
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

    let cancelled = false;
    let isHeroVisible = true;
    let preloadStarted = false;

    imagesRef.current = new Array(TOTAL_FRAMES);

    const startBackgroundPreload = () => {
      if (cancelled || preloadStarted) return;
      preloadStarted = true;
      preloadImagesThrottled(
        imagesRef.current,
        () => drawFrame(frameRef.current.index),
        () => cancelled
      );
    };

    // Load LCP first frame immediately; start remaining 143 frames only after first frame + idle
    const firstImg = new Image();
    firstImg.decoding = "sync";
    firstImg.fetchPriority = "high";
    firstImg.onload = () => {
      if (cancelled) return;
      imagesRef.current[0] = firstImg;
      drawFrame(0);
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (win.requestIdleCallback) {
        win.requestIdleCallback(startBackgroundPreload, { timeout: 250 });
      } else {
        window.setTimeout(startBackgroundPreload, 50);
      }
    };
    firstImg.src = FRAME_PATH(1);
    imagesRef.current[0] = firstImg;
    if (firstImg.complete && firstImg.naturalWidth) {
      drawFrame(0);
      startBackgroundPreload();
    }

    // Pause pointer effects when hero is scrolled out of view
    const visObserver = new IntersectionObserver(
      (entries) => {
        isHeroVisible = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.01 }
    );
    visObserver.observe(container);

    // ── ZERO-LATENCY SCROLL-TO-FRAME RENDERER ──
    let rafId: number | null = null;
    const renderLoop = () => {
      rafId = null;
      currentProgressRef.current = targetProgressRef.current;

      const nextIndex = Math.min(
        TOTAL_FRAMES - 1,
        Math.max(0, Math.round(currentProgressRef.current * (TOTAL_FRAMES - 1)))
      );

      if (nextIndex !== frameRef.current.index) {
        frameRef.current.index = nextIndex;
        drawFrame(nextIndex);
      }
    };

    const scheduleRender = () => {
      if (rafId === null && !cancelled) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    gsap.registerPlugin(ScrollTrigger);

    // ── CURSOR-REACTIVE 3D PERSPECTIVE PARALLAX (ZERO-ALLOC quickTo, DESKTOP ONLY) ──
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const wrapperEl = canvasWrapperRef.current;
    let quickRotateY: ((v: number) => void) | null = null;
    let quickRotateX: ((v: number) => void) | null = null;
    let quickX: ((v: number) => void) | null = null;
    let quickY: ((v: number) => void) | null = null;

    const handleMouseMove = (e: MouseEvent) => {
      if (!isHeroVisible || !isFinePointer || !quickRotateY || !quickRotateX || !quickX || !quickY) return;
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      quickRotateY(x * 1.5);
      quickRotateX(-y * 1.5);
      quickX(x * 8);
      quickY(y * 8);
    };

    if (isFinePointer) {
      window.addEventListener("mousemove", handleMouseMove, { passive: true });
    }

    // ── INSTANTANEOUS FIRST-PAINT HERO TEXT + SCROLL SCRUB ──
    const ctxAnim = gsap.context(() => {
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
        gsap.set(wrapperEl, { transformPerspective: 1200, scale: 1.01 });
        quickRotateY = gsap.quickTo(wrapperEl, "rotationY", { duration: 0.12, ease: "power2.out" });
        quickRotateX = gsap.quickTo(wrapperEl, "rotationX", { duration: 0.12, ease: "power2.out" });
        quickX = gsap.quickTo(wrapperEl, "x", { duration: 0.12, ease: "power2.out" });
        quickY = gsap.quickTo(wrapperEl, "y", { duration: 0.12, ease: "power2.out" });
      }

      gsap.set(tagRef.current, { opacity: 0.85, y: 0 });
      gsap.set(line1Ref.current, { opacity: 0.85, y: 0 });
      gsap.set(line2Ref.current, { opacity: 0.95, y: 0 });
      gsap.set(ruleRef.current, { scaleX: 1, opacity: 0.6 });
      gsap.set(subtitleRef.current, { opacity: 0.75, y: 0 });

      // Complete, crisp fadeout of text as user scrubs into drone frames (zero ghost text)
      if (textContainerRef.current) {
        gsap.to(textContainerRef.current, {
          y: -60,
          autoAlpha: 0,
          ease: "power2.inOut",
          scrollTrigger: {
            trigger: container,
            start: "top top",
            end: "20% top",
            scrub: true,
          },
        });
      }

      // Complete unmasking of left gradient scrim to reveal 100% full building clarity
      if (leftScrimRef.current) {
        gsap.to(leftScrimRef.current, {
          autoAlpha: 0,
          ease: "power2.inOut",
          scrollTrigger: {
            trigger: container,
            start: "top top",
            end: "20% top",
            scrub: true,
          },
        });
      }

      // Soften top vignette on scroll
      if (topScrimRef.current) {
        gsap.to(topScrimRef.current, {
          opacity: 0.15,
          ease: "power2.inOut",
          scrollTrigger: {
            trigger: container,
            start: "top top",
            end: "25% top",
            scrub: true,
          },
        });
      }
    }, container);

    return () => {
      cancelled = true;
      visObserver.disconnect();
      window.removeEventListener("resize", resizeCanvas);
      if (isFinePointer) {
        window.removeEventListener("mousemove", handleMouseMove);
      }
      if (rafId !== null) cancelAnimationFrame(rafId);
      ctxAnim.revert();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      id="hero"
      className="relative w-full"
      style={{ height: "350vh" }}
    >
      {/* ── STICKY FULLSCREEN VIEWPORT (100% FULL-PAGE VIDEO CANVAS) ── */}
      <div className="sticky top-0 h-[100lvh] min-h-[100svh] w-full overflow-hidden bg-[#030712] flex items-center">
        {/* ── CURSOR-REACTIVE 3D CANVAS WRAPPER ── */}
        <div
          ref={canvasWrapperRef}
          className="absolute inset-0 w-full h-full z-0 overflow-hidden pointer-events-none will-change-transform"
        >
          {/* Instant First-Paint Poster behind Canvas (LCP element) */}
          <img
            src="/hero-frames/frame-001.webp"
            alt="Anuradha Construction signature architectural facade"
            width={1920}
            height={1080}
            decoding="sync"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          {/* Canvas Rendering 144 Cinematic Frames (transparent until frame 0 paints) */}
          <canvas
            ref={canvasRef}
            style={{ opacity: 0 }}
            className="relative z-10 w-full h-full object-cover object-center"
          />

          {/* ── ARCHITECTURAL GRADIENT VEIL (FADES ON SCROLL TO UNMASK FULL BUILDING CLARITY) ── */}
          <div
            ref={leftScrimRef}
            className="absolute inset-0 z-20 pointer-events-none"
            style={{
              background:
                "linear-gradient(to right, rgba(3,7,18,0.78) 0%, rgba(3,7,18,0.46) 44%, rgba(3,7,18,0.12) 72%, transparent 100%)",
            }}
          />

          {/* Subtle bottom vignette (softened for unhindered clarity of building entrance & landscaping) */}
          <div
            className="absolute inset-0 z-20 pointer-events-none"
            style={{
              background:
                "linear-gradient(to top, rgba(3,7,18,0.40) 0%, transparent 16%)",
            }}
          />

          {/* Subtle top vignette for navbar (softens dynamically on scroll) */}
          <div
            ref={topScrimRef}
            className="absolute inset-0 z-20 pointer-events-none"
            style={{
              background:
                "linear-gradient(to bottom, rgba(3,7,18,0.35) 0%, transparent 18%)",
            }}
          />
        </div>

        {/* ── HERO EDITORIAL TYPOGRAPHY (ULTRA-THIN, TRANSLUCENT, REFINED ARCHITECTURAL) ── */}
        <div
          ref={textContainerRef}
          className="relative z-10 max-w-7xl mx-auto px-5 sm:px-10 lg:px-12 w-full pt-20 sm:pt-20 pb-12"
        >
          <div className="max-w-xl space-y-4 sm:space-y-6">
            {/* Architectural Section Monogram Label */}
            <div ref={tagRef} className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-6 sm:w-8 h-[1px] bg-gold-400/70 shrink-0" />
              <p className="font-mono text-[9px] sm:text-[10px] uppercase text-gold-400/90 font-light drop-shadow-sm tracking-[0.22em] sm:tracking-[0.40em]">
                Signature Architectural Masterwork
              </p>
            </div>

            {/* Main Headline with Thin Weight & Editorial Italic Script Accent */}
            <h1 className="leading-[1.12] tracking-tight">
              <span
                ref={line1Ref}
                className="block font-sans uppercase text-2xl sm:text-5xl lg:text-6xl text-white/90 drop-shadow-[0_1px_8px_rgba(0,0,0,0.7)] tracking-[0.12em] sm:tracking-[0.20em]"
                style={{ fontWeight: 200 }}
              >
                Building Dreams.
              </span>
              <span
                ref={line2Ref}
                className="block font-serif italic text-gold-400/95 text-3xl sm:text-6xl lg:text-7xl mt-2 sm:mt-2.5 drop-shadow-[0_2px_14px_rgba(0,0,0,0.8)] tracking-[0.02em] sm:tracking-[0.04em]"
                style={{ fontWeight: 300 }}
              >
                Creating Landmarks.
              </span>
            </h1>

            {/* Accent Gold Rule */}
            <div
              ref={ruleRef}
              className="w-12 h-[1px] bg-gold-400/50 rounded-full shadow-sm"
            />

            {/* Subtitle - Thin, Delicate, Translucent */}
            <p
              ref={subtitleRef}
              className="font-sans text-xs sm:text-sm text-slate-200/85 leading-relaxed max-w-md drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]"
              style={{ fontWeight: 300 }}
            >
              Thoughtfully designed spaces, inspired architecture, and a vision for better living. Connecting visionary engineering with timeless quality.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
