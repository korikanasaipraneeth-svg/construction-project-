"use client";

import React, { useRef, useEffect } from "react";
import gsap from "gsap";

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  tiltAmount?: number;
  duration?: number;
}

export default function TiltCard({
  children,
  className = "",
  tiltAmount = 10,
  duration = 0.4,
}: TiltCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const quickXRef = useRef<((value: number) => void) | null>(null);
  const quickYRef = useRef<((value: number) => void) | null>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || tiltAmount === 0) {
      quickXRef.current = null;
      quickYRef.current = null;
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(el, { transformPerspective: 1000, transformOrigin: "center center" });
      quickXRef.current = gsap.quickTo(el, "rotationX", { duration, ease: "power2.out" });
      quickYRef.current = gsap.quickTo(el, "rotationY", { duration, ease: "power2.out" });
    }, cardRef);

    const clearRect = () => {
      rectRef.current = null;
    };
    window.addEventListener("resize", clearRect, { passive: true });
    window.addEventListener("scroll", clearRect, { passive: true });
    return () => {
      window.removeEventListener("resize", clearRect);
      window.removeEventListener("scroll", clearRect);
      quickXRef.current = null;
      quickYRef.current = null;
      ctx.revert();
    };
  }, [tiltAmount, duration]);

  const handleMouseEnter = () => {
    if (tiltAmount === 0 || !cardRef.current) return;
    rectRef.current = cardRef.current.getBoundingClientRect();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tiltAmount === 0 || !cardRef.current || !quickXRef.current || !quickYRef.current) return;
    const rect = rectRef.current ?? (rectRef.current = cardRef.current.getBoundingClientRect());
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateX = ((y - centerY) / centerY) * -tiltAmount;
    const rotateY = ((x - centerX) / centerX) * tiltAmount;

    quickXRef.current(rotateX);
    quickYRef.current(rotateY);
  };

  const handleMouseLeave = () => {
    rectRef.current = null;
    if (tiltAmount === 0 || !quickXRef.current || !quickYRef.current) return;
    quickXRef.current(0);
    quickYRef.current(0);
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={tiltAmount > 0 ? handleMouseEnter : undefined}
      onMouseMove={tiltAmount > 0 ? handleMouseMove : undefined}
      onMouseLeave={tiltAmount > 0 ? handleMouseLeave : undefined}
      className={className}
      style={tiltAmount > 0 ? { transformStyle: "preserve-3d", perspective: "1000px" } : undefined}
    >
      {children}
    </div>
  );
}
