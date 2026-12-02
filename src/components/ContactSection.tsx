"use client";

import React, { useState, useEffect } from "react";
import { Mail, Send, CheckCircle, Building2, AlertCircle } from "lucide-react";
import { apiFetch, fetchPublicProjectsCached } from "@/lib/client-api";

interface ProjectOption {
  slug: string;
  title: string;
  category: string;
}

const DEFAULT_PROJECT_OPTIONS: ProjectOption[] = [
  { slug: "elysium", title: "The Grand Elysium Sky Mansions", category: "Flats & Apartments" },
  { slug: "sereno", title: "Villa Sereno Forest Estates", category: "Villas" },
  { slug: "veridian", title: "Veridian Lakefront Gated Sanctuary", category: "Gated Communities" },
  { slug: "apex-hub", title: "The Apex Commercial Headquarters", category: "Commercial Hubs" },
];

export default function ContactSection() {
  const [projects, setProjects] = useState<ProjectOption[]>(DEFAULT_PROJECT_OPTIONS);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    project: DEFAULT_PROJECT_OPTIONS[0].title,
    consultationType: "Private Site Walkthrough" as
      | "Private Site Walkthrough"
      | "Virtual Architectural Briefing",
    message: "",
  });

  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicProjectsCached()
      .then((data) => {
        const list = data?.projects as ProjectOption[] | undefined;
        if (active && Array.isArray(list) && list.length > 0) {
          setProjects(list);
          setFormData((prev) => ({
            ...prev,
            project: list[0].title,
          }));
        }
      })
      .catch(() => {
        // Keep default options if fetch fails transiently
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setErrorMsg(null);
    setLoading(true);

    try {
      const { ok, data } = await apiFetch<{
        error?: string;
        consultation?: { reference_code: string };
      }>("/api/consultations", {
        method: "POST",
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          projectName: formData.project,
          consultationType: formData.consultationType,
          message: formData.message,
        }),
      });

      if (!ok || !data.consultation) {
        setErrorMsg(data.error || "Unable to submit consultation request. Please check your details.");
        return;
      }

      setSubmittedRef(data.consultation.reference_code);
    } catch {
      setErrorMsg("Network error while contacting the consultation server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="contact"
      className="cv-auto relative pt-12 pb-16 sm:pt-16 sm:pb-20 bg-slate-50 dark:bg-[#06101E] transition-colors duration-100 overflow-hidden scroll-mt-28"
    >
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-gold-500/5 dark:bg-gold-500/10 blur-[120px] pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5 space-y-8">
            <div>
              <h2 className="font-heading text-3xl sm:text-5xl font-extrabold text-navy-950 dark:text-white tracking-tight leading-[1.12]">
                Let&apos;s Build Something <br />
                <span className="gold-gradient-text">Meaningful.</span>
              </h2>

              <p className="mt-4 font-sans text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Connect directly with our architectural advisory team for private site walkthroughs, structural blueprints, and pre-launch previews.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-gold-500/10 dark:bg-gold-500/20 border border-gold-500/30 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5 text-gold-500" />
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 block">
                    Headquarters
                  </span>
                  <p className="font-heading font-semibold text-sm text-navy-950 dark:text-white mt-0.5">
                    Anuradha Construction Experience Centre
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Prime Financial District & Enclave Boulevard
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-gold-500/10 dark:bg-gold-500/20 border border-gold-500/30 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5 text-gold-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 block">
                    Advisory Inquiries
                  </span>
                  <p className="font-heading font-semibold text-sm text-navy-950 dark:text-white mt-0.5 break-all">
                    inquiry@anuradhaconstruction.com
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Mon – Sat · 9:00 AM – 7:00 PM IST
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 min-w-0">
            <div className="p-4 sm:p-10 rounded-3xl bg-white dark:bg-[#0B1F3A]/90 border border-slate-200 dark:border-gold-500/30 shadow-2xl backdrop-blur-xl">
              {submittedRef ? (
                <div className="py-12 flex flex-col items-center text-center animate-fade-in space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                    <CheckCircle className="w-8 h-8" />
                  </div>
                  <h3 className="font-heading text-2xl font-bold text-navy-950 dark:text-white">
                    Consultation Request Saved
                  </h3>
                  <div className="px-4 py-1.5 rounded-full bg-gold-500/15 border border-gold-500/40 font-mono text-xs text-gold-600 dark:text-gold-300 font-bold">
                    Reference ID: {submittedRef}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md">
                    Thank you, <span className="font-semibold text-gold-500">{formData.name}</span>. Your consultation request for {formData.project} is persisted in our system and assigned to an architectural advisor.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedRef(null);
                      setErrorMsg(null);
                      setFormData({
                        name: "",
                        email: "",
                        phone: "",
                        project: projects[0]?.title || DEFAULT_PROJECT_OPTIONS[0].title,
                        consultationType: "Private Site Walkthrough",
                        message: "",
                      });
                    }}
                    className="mt-4 px-6 py-2.5 rounded-full bg-navy-900/10 dark:bg-white/10 text-xs font-mono uppercase tracking-wider text-navy-900 dark:text-white hover:bg-gold-500 hover:text-navy-950 transition-all"
                  >
                    Submit Another Inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {errorMsg && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs sm:text-sm flex items-center gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        Your Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={150}
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Vikramaditya Reddy"
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-navy-900 dark:text-white focus:outline-none focus:border-gold-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        maxLength={255}
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="e.g. vikram@example.com"
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-navy-900 dark:text-white focus:outline-none focus:border-gold-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        Phone Number (Optional)
                      </label>
                      <input
                        type="tel"
                        maxLength={24}
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-navy-900 dark:text-white focus:outline-none focus:border-gold-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        Project of Interest
                      </label>
                      <select
                        value={formData.project}
                        onChange={(e) => setFormData({ ...formData, project: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#06101E] border border-slate-200 dark:border-white/10 text-sm text-navy-900 dark:text-white focus:outline-none focus:border-gold-500 cursor-pointer"
                      >
                        {projects.map((proj) => (
                          <option key={proj.slug} value={proj.title}>
                            {proj.title} ({proj.category})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Consultation Preference
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(
                        [
                          "Private Site Walkthrough",
                          "Virtual Architectural Briefing",
                        ] as const
                      ).map((type) => (
                        <button
                          type="button"
                          key={type}
                          onClick={() => setFormData({ ...formData, consultationType: type })}
                          className={`px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide border transition-all text-left flex items-center justify-between ${
                            formData.consultationType === type
                              ? "border-gold-500 bg-gold-500/10 text-gold-600 dark:text-gold-400"
                              : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                          }`}
                        >
                          <span>{type}</span>
                          {formData.consultationType === type && (
                            <CheckCircle className="w-3.5 h-3.5 text-gold-500" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Your Message or Inquiry
                    </label>
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Please mention preferred dates or specific architectural layout queries..."
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-navy-900 dark:text-white focus:outline-none focus:border-gold-500 transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-4 rounded-xl gold-gradient-bg text-navy-950 font-heading font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-glass-gold hover:opacity-95 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {loading ? (
                      <span className="font-mono">Saving Request...</span>
                    ) : (
                      <>
                        <span>Submit Consultation Request</span>
                        <Send className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
