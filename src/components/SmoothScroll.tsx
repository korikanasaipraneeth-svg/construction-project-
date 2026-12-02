"use client";

import React, { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";

declare global {
  interface Window {
    __lenis?: {
      scrollTo: (
        target: number | string | HTMLElement,
        options?: { offset?: number; immediate?: boolean }
      ) => void;
    };
  }
}

export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    // Lightweight native scroll bridge (zero perpetual 60-120fps idle rAF ticker overhead for 0ms INP)
    window.__lenis = {
      scrollTo: (target, options) => {
        const offset = options?.offset ?? 0;
        const behavior: ScrollBehavior = options?.immediate ? "auto" : "smooth";
        if (typeof target === "number") {
          window.scrollTo({ top: target + offset, behavior });
          return;
        }
        const el =
          typeof target === "string"
            ? document.querySelector<HTMLElement>(target)
            : target;
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY + offset;
          window.scrollTo({ top, behavior });
        }
      },
    };

    const onScroll = () => {
      ScrollTrigger.update();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    ScrollTrigger.update();

    return () => {
      window.removeEventListener("scroll", onScroll);
      delete window.__lenis;
    };
  }, []);

  return <>{children}</>;
}
