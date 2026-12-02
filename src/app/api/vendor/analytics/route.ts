import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireApprovedVendor } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireApprovedVendor(request);
  if (!authCheck.ok) return authCheck.response;
  const { auth } = authCheck;
  const vendorId = auth.user.id;

  const [totalsRes, propertyWiseRes, aptStatsRes, bookingStatsRes, monthlyRes] = await Promise.all([
    query<{ total_views: string; total_enquiries: string; total_wishlists: string }>(
      `SELECT
         COALESCE((SELECT SUM(views_count) FROM properties WHERE vendor_id = $1 AND deleted_at IS NULL), 0)::text AS total_views,
         (SELECT COUNT(*)::text FROM enquiries WHERE vendor_id = $1) AS total_enquiries,
         (SELECT COUNT(*)::text FROM wishlists w JOIN properties p ON p.id = w.property_id WHERE p.vendor_id = $1) AS total_wishlists`,
      [vendorId]
    ),
    query(
      `SELECT p.id, p.property_code, p.title, p.category, p.status, p.views_count,
              (SELECT COUNT(*)::int FROM enquiries e WHERE e.property_id = p.id) AS enquiries_count,
              (SELECT COUNT(*)::int FROM wishlists w WHERE w.property_id = p.id) AS wishlists_count,
              (SELECT COUNT(*)::int FROM appointments a WHERE a.property_id = p.id) AS appointments_count,
              (SELECT COUNT(*)::int FROM bookings b WHERE b.property_id = p.id) AS bookings_count
       FROM properties p
       WHERE p.vendor_id = $1 AND p.deleted_at IS NULL
       ORDER BY p.views_count DESC, enquiries_count DESC
       LIMIT 20`,
      [vendorId]
    ),
    query<{ status: string; count: string }>(
      `SELECT status, COUNT(*)::text AS count FROM appointments WHERE vendor_id = $1 GROUP BY status`,
      [vendorId]
    ),
    query<{ status: string; count: string }>(
      `SELECT status, COUNT(*)::text AS count FROM bookings WHERE vendor_id = $1 GROUP BY status`,
      [vendorId]
    ),
    query<{ month: string; enquiries: string; appointments: string; bookings: string }>(
      `SELECT
         TO_CHAR(m.month_start, 'Mon YYYY') AS month,
         (SELECT COUNT(*)::text FROM enquiries e WHERE e.vendor_id = $1 AND DATE_TRUNC('month', e.created_at) = m.month_start) AS enquiries,
         (SELECT COUNT(*)::text FROM appointments a WHERE a.vendor_id = $1 AND DATE_TRUNC('month', a.created_at) = m.month_start) AS appointments,
         (SELECT COUNT(*)::text FROM bookings b WHERE b.vendor_id = $1 AND DATE_TRUNC('month', b.created_at) = m.month_start) AS bookings
       FROM generate_series(
         DATE_TRUNC('month', NOW()) - INTERVAL '5 months',
         DATE_TRUNC('month', NOW()),
         INTERVAL '1 month'
       ) AS m(month_start)
       ORDER BY m.month_start ASC`,
      [vendorId]
    ),
  ]);

  const totals = totalsRes.rows[0] || { total_views: "0", total_enquiries: "0", total_wishlists: "0" };

  return jsonNoStore({
    totals: {
      totalViews: Number(totals.total_views),
      totalEnquiries: Number(totals.total_enquiries),
      totalWishlists: Number(totals.total_wishlists),
    },
    propertyWise: propertyWiseRes.rows,
    appointmentStats: aptStatsRes.rows.map((r) => ({ status: r.status, count: Number(r.count) })),
    bookingStats: bookingStatsRes.rows.map((r) => ({ status: r.status, count: Number(r.count) })),
    monthlyPerformance: monthlyRes.rows.map((r) => ({
      month: r.month,
      enquiries: Number(r.enquiries),
      appointments: Number(r.appointments),
      bookings: Number(r.bookings),
    })),
  });
}
