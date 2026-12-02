"use client";

import React from "react";
import { preload } from "react-dom";
import dynamic from "next/dynamic";
import SmoothScroll from "@/components/SmoothScroll";
import FloatingNavbar from "@/components/FloatingNavbar";
import HeroSection from "@/components/HeroSection";
import AboutSection from "@/components/AboutSection";
import SectionDivider from "@/components/SectionDivider";

const VisionSection = dynamic(() => import("@/components/VisionSection"));
const ProjectCarousel = dynamic(() => import("@/components/ProjectCarousel"));
const ArchitecturalStorytelling = dynamic(
  () => import("@/components/ArchitecturalStorytelling")
);
const ContactSection = dynamic(() => import("@/components/ContactSection"));
const Footer = dynamic(() => import("@/components/Footer"));

export default function Home() {
  preload("/hero-frames/frame-001.webp", { as: "image", fetchPriority: "high" });

  return (
    <SmoothScroll>
      <main className="relative min-h-screen bg-slate-50 dark:bg-[#06101E] text-navy-950 dark:text-white">
        {/* Floating Glass Navigation Bar */}
        <FloatingNavbar />

        {/* Hero Section (eagerly hydrated LCP path) */}
        <HeroSection />

        {/* About Section */}
        <AboutSection />

        {/* Vision Section with Scroll-Scrubbed Frames & Mouse Parallax (SSR + split chunk) */}
        <VisionSection />

        {/* Section Transition Bridge: Vision -> Projects */}
        <SectionDivider
          fromTone="navy"
          toTone="white"
        />

        {/* Featured Projects with 3D Curved Carousel (SSR + split chunk) */}
        <ProjectCarousel />

        {/* Architectural Storytelling & Undulating Ticker (SSR + split chunk) */}
        <ArchitecturalStorytelling />

        {/* Section Transition Bridge: Storytelling -> Contact */}
        <SectionDivider
          fromTone="white"
          toTone="slate"
        />

        {/* Contact Section (SSR + split chunk) */}
        <ContactSection />

        {/* Architectural Footer (SSR + split chunk) */}
        <Footer />
      </main>
    </SmoothScroll>
  );
}
