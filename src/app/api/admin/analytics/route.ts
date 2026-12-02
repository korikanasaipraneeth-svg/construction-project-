import { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authCheck = await requireAuth(request, { allowedRoles: ["admin"] });
  if (!authCheck.ok) return authCheck.response;

  const [summaryRes, categoryRes, locationRes, monthlyRes] = await Promise.all([
    query<{
      total_users: string;
      approved_vendors: string;
      total_properties: string;
      active_listings: string;
      pending_approvals: string;
      total_enquiries: string;
      total_appointments: string;
      total_bookings: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::text FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'customer') AS total_users,
         (SELECT COUNT(*)::text FROM vendor_profiles WHERE approval_status = 'APPROVED') AS approved_vendors,
         (SELECT COUNT(*)::text FROM properties WHERE deleted_at IS NULL) AS total_properties,
         (SELECT COUNT(*)::text FROM properties WHERE deleted_at IS NULL AND status = 'PUBLISHED') AS active_listings,
         ((SELECT COUNT(*) FROM vendor_profiles WHERE approval_status IN ('PENDING', 'DOCUMENTS_REQUIRED')) +
          (SELECT COUNT(*) FROM properties WHERE deleted_at IS NULL AND status = 'PENDING_APPROVAL'))::text AS pending_approvals,
         (SELECT COUNT(*)::text FROM enquiries) AS total_enquiries,
         (SELECT COUNT(*)::text FROM appointments) AS total_appointments,
         (SELECT COUNT(*)::text FROM bookings) AS total_bookings`
    ),
    query<{ category: string; count: string }>(
      `SELECT category, COUNT(*)::text AS count
       FROM properties
       WHERE deleted_at IS NULL
       GROUP BY category
       ORDER BY COUNT(*) DESC`
    ),
    query<{ city: string; count: string }>(
      `SELECT city, COUNT(*)::text AS count
       FROM properties
       WHERE deleted_at IS NULL
       GROUP BY city
       ORDER BY COUNT(*) DESC
       LIMIT 10`
    ),
    query<{
      month: string;
      users: string;
      vendors: string;
      properties: string;
      appointments: string;
      bookings: string;
    }>(
      `SELECT
         TO_CHAR(m.month_start, 'Mon YYYY') AS month,
         (SELECT COUNT(*)::text FROM users u JOIN roles r ON r.id = u.role_id
          WHERE r.name = 'customer' AND DATE_TRUNC('month', u.created_at) = m.month_start) AS users,
         (SELECT COUNT(*)::text FROM users u JOIN roles r ON r.id = u.role_id
          WHERE r.name = 'vendor' AND DATE_TRUNC('month', u.created_at) = m.month_start) AS vendors,
         (SELECT COUNT(*)::text FROM properties p
          WHERE p.deleted_at IS NULL AND DATE_TRUNC('month', p.created_at) = m.month_start) AS properties,
         (SELECT COUNT(*)::text FROM appointments a
          WHERE DATE_TRUNC('month', a.created_at) = m.month_start) AS appointments,
         (SELECT COUNT(*)::text FROM bookings b
          WHERE DATE_TRUNC('month', b.created_at) = m.month_start) AS bookings
       FROM generate_series(
         DATE_TRUNC('month', NOW()) - INTERVAL '5 months',
         DATE_TRUNC('month', NOW()),
         INTERVAL '1 month'
       ) AS m(month_start)
       ORDER BY m.month_start ASC`
    ),
  ]);

  const s = summaryRes.rows[0];
  return jsonNoStore({
    summary: {
      totalUsers: Number(s?.total_users || 0),
      approvedVendors: Number(s?.approved_vendors || 0),
      totalProperties: Number(s?.total_properties || 0),
      activeListings: Number(s?.active_listings || 0),
      pendingApprovals: Number(s?.pending_approvals || 0),
      totalEnquiries: Number(s?.total_enquiries || 0),
      totalAppointments: Number(s?.total_appointments || 0),
      totalBookings: Number(s?.total_bookings || 0),
    },
    categoryDistribution: categoryRes.rows.map((r) => ({ category: r.category, count: Number(r.count) })),
    locationDistribution: locationRes.rows.map((r) => ({ city: r.city, count: Number(r.count) })),
    monthlyTrends: monthlyRes.rows.map((r) => ({
      month: r.month,
      users: Number(r.users),
      vendors: Number(r.vendors),
      properties: Number(r.properties),
      appointments: Number(r.appointments),
      bookings: Number(r.bookings),
    })),
  });
}
