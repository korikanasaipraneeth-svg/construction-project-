"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, ShieldCheck, Lock } from "lucide-react";
import ContactSection from "@/components/ContactSection";
import Footer from "@/components/Footer";
import { apiFetch } from "@/lib/client-api";

interface UserSummary {
  fullName: string;
  email: string;
  role: string;
}

export default function ConsultationPage() {
  const [user, setUser] = useState<UserSummary | null>(null);

  useEffect(() => {
    let active = true;
    const hasSessionHint =
      typeof document !== "undefined" && /(?:^|;\s*)anuradha_csrf=/.test(document.cookie);
    if (!hasSessionHint) return;
    apiFetch<{ authenticated?: boolean; user?: UserSummary | null }>("/api/auth/me", {}, false)
      .then(({ ok, data }) => {
        if (active && ok && data.authenticated && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#06101E] text-navy-950 dark:text-white flex flex-col">
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#040A14]/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-slate-100 dark:bg-white/10 text-xs font-semibold hover:bg-gold-500 hover:text-navy-950 transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-gold-500 shrink-0" />
              <span className="font-heading font-bold text-xs sm:text-sm tracking-wider uppercase truncate">
                <span className="sm:hidden">Consultation</span>
                <span className="hidden sm:inline">Private Consultation Desk</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {user ? (
              <Link
                href="/portal"
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full gold-gradient-bg text-navy-950 font-heading font-bold text-[11px] sm:text-xs uppercase tracking-wider shadow-glass-gold whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="sm:hidden">Portal</span>
                <span className="hidden sm:inline">Open Client Portal</span>
              </Link>
            ) : (
              <Link
                href="/signin"
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full gold-gradient-bg text-navy-950 font-heading font-bold text-[11px] sm:text-xs uppercase tracking-wider shadow-glass-gold whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="sm:hidden">Sign In</span>
                <span className="hidden sm:inline">Client Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <ContactSection />
      </main>

      <Footer />
    </div>
  );
}
