"use client";

import React, { useEffect, useState, useCallback } from "react";
import { MessageSquare, Search } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { EmptyState, SkeletonGrid, StatusBadge, formatDate } from "@/components/dashboard/ui";

interface AdminEnquiryRow {
  id: string;
  enquiry_code: string;
  subject: string;
  status: string;
  is_reported: boolean;
  property_title: string;
  property_code: string;
  buyer_name: string;
  buyer_email: string;
  vendor_name: string;
  vendor_company: string;
  message_count: number;
  vendor_reply_count: number;
  created_at: string;
}

export default function AdminEnquiriesPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [enquiries, setEnquiries] = useState<AdminEnquiryRow[]>([]);
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 250);
  const [status, setStatus] = useState("ALL");
  const [unansweredOnly, setUnansweredOnly] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
      if (status !== "ALL") sp.set("status", status);
      if (unansweredOnly) sp.set("unanswered", "true");
      const res = await apiFetch<{ enquiries: AdminEnquiryRow[] }>(`/api/admin/enquiries?${sp.toString()}`);
      if (res.ok) {
        setEnquiries(res.data.enquiries || []);
        setHasLoaded(true);
      }
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, status, unansweredOnly]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] dark:text-white" style={{ fontFamily: "Manrope, sans-serif" }}>
          Enquiry Management
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Monitor buyer-vendor enquiry response SLAs, identify unanswered threads, and review reported enquiries.
        </p>
      </div>

      <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search enquiry ID, buyer, vendor, property..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="RESPONDED">Responded</option>
          <option value="CLOSED">Closed</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={unansweredOnly}
            onChange={(e) => setUnansweredOnly(e.target.checked)}
          />
          <span>Unanswered Only</span>
        </label>
      </div>

      {loading && !hasLoaded ? (
        <SkeletonGrid count={4} />
      ) : enquiries.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No Enquiries Found" description="No enquiry records match the current filters." />
      ) : (
        <div className="bg-white dark:bg-[#0B1F3A]/75 border border-[#E2E8F0] dark:border-white/10 rounded-2xl overflow-hidden shadow-elevation-1">
          <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-white/10">
            {enquiries.map((e) => (
              <div key={e.id} className="p-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-[#D4A72C]">{e.enquiry_code}</span>
                    <p className="font-semibold text-sm text-[#111827] dark:text-white break-words">{e.property_title}</p>
                  </div>
                  <StatusBadge status={e.status} />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] dark:bg-white/5 p-2.5 rounded-xl">
                  <div>
                    <span className="text-[#64748B] block">Buyer</span>
                    <span className="font-medium">{e.buyer_name}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Vendor</span>
                    <span className="font-medium">{e.vendor_company || e.vendor_name}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>{e.vendor_reply_count} / {e.message_count} msgs</span>
                  <span>{formatDate(e.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAFC] dark:bg-[#06101E] text-left text-xs text-[#64748B] uppercase">
                <tr>
                  <th className="py-3 px-4">Enquiry ID</th>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Responses</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10 text-xs">
                {enquiries.map((e) => (
                  <tr key={e.id}>
                    <td className="py-3 px-4 font-mono font-semibold">{e.enquiry_code}</td>
                    <td className="py-3 px-4">{e.property_title}</td>
                    <td className="py-3 px-4">{e.buyer_name}</td>
                    <td className="py-3 px-4">{e.vendor_company || e.vendor_name}</td>
                    <td className="py-3 px-4">{e.vendor_reply_count} / {e.message_count} msgs</td>
                    <td className="py-3 px-4"><StatusBadge status={e.status} /></td>
                    <td className="py-3 px-4">{formatDate(e.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
