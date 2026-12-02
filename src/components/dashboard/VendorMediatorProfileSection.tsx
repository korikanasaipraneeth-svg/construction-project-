"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Compass, MapPin, Plus, Shield, Star, Trash2, Save } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { PROPERTY_CATEGORIES } from "@/lib/constants";
import { ToastBanner } from "./ui";

interface LocationOption {
  id: string;
  country: string;
  state: string;
  district: string;
  city: string;
  area: string;
  locality: string;
  pincode: string | null;
  is_primary?: boolean;
}

export default function VendorMediatorProfileSection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [mediatorCode, setMediatorCode] = useState("");
  const [bio, setBio] = useState("");
  const [experienceYears, setExperienceYears] = useState(0);
  const [specializations, setSpecializations] = useState<string[]>([]);
  const [profileVisibility, setProfileVisibility] = useState("MEDIATORS_ONLY");
  const [connectionVisibility, setConnectionVisibility] = useState("CONNECTIONS_ONLY");
  const [contactPrivacy, setContactPrivacy] = useState("CONNECTIONS_ONLY");
  const [workingLocations, setWorkingLocations] = useState<LocationOption[]>([]);

  // Cascading location picker
  const [hierarchy, setHierarchy] = useState<{
    states: string[];
    districts: string[];
    cities: string[];
    areas: string[];
  }>({ states: [], districts: [], cities: [], areas: [] });
  const [availableLocations, setAvailableLocations] = useState<LocationOption[]>([]);
  const [locFilter, setLocFilter] = useState({ state: "", district: "", city: "", area: "" });
  const [selectedLocId, setSelectedLocId] = useState("");

  const loadLocationsCatalog = useCallback(async (f: typeof locFilter) => {
    const sp = new URLSearchParams();
    if (f.state) sp.set("state", f.state);
    if (f.district) sp.set("district", f.district);
    if (f.city) sp.set("city", f.city);
    if (f.area) sp.set("area", f.area);

    const res = await apiFetch<{
      locations: LocationOption[];
      hierarchy: typeof hierarchy;
      workingLocations: LocationOption[];
    }>(`/api/vendor/locations?${sp.toString()}`);

    if (res.ok) {
      setHierarchy(res.data.hierarchy || { states: [], districts: [], cities: [], areas: [] });
      setAvailableLocations(res.data.locations || []);
      setSelectedLocId(res.data.locations?.[0]?.id || "");
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const [mpRes, locRes] = await Promise.all([
        apiFetch<{
          mediatorProfile: {
            mediator_code: string;
            bio: string | null;
            experience_years: number;
            specializations: string[];
            profile_visibility: string;
            connection_visibility: string;
            contact_privacy: string;
          } | null;
          workingLocations: LocationOption[];
        }>("/api/vendor/mediator-profile"),
        apiFetch<{
          locations: LocationOption[];
          hierarchy: typeof hierarchy;
        }>("/api/vendor/locations"),
      ]);

      if (mpRes.ok && mpRes.data.mediatorProfile) {
        const mp = mpRes.data.mediatorProfile;
        setMediatorCode(mp.mediator_code || "");
        setBio(mp.bio || "");
        setExperienceYears(Number(mp.experience_years || 0));
        setSpecializations(Array.isArray(mp.specializations) ? mp.specializations : []);
        setProfileVisibility(mp.profile_visibility || "MEDIATORS_ONLY");
        setConnectionVisibility(mp.connection_visibility || "CONNECTIONS_ONLY");
        setContactPrivacy(mp.contact_privacy || "CONNECTIONS_ONLY");
        setWorkingLocations(mpRes.data.workingLocations || []);
      }

      if (locRes.ok) {
        setHierarchy(locRes.data.hierarchy || { states: [], districts: [], cities: [], areas: [] });
        setAvailableLocations(locRes.data.locations || []);
        setSelectedLocId(locRes.data.locations?.[0]?.id || "");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleCascadeChange = async (next: typeof locFilter) => {
    setLocFilter(next);
    await loadLocationsCatalog(next);
  };

  const toggleSpecialization = (cat: string) => {
    setSpecializations((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleAddWorkingLocation = () => {
    if (!selectedLocId) return;
    if (workingLocations.some((l) => l.id === selectedLocId)) return;
    const match = availableLocations.find((l) => l.id === selectedLocId);
    if (!match) return;
    setWorkingLocations((prev) => [
      ...prev,
      { ...match, is_primary: prev.length === 0 },
    ]);
  };

  const handleRemoveWorkingLocation = (id: string) => {
    setWorkingLocations((prev) => {
      const next = prev.filter((l) => l.id !== id);
      if (next.length > 0 && !next.some((l) => l.is_primary)) {
        next[0] = { ...next[0], is_primary: true };
      }
      return next;
    });
  };

  const handleSetPrimary = (id: string) => {
    setWorkingLocations((prev) => prev.map((l) => ({ ...l, is_primary: l.id === id })));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const primary = workingLocations.find((l) => l.is_primary)?.id || workingLocations[0]?.id || null;
      const res = await apiFetch<{ updated?: boolean; workingLocations?: LocationOption[]; error?: string }>(
        "/api/vendor/mediator-profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            bio,
            experienceYears,
            specializations,
            profileVisibility,
            connectionVisibility,
            contactPrivacy,
            workingLocationIds: workingLocations.map((l) => l.id),
            primaryLocationId: primary,
          }),
        }
      );
      if (!res.ok) {
        setBanner({ type: "error", text: res.data.error || "Unable to save mediator network settings." });
        return;
      }
      if (res.data.workingLocations) setWorkingLocations(res.data.workingLocations);
      setBanner({ type: "success", text: "Mediator Network profile, privacy & working locations saved." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <form
      id="mediator-network"
      onSubmit={handleSave}
      className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-6 space-y-5 shadow-elevation-1"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#D4A72C]/15 text-[#916F13] dark:text-[#F5E3A1] flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
              Mediator Network Profile, Operating Locations & Privacy
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Mediator ID: <span className="font-mono font-semibold text-[#0B1F3A] dark:text-[#D4A72C]">{mediatorCode || "Assigned on save"}</span> · Configure your discovery locations and contact privacy.
            </p>
          </div>
        </div>
      </div>

      <ToastBanner banner={banner} onClose={() => setBanner(null)} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">
            Professional Biography
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe your real-estate advisory focus, developer partnerships, and regional expertise..."
            className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">
            Experience (Years)
          </label>
          <input
            type="number"
            min={0}
            max={80}
            value={experienceYears}
            onChange={(e) => setExperienceYears(Math.max(0, Math.min(80, Number(e.target.value) || 0)))}
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          />
        </div>
      </div>

      {/* Specializations */}
      <div>
        <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-2">
          Property Specializations
        </label>
        <div className="flex flex-wrap gap-2">
          {PROPERTY_CATEGORIES.map((cat) => {
            const active = specializations.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleSpecialization(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                  active
                    ? "bg-[#0B1F3A] text-white border-[#0B1F3A] dark:bg-[#D4A72C] dark:text-[#0B1F3A] dark:border-[#D4A72C]"
                    : "bg-[#F8FAFC] dark:bg-[#06101E] text-[#64748B] dark:text-slate-300 border-[#E2E8F0] dark:border-white/15"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cascading Working Locations */}
      <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#06101E] border border-[#E2E8F0] dark:border-white/10 space-y-3">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#0F9D8A]" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111827] dark:text-white">
            Operating Working Locations (Cascading Selector)
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <select
            value={locFilter.state}
            onChange={(e) =>
              handleCascadeChange({ state: e.target.value, district: "", city: "", area: "" })
            }
            className="h-9 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-xs"
          >
            <option value="">All States</option>
            {hierarchy.states.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={locFilter.district}
            onChange={(e) =>
              handleCascadeChange({ ...locFilter, district: e.target.value, city: "", area: "" })
            }
            className="h-9 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-xs"
          >
            <option value="">All Districts</option>
            {hierarchy.districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={locFilter.city}
            onChange={(e) =>
              handleCascadeChange({ ...locFilter, city: e.target.value, area: "" })
            }
            className="h-9 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-xs"
          >
            <option value="">All Cities</option>
            {hierarchy.cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={selectedLocId}
            onChange={(e) => setSelectedLocId(e.target.value)}
            className="h-9 px-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1F3A] text-xs"
          >
            {availableLocations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.area} · {l.locality} ({l.city})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleAddWorkingLocation}
            className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-[#0F9D8A] text-white text-xs font-semibold hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Location</span>
          </button>
        </div>

        {workingLocations.length === 0 ? (
          <p className="text-xs text-amber-600 dark:text-amber-300">
            No working locations selected yet. Add at least one location so nearby mediators can discover you.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {workingLocations.map((loc) => (
              <div
                key={loc.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1F3A] border border-[#E2E8F0] dark:border-white/15 text-xs"
              >
                <button
                  type="button"
                  onClick={() => handleSetPrimary(loc.id)}
                  title="Set as primary operating location"
                  className={loc.is_primary ? "text-[#D4A72C]" : "text-slate-400 hover:text-[#D4A72C]"}
                >
                  <Star className="w-3.5 h-3.5 fill-current" />
                </button>
                <span>
                  {loc.area}, {loc.locality} · {loc.city} ({loc.state})
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveWorkingLocation(loc.id)}
                  aria-label="Remove working location"
                  className="text-rose-500 hover:text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Privacy Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-[#D4A72C]" />
            <span>Profile Discovery Visibility</span>
          </label>
          <select
            value={profileVisibility}
            onChange={(e) => setProfileVisibility(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="MEDIATORS_ONLY">Verified Mediators Only</option>
            <option value="PUBLIC_MEDIATORS">Open Network Discovery</option>
            <option value="HIDDEN">Hidden from Discovery</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">
            Connection List Visibility
          </label>
          <select
            value={connectionVisibility}
            onChange={(e) => setConnectionVisibility(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="CONNECTIONS_ONLY">Connected Mediators Only</option>
            <option value="PUBLIC">Visible on Profile</option>
            <option value="PRIVATE">Private (Hidden)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1">
            Contact Details Privacy
          </label>
          <select
            value={contactPrivacy}
            onChange={(e) => setContactPrivacy(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          >
            <option value="CONNECTIONS_ONLY">Reveal After Connection Accepted</option>
            <option value="COLLABORATION_ONLY">Reveal Only in Active Collaboration</option>
            <option value="HIDDEN">Always Hidden</option>
          </select>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-sm font-medium hover:opacity-90 disabled:opacity-50"
      >
        <Save className="w-4 h-4" />
        <span>{saving ? "Saving..." : "Save Mediator Network Settings"}</span>
      </button>
    </form>
  );
}
