"use client";

import React from "react";
import { ArrowUp, Building2, ShieldCheck, Heart } from "lucide-react";

interface FooterProps {}

export default function Footer({}: FooterProps = {}) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  return (
    <footer className="cv-auto relative bg-[#040A14] text-white pt-20 pb-12 border-t border-white/10 overflow-hidden">
      {/* Background Architectural Blueprint grid watermark */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff03_1px,transparent_1px),linear-gradient(to_bottom,#ffffff03_1px,transparent_1px)] bg-[size:3rem_3rem] pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 pb-12 sm:pb-16 border-b border-white/10">
          {/* Brand Info */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-400 to-amber-600 p-[1px] shadow-sm flex items-center justify-center shrink-0">
                <div className="w-full h-full rounded-xl bg-navy-950 flex items-center justify-center">
                  <span className="font-heading font-black text-sm gold-gradient-text tracking-tighter">
                    AC
                  </span>
                </div>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-heading font-extrabold text-sm sm:text-base tracking-wider uppercase text-white">
                  ANURADHA CONSTRUCTION
                </span>
                <span className="font-sans text-[9px] tracking-[0.22em] sm:tracking-[0.25em] uppercase text-gold-400/80 font-medium">
                  ARCHITECTURAL EXCELLENCE
                </span>
              </div>
            </div>

            <p className="font-sans text-xs sm:text-sm text-slate-400 max-w-sm leading-relaxed">
              Pioneering iconic residential enclaves, contemporary villas, and architectural developments engineered for generational longevity.
            </p>
          </div>

          {/* Quick Navigation Links */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="font-mono text-xs uppercase tracking-[0.2em] text-gold-400 font-semibold">
              Exploration
            </h4>
            <ul className="space-y-1 text-xs sm:text-sm text-slate-400">
              <li>
                <a href="/#hero" className="inline-block py-1.5 hover:text-gold-400 transition-colors">
                  Home & Overview
                </a>
              </li>
              <li>
                <a href="/#about" className="inline-block py-1.5 hover:text-gold-400 transition-colors">
                  Corporate Philosophy
                </a>
              </li>
              <li>
                <a href="/#vision" className="inline-block py-1.5 hover:text-gold-400 transition-colors">
                  Design Vision
                </a>
              </li>
              <li>
                <a href="/#projects" className="inline-block py-1.5 hover:text-gold-400 transition-colors">
                  Featured Developments
                </a>
              </li>
              <li>
                <a href="/#contact" className="inline-block py-1.5 hover:text-gold-400 transition-colors">
                  Advisory Consultation
                </a>
              </li>
            </ul>
          </div>

          {/* Compliance & Regulatory Desk */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="font-mono text-xs uppercase tracking-[0.2em] text-gold-400 font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-gold-400 shrink-0" />
              <span>RERA Compliance</span>
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              All ongoing residential projects are registered in accordance with the Real Estate (Regulation and Development) Act. Visual blueprints and 3D architectural representations displayed are indicative conceptual renders.
            </p>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] font-mono text-slate-300 break-words">
              <span>RERA REGISTRATION ID:</span> <br />
              <span className="text-gold-400 font-bold break-all">PRM/KA/RERA/1251/310/PR/240915</span>
            </div>
          </div>
        </div>

        {/* Bottom Credits & Back to Top */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-mono text-center sm:text-left">
          <p>© {new Date().getFullYear()} ANURADHA CONSTRUCTION. All rights reserved.</p>

          <button
            onClick={scrollToTop}
            className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-lg hover:text-gold-400 transition-colors"
          >
            <span>BACK TO TOP</span>
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
