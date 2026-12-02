import { query } from "./db";

export interface AdminDashboardData {
  kpis: {
    totalUsers: number;
    totalVendors: number;
    pendingVendorApprovals: number;
    totalProperties: number;
    pendingPropertyApprovals: number;
    totalEnquiries: number;
    totalAppointments: number;
    totalBookings: number;
  };
  pendingVendors: {
    id: string;
    email: string;
    full_name: string;
    phone: string | null;
    created_at: string;
    company_name: string;
    gstin: string;
    vendor_type: string;
    approval_status: string;
  }[];
  pendingProperties: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    city: string;
    total_price: number;
    status: string;
    created_at: string;
    vendor_company: string;
    vendor_name: string;
  }[];
  recentRegistrations: {
    id: string;
    email: string;
    full_name: string;
    role: string;
    is_active: boolean;
    created_at: string;
  }[];
  recentListings: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    city: string;
    total_price: number;
    status: string;
    created_at: string;
    vendor_company: string;
  }[];
  recentEnquiries: {
    id: string;
    enquiry_code: string;
    subject: string;
    status: string;
    created_at: string;
    property_title: string;
    buyer_name: string;
  }[];
  recentComplaints: {
    id: string;
    query_code: string;
    category: string;
    subject: string;
    priority: string;
    status: string;
    created_at: string;
    creator_name: string;
  }[];
  recentActivities: {
    id: number;
    event_type: string;
    severity: string;
    actor_email: string | null;
    target_resource: string | null;
    status: string;
    created_at: string;
  }[];
  growthAnalytics: {
    month: string;
    users: number;
    vendors: number;
    properties: number;
  }[];
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const [
    kpisRes,
    listsRes,
    growthRes,
  ] = await Promise.all([
    query<{
      total_users: string;
      total_vendors: string;
      pending_vendors: string;
      total_properties: string;
      pending_properties: string;
      total_enquiries: string;
      total_appointments: string;
      total_bookings: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::text FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'customer') AS total_users,
         (SELECT COUNT(*)::text FROM vendor_profiles) AS total_vendors,
         (SELECT COUNT(*)::text FROM vendor_profiles WHERE approval_status IN ('PENDING', 'DOCUMENTS_REQUIRED')) AS pending_vendors,
         (SELECT COUNT(*)::text FROM properties WHERE deleted_at IS NULL) AS total_properties,
         (SELECT COUNT(*)::text FROM properties WHERE deleted_at IS NULL AND status = 'PENDING_APPROVAL') AS pending_properties,
         (SELECT COUNT(*)::text FROM enquiries) AS total_enquiries,
         (SELECT COUNT(*)::text FROM appointments) AS total_appointments,
         (SELECT COUNT(*)::text FROM bookings) AS total_bookings`
    ),
    query<{
      pending_vendors: AdminDashboardData["pendingVendors"];
      pending_properties: AdminDashboardData["pendingProperties"];
      recent_registrations: AdminDashboardData["recentRegistrations"];
      recent_listings: AdminDashboardData["recentListings"];
      recent_enquiries: AdminDashboardData["recentEnquiries"];
      recent_complaints: AdminDashboardData["recentComplaints"];
      recent_activities: AdminDashboardData["recentActivities"];
    }>(
      `SELECT
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT u.id, u.email, u.full_name, u.phone, u.created_at,
                    vp.company_name, vp.gstin, vp.vendor_type, vp.approval_status
             FROM vendor_profiles vp
             JOIN users u ON u.id = vp.user_id
             WHERE vp.approval_status IN ('PENDING', 'DOCUMENTS_REQUIRED')
             ORDER BY u.created_at DESC
             LIMIT 6
           ) t
         ), '[]'::json) AS pending_vendors,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT p.id, p.property_code, p.title, p.category, p.city, p.total_price, p.status, p.created_at,
                    vp.company_name AS vendor_company, u.full_name AS vendor_name
             FROM properties p
             JOIN users u ON u.id = p.vendor_id
             JOIN vendor_profiles vp ON vp.user_id = u.id
             WHERE p.deleted_at IS NULL AND p.status = 'PENDING_APPROVAL'
             ORDER BY p.created_at DESC
             LIMIT 6
           ) t
         ), '[]'::json) AS pending_properties,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT u.id, u.email, u.full_name, r.name AS role, u.is_active, u.created_at
             FROM users u
             JOIN roles r ON r.id = u.role_id
             ORDER BY u.created_at DESC
             LIMIT 6
           ) t
         ), '[]'::json) AS recent_registrations,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT p.id, p.property_code, p.title, p.category, p.city, p.total_price, p.status, p.created_at,
                    vp.company_name AS vendor_company
             FROM properties p
             JOIN vendor_profiles vp ON vp.user_id = p.vendor_id
             WHERE p.deleted_at IS NULL
             ORDER BY p.created_at DESC
             LIMIT 6
           ) t
         ), '[]'::json) AS recent_listings,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT e.id, e.enquiry_code, e.subject, e.status, e.created_at,
                    p.title AS property_title, u.full_name AS buyer_name
             FROM enquiries e
             JOIN properties p ON p.id = e.property_id
             JOIN users u ON u.id = e.user_id
             ORDER BY e.created_at DESC
             LIMIT 6
           ) t
         ), '[]'::json) AS recent_enquiries,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT sq.id, sq.query_code, sq.category, sq.subject, sq.priority, sq.status, sq.created_at,
                    u.full_name AS creator_name
             FROM support_queries sq
             JOIN users u ON u.id = sq.created_by
             ORDER BY sq.created_at DESC
             LIMIT 6
           ) t
         ), '[]'::json) AS recent_complaints,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT id, event_type, severity, actor_email, target_resource, status, created_at
             FROM security_audit_logs
             ORDER BY created_at DESC
             LIMIT 8
           ) t
         ), '[]'::json) AS recent_activities`
    ),
    query<{ month: string; users: string; vendors: string; properties: string }>(
      `WITH months AS (
         SELECT generate_series(
           DATE_TRUNC('month', NOW()) - INTERVAL '5 months',
           DATE_TRUNC('month', NOW()),
           INTERVAL '1 month'
         ) AS month_start
       ),
       user_counts AS (
         SELECT DATE_TRUNC('month', u.created_at) AS month_start,
                COUNT(*) FILTER (WHERE r.name = 'customer')::text AS users,
                COUNT(*) FILTER (WHERE r.name = 'vendor')::text AS vendors
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.created_at >= DATE_TRUNC('month', NOW()) - INTERVAL '5 months'
           AND r.name IN ('customer', 'vendor')
         GROUP BY 1
       ),
       prop_counts AS (
         SELECT DATE_TRUNC('month', p.created_at) AS month_start,
                COUNT(*)::text AS properties
         FROM properties p
         WHERE p.deleted_at IS NULL
           AND p.created_at >= DATE_TRUNC('month', NOW()) - INTERVAL '5 months'
         GROUP BY 1
       )
       SELECT
         TO_CHAR(m.month_start, 'Mon YYYY') AS month,
         COALESCE(uc.users, '0') AS users,
         COALESCE(uc.vendors, '0') AS vendors,
         COALESCE(pc.properties, '0') AS properties
       FROM months m
       LEFT JOIN user_counts uc ON uc.month_start = m.month_start
       LEFT JOIN prop_counts pc ON pc.month_start = m.month_start
       ORDER BY m.month_start ASC`
    ),
  ]);

  const k = kpisRes.rows[0];
  const lists = listsRes.rows[0];

  return {
    kpis: {
      totalUsers: Number(k?.total_users || 0),
      totalVendors: Number(k?.total_vendors || 0),
      pendingVendorApprovals: Number(k?.pending_vendors || 0),
      totalProperties: Number(k?.total_properties || 0),
      pendingPropertyApprovals: Number(k?.pending_properties || 0),
      totalEnquiries: Number(k?.total_enquiries || 0),
      totalAppointments: Number(k?.total_appointments || 0),
      totalBookings: Number(k?.total_bookings || 0),
    },
    pendingVendors: lists?.pending_vendors || [],
    pendingProperties: lists?.pending_properties || [],
    recentRegistrations: lists?.recent_registrations || [],
    recentListings: lists?.recent_listings || [],
    recentEnquiries: lists?.recent_enquiries || [],
    recentComplaints: lists?.recent_complaints || [],
    recentActivities: lists?.recent_activities || [],
    growthAnalytics: growthRes.rows.map((r) => ({
      month: r.month,
      users: Number(r.users),
      vendors: Number(r.vendors),
      properties: Number(r.properties),
    })),
  };
}

export interface VendorDashboardData {
  userSummary: {
    fullName: string;
    vendorCompanyName: string;
  };
  kpis: {
    totalProperties: number;
    activeListings: number;
    totalEnquiries: number;
    upcomingSiteVisits: number;
    activeBookings: number;
  };
  statusOverview: { status: string; count: number }[];
  propertyPerformance: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    status: string;
    views_count: number;
    total_price: number;
    enquiry_count: number;
    appointment_count: number;
    booking_count: number;
  }[];
  recentEnquiries: {
    id: string;
    lead_code: string;
    customer_name: string;
    status: string;
    priority: string;
    created_at: string;
    property_title: string;
    enquiry_code: string | null;
    subject: string | null;
  }[];
  upcomingAppointments: {
    id: string;
    appointment_code: string;
    scheduled_date: string;
    time_slot: string;
    status: string;
    property_title: string;
    buyer_name: string;
  }[];
  recentBookings: {
    id: string;
    booking_code: string;
    booking_amount: number;
    status: string;
    payment_status: string;
    created_at: string;
    property_title: string;
    buyer_name: string;
  }[];
}

export async function getVendorDashboardData(
  vendorId: string,
  fullName: string,
  vendorCompanyName: string
): Promise<VendorDashboardData> {
  const [kpiRes, listsRes] = await Promise.all([
    query<{
      total_properties: string;
      active_listings: string;
      total_enquiries: string;
      upcoming_visits: string;
      active_bookings: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::text FROM properties WHERE vendor_id = $1 AND deleted_at IS NULL) AS total_properties,
         (SELECT COUNT(*)::text FROM properties WHERE vendor_id = $1 AND deleted_at IS NULL AND status = 'PUBLISHED') AS active_listings,
         (SELECT COUNT(*)::text FROM enquiries WHERE vendor_id = $1) AS total_enquiries,
         (SELECT COUNT(*)::text FROM appointments
          WHERE vendor_id = $1 AND status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED')
            AND scheduled_date >= CURRENT_DATE) AS upcoming_visits,
         (SELECT COUNT(*)::text FROM bookings
          WHERE vendor_id = $1 AND status NOT IN ('CANCELLED', 'COMPLETED')) AS active_bookings`,
      [vendorId]
    ),
    query<{
      status_overview: { status: string; count: number }[];
      property_performance: VendorDashboardData["propertyPerformance"];
      recent_enquiries: VendorDashboardData["recentEnquiries"];
      upcoming_appointments: VendorDashboardData["upcomingAppointments"];
      recent_bookings: VendorDashboardData["recentBookings"];
    }>(
      `SELECT
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT status, COUNT(*)::int AS count
             FROM properties
             WHERE vendor_id = $1 AND deleted_at IS NULL
             GROUP BY status
           ) t
         ), '[]'::json) AS status_overview,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT p.id, p.property_code, p.title, p.category, p.status, p.views_count, p.total_price,
                    COALESCE(eq.cnt, 0) AS enquiry_count,
                    COALESCE(ap.cnt, 0) AS appointment_count,
                    COALESCE(bk.cnt, 0) AS booking_count
             FROM properties p
             LEFT JOIN LATERAL (SELECT COUNT(*)::int AS cnt FROM enquiries e WHERE e.property_id = p.id) eq ON TRUE
             LEFT JOIN LATERAL (SELECT COUNT(*)::int AS cnt FROM appointments a WHERE a.property_id = p.id) ap ON TRUE
             LEFT JOIN LATERAL (SELECT COUNT(*)::int AS cnt FROM bookings b WHERE b.property_id = p.id) bk ON TRUE
             WHERE p.vendor_id = $1 AND p.deleted_at IS NULL
             ORDER BY p.views_count DESC, p.created_at DESC
             LIMIT 6
           ) t
         ), '[]'::json) AS property_performance,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT l.id, l.lead_code, l.customer_name, l.status, l.priority, l.created_at,
                    p.title AS property_title, e.enquiry_code, e.subject
             FROM leads l
             JOIN properties p ON p.id = l.property_id
             LEFT JOIN enquiries e ON e.id = l.enquiry_id
             WHERE l.vendor_id = $1
             ORDER BY l.created_at DESC
             LIMIT 5
           ) t
         ), '[]'::json) AS recent_enquiries,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT a.id, a.appointment_code, a.scheduled_date::text, a.time_slot, a.status,
                    p.title AS property_title, u.full_name AS buyer_name
             FROM appointments a
             JOIN properties p ON p.id = a.property_id
             JOIN users u ON u.id = a.user_id
             WHERE a.vendor_id = $1 AND a.status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED')
               AND a.scheduled_date >= CURRENT_DATE
             ORDER BY a.scheduled_date ASC, a.time_slot ASC
             LIMIT 5
           ) t
         ), '[]'::json) AS upcoming_appointments,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT b.id, b.booking_code, b.booking_amount, b.status, b.payment_status, b.created_at,
                    p.title AS property_title, u.full_name AS buyer_name
             FROM bookings b
             JOIN properties p ON p.id = b.property_id
             JOIN users u ON u.id = b.user_id
             WHERE b.vendor_id = $1
             ORDER BY b.created_at DESC
             LIMIT 5
           ) t
         ), '[]'::json) AS recent_bookings`,
      [vendorId]
    ),
  ]);

  const kpis = kpiRes.rows[0] || {
    total_properties: "0",
    active_listings: "0",
    total_enquiries: "0",
    upcoming_visits: "0",
    active_bookings: "0",
  };
  const lists = listsRes.rows[0];

  return {
    userSummary: {
      fullName,
      vendorCompanyName,
    },
    kpis: {
      totalProperties: Number(kpis.total_properties),
      activeListings: Number(kpis.active_listings),
      totalEnquiries: Number(kpis.total_enquiries),
      upcomingSiteVisits: Number(kpis.upcoming_visits),
      activeBookings: Number(kpis.active_bookings),
    },
    statusOverview: lists?.status_overview || [],
    propertyPerformance: lists?.property_performance || [],
    recentEnquiries: lists?.recent_enquiries || [],
    upcomingAppointments: lists?.upcoming_appointments || [],
    recentBookings: lists?.recent_bookings || [],
  };
}

export interface UserDashboardData {
  userSummary: {
    fullName: string;
  };
  kpis: {
    wishlistCount: number;
    activeEnquiries: number;
    upcomingAppointments: number;
    activeBookings: number;
  };
  recommendedProperties: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    listing_purpose: string;
    city: string;
    locality: string;
    total_area: number;
    area_unit: string;
    bedrooms: number | null;
    total_price: number;
    status: string;
    is_featured: boolean;
    vendor_company: string;
    primary_image: string | null;
    in_wishlist: boolean;
  }[];
  recentlyViewedProperties: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    city: string;
    locality: string;
    total_area: number;
    area_unit: string;
    bedrooms: number | null;
    total_price: number;
    status: string;
    viewed_at: string;
    primary_image: string | null;
  }[];
  featuredProperties: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    city: string;
    locality: string;
    total_area: number;
    area_unit: string;
    bedrooms: number | null;
    total_price: number;
    status: string;
    vendor_company: string;
    primary_image: string | null;
  }[];
  upcomingSiteVisits: {
    id: string;
    appointment_code: string;
    scheduled_date: string;
    time_slot: string;
    status: string;
    property_id: string;
    property_title: string;
    city: string;
    locality: string;
    vendor_company: string;
  }[];
  recentActivity: {
    id: string;
    title: string;
    message: string;
    type: string;
    is_read: boolean;
    created_at: string;
  }[];
}

export async function getUserDashboardData(
  userId: string,
  fullName: string
): Promise<UserDashboardData> {
  const [kpiRes, listsRes] = await Promise.all([
    query<{
      wishlist_count: string;
      active_enquiries: string;
      upcoming_appointments: string;
      active_bookings: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::text FROM wishlists w
          JOIN properties p ON p.id = w.property_id
          WHERE w.user_id = $1 AND p.deleted_at IS NULL) AS wishlist_count,
         (SELECT COUNT(*)::text FROM enquiries
          WHERE user_id = $1 AND status IN ('OPEN', 'RESPONDED')) AS active_enquiries,
         (SELECT COUNT(*)::text FROM appointments
          WHERE user_id = $1 AND status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED')
            AND scheduled_date >= CURRENT_DATE) AS upcoming_appointments,
         (SELECT COUNT(*)::text FROM bookings
          WHERE user_id = $1 AND status NOT IN ('CANCELLED', 'COMPLETED')) AS active_bookings`,
      [userId]
    ),
    query<{
      recommended_properties: UserDashboardData["recommendedProperties"];
      recently_viewed_properties: UserDashboardData["recentlyViewedProperties"];
      featured_properties: UserDashboardData["featuredProperties"];
      upcoming_site_visits: UserDashboardData["upcomingSiteVisits"];
      recent_activity: UserDashboardData["recentActivity"];
    }>(
      `SELECT
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT p.id, p.property_code, p.title, p.category, p.listing_purpose, p.city, p.locality,
                    p.total_area, p.area_unit, p.bedrooms, p.total_price, p.status, p.is_featured,
                    vp.company_name AS vendor_company,
                    pm_img.primary_image,
                    EXISTS(SELECT 1 FROM wishlists w WHERE w.property_id = p.id AND w.user_id = $1) AS in_wishlist
             FROM properties p
             JOIN users u ON u.id = p.vendor_id
             JOIN vendor_profiles vp ON vp.user_id = u.id
             LEFT JOIN LATERAL (
               SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END AS primary_image
               FROM property_media pm WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
               ORDER BY pm.is_primary DESC, pm.display_order ASC LIMIT 1
             ) pm_img ON TRUE
             WHERE p.deleted_at IS NULL AND p.status = 'PUBLISHED' AND vp.approval_status = 'APPROVED' AND u.is_active = TRUE
             ORDER BY p.is_featured DESC, p.created_at DESC
             LIMIT 4
           ) t
         ), '[]'::json) AS recommended_properties,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT DISTINCT ON (p.id)
                    p.id, p.property_code, p.title, p.category, p.city, p.locality,
                    p.total_area, p.area_unit, p.bedrooms, p.total_price, p.status,
                    pv.viewed_at,
                    pm_img.primary_image
             FROM property_views pv
             JOIN properties p ON p.id = pv.property_id
             JOIN users u ON u.id = p.vendor_id
             JOIN vendor_profiles vp ON vp.user_id = u.id
             LEFT JOIN LATERAL (
               SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END AS primary_image
               FROM property_media pm WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
               ORDER BY pm.is_primary DESC, pm.display_order ASC LIMIT 1
             ) pm_img ON TRUE
             WHERE pv.user_id = $1 AND p.deleted_at IS NULL AND p.status IN ('PUBLISHED', 'RESERVED')
               AND vp.approval_status = 'APPROVED' AND u.is_active = TRUE
             ORDER BY p.id, pv.viewed_at DESC
             LIMIT 4
           ) t
         ), '[]'::json) AS recently_viewed_properties,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT p.id, p.property_code, p.title, p.category, p.city, p.locality,
                    p.total_area, p.area_unit, p.bedrooms, p.total_price, p.status,
                    vp.company_name AS vendor_company,
                    pm_img.primary_image
             FROM properties p
             JOIN users u ON u.id = p.vendor_id
             JOIN vendor_profiles vp ON vp.user_id = u.id
             LEFT JOIN LATERAL (
               SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END AS primary_image
               FROM property_media pm WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
               ORDER BY pm.is_primary DESC, pm.display_order ASC LIMIT 1
             ) pm_img ON TRUE
             WHERE p.deleted_at IS NULL AND p.status = 'PUBLISHED' AND p.is_featured = TRUE
               AND vp.approval_status = 'APPROVED' AND u.is_active = TRUE
             ORDER BY p.published_at DESC NULLS LAST
             LIMIT 4
           ) t
         ), '[]'::json) AS featured_properties,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT a.id, a.appointment_code, a.scheduled_date::text, a.time_slot, a.status,
                    p.id AS property_id, p.title AS property_title, p.city, p.locality,
                    vp.company_name AS vendor_company
             FROM appointments a
             JOIN properties p ON p.id = a.property_id
             JOIN vendor_profiles vp ON vp.user_id = a.vendor_id
             WHERE a.user_id = $1 AND a.status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED')
               AND a.scheduled_date >= CURRENT_DATE
             ORDER BY a.scheduled_date ASC, a.time_slot ASC
             LIMIT 5
           ) t
         ), '[]'::json) AS upcoming_site_visits,
         COALESCE((
           SELECT json_agg(row_to_json(t)) FROM (
             SELECT id, title, message, type, is_read, created_at
             FROM notifications
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 8
           ) t
         ), '[]'::json) AS recent_activity`,
      [userId]
    ),
  ]);

  const kpis = kpiRes.rows[0] || {
    wishlist_count: "0",
    active_enquiries: "0",
    upcoming_appointments: "0",
    active_bookings: "0",
  };
  const lists = listsRes.rows[0];

  return {
    userSummary: { fullName },
    kpis: {
      wishlistCount: Number(kpis.wishlist_count),
      activeEnquiries: Number(kpis.active_enquiries),
      upcomingAppointments: Number(kpis.upcoming_appointments),
      activeBookings: Number(kpis.active_bookings),
    },
    recommendedProperties: lists?.recommended_properties || [],
    recentlyViewedProperties: lists?.recently_viewed_properties || [],
    featuredProperties: lists?.featured_properties || [],
    upcomingSiteVisits: lists?.upcoming_site_visits || [],
    recentActivity: lists?.recent_activity || [],
  };
}

export interface AdminAnalyticsData {
  summary: {
    totalUsers: number;
    approvedVendors: number;
    totalProperties: number;
    activeListings: number;
    pendingApprovals: number;
    totalEnquiries: number;
    totalAppointments: number;
    totalBookings: number;
  };
  categoryDistribution: { category: string; count: number }[];
  locationDistribution: { city: string; count: number }[];
  monthlyTrends: {
    month: string;
    users: number;
    vendors: number;
    properties: number;
    appointments: number;
    bookings: number;
  }[];
}

export async function getAdminAnalyticsData(): Promise<AdminAnalyticsData> {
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
  return {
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
  };
}

export interface VendorAnalyticsData {
  totals: { totalViews: number; totalEnquiries: number; totalWishlists: number };
  propertyWise: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    status: string;
    views_count: number;
    enquiries_count: number;
    wishlists_count: number;
    appointments_count: number;
    bookings_count: number;
  }[];
  monthlyPerformance: { month: string; enquiries: number; appointments: number; bookings: number }[];
}

export async function getVendorAnalyticsData(vendorId: string): Promise<VendorAnalyticsData> {
  const [totalsRes, propertyWiseRes, monthlyRes] = await Promise.all([
    query<{ total_views: string; total_enquiries: string; total_wishlists: string }>(
      `SELECT
         COALESCE((SELECT SUM(views_count) FROM properties WHERE vendor_id = $1 AND deleted_at IS NULL), 0)::text AS total_views,
         (SELECT COUNT(*)::text FROM enquiries WHERE vendor_id = $1) AS total_enquiries,
         (SELECT COUNT(*)::text FROM wishlists w JOIN properties p ON p.id = w.property_id WHERE p.vendor_id = $1) AS total_wishlists`,
      [vendorId]
    ),
    query<VendorAnalyticsData["propertyWise"][number]>(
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
  return {
    totals: {
      totalViews: Number(totals.total_views),
      totalEnquiries: Number(totals.total_enquiries),
      totalWishlists: Number(totals.total_wishlists),
    },
    propertyWise: propertyWiseRes.rows,
    monthlyPerformance: monthlyRes.rows.map((r) => ({
      month: r.month,
      enquiries: Number(r.enquiries),
      appointments: Number(r.appointments),
      bookings: Number(r.bookings),
    })),
  };
}

export interface AdminSettingsData {
  settings: {
    platform_profile?: {
      platformName: string;
      supportEmail: string;
      supportPhone: string;
      city: string;
      country: string;
      reraAuthority: string;
    };
    security_config?: {
      requireMfaForAdmins: boolean;
      requireVendorApproval: boolean;
      requirePropertyApproval: boolean;
      sessionTimeoutMinutes: number;
      maxLoginAttempts: number;
    };
    notification_preferences?: {
      notifyAdminsOnVendorSignup: boolean;
      notifyAdminsOnPropertySubmit: boolean;
      notifyUsersOnPropertyStatusChange: boolean;
      sendEmailDigests: boolean;
    };
  };
  roles: { role: string; description: string; permissions: string[] }[];
}

export async function getAdminSettingsData(): Promise<AdminSettingsData> {
  const [settingsRes, rolesRes] = await Promise.all([
    query<{ key: string; value: unknown }>(`SELECT key, value FROM platform_settings ORDER BY key ASC`),
    query<{ role: string; description: string; permissions: string[] }>(
      `SELECT r.name AS role, r.description,
              ARRAY_AGG(p.code ORDER BY p.code) AS permissions
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p ON p.id = rp.permission_id
       GROUP BY r.id, r.name, r.description
       ORDER BY r.id ASC`
    ),
  ]);

  const settingsMap: AdminSettingsData["settings"] = {};
  for (const row of settingsRes.rows) {
    (settingsMap as Record<string, unknown>)[row.key] = row.value;
  }

  return {
    settings: settingsMap,
    roles: rolesRes.rows,
  };
}

export async function getInitialExploreProperties(
  userId: string,
  filters: { q?: string; category?: string; featured?: boolean } = {}
): Promise<{
  properties: {
    id: string;
    property_code: string;
    title: string;
    category: string;
    listing_purpose: string;
    property_type: string;
    city: string;
    locality: string;
    state: string;
    total_area: number;
    area_unit: string;
    plot_dimensions: string | null;
    bedrooms: number | null;
    bathrooms: number | null;
    total_price: number;
    price_per_sqft: number | null;
    status: string;
    is_featured: boolean;
    vendor_company: string;
    vendor_verified: boolean;
    property_verified: boolean;
    primary_image: string | null;
    in_wishlist: boolean;
  }[];
  pagination: { page: number; totalPages: number; total: number };
}> {
  const limit = 12;
  const conditions: string[] = [
    "p.deleted_at IS NULL",
    "p.status IN ('PUBLISHED', 'RESERVED')",
    "vp.approval_status = 'APPROVED'",
    "u.is_active = TRUE",
  ];
  const params: unknown[] = [];

  if (filters.q?.trim()) {
    params.push(`%${filters.q.trim()}%`);
    conditions.push(
      `(p.title ILIKE $${params.length} OR p.locality ILIKE $${params.length} OR p.city ILIKE $${params.length} OR p.state ILIKE $${params.length} OR p.property_type ILIKE $${params.length} OR p.property_code ILIKE $${params.length})`
    );
  }
  if (filters.category && filters.category !== "All") {
    params.push(filters.category);
    conditions.push(`p.category = $${params.length}`);
  }
  if (filters.featured) {
    conditions.push("p.is_featured = TRUE");
  }

  const listParams = [...params, limit, 0, userId];
  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;
  const userIdx = params.length + 3;

  const listRes = await query<Record<string, unknown> & { __total_count: number }>(
    `SELECT
       p.id, p.property_code, p.title, p.category, p.listing_purpose, p.property_type,
       p.city, p.locality, p.state, p.total_area, p.area_unit, p.plot_dimensions,
       p.bedrooms, p.bathrooms, p.total_price, p.price_per_sqft, p.status, p.is_featured,
       vp.company_name AS vendor_company,
       (vp.approval_status = 'APPROVED') AS vendor_verified,
       (p.approved_at IS NOT NULL) AS property_verified,
       pm_img.primary_image,
       EXISTS(SELECT 1 FROM wishlists w WHERE w.property_id = p.id AND w.user_id = $${userIdx}) AS in_wishlist,
       COUNT(*) OVER()::int AS __total_count
     FROM properties p
     JOIN users u ON u.id = p.vendor_id
     JOIN vendor_profiles vp ON vp.user_id = u.id
     LEFT JOIN LATERAL (
       SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END AS primary_image
       FROM property_media pm
       WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
       ORDER BY pm.is_primary DESC, pm.display_order ASC
       LIMIT 1
     ) pm_img ON TRUE
     WHERE ${conditions.join(" AND ")}
     ORDER BY p.is_featured DESC, p.published_at DESC NULLS LAST, p.created_at DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    listParams
  );

  const total = Number(listRes.rows[0]?.__total_count || 0);
  const properties = listRes.rows.map(({ __total_count: _ignored, ...rest }) => rest) as Awaited<
    ReturnType<typeof getInitialExploreProperties>
  >["properties"];

  return {
    properties,
    pagination: {
      page: 1,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export interface WishlistItem {
  wishlist_id: string;
  id: string;
  property_code: string;
  title: string;
  category: string;
  city: string;
  locality: string;
  total_area: number;
  area_unit: string;
  total_price: number;
  current_status: string;
  status_changed: boolean;
  vendor_company: string;
  primary_image: string | null;
}

export async function getUserWishlistData(userId: string): Promise<WishlistItem[]> {
  const res = await query<WishlistItem>(
    `SELECT w.id AS wishlist_id,
            p.id, p.property_code, p.title, p.category, p.city, p.locality,
            p.total_area, p.area_unit, p.total_price, p.status AS current_status,
            (w.last_known_status IS DISTINCT FROM p.status) AS status_changed,
            vp.company_name AS vendor_company,
            (SELECT CASE WHEN pm.document_id IS NOT NULL THEN '/api/property-media/' || pm.id::text ELSE pm.url END
             FROM property_media pm WHERE pm.property_id = p.id AND pm.media_type = 'IMAGE'
             ORDER BY pm.is_primary DESC, pm.display_order ASC LIMIT 1) AS primary_image
     FROM wishlists w
     JOIN properties p ON p.id = w.property_id
     JOIN vendor_profiles vp ON vp.user_id = p.vendor_id
     WHERE w.user_id = $1 AND p.deleted_at IS NULL
     ORDER BY w.created_at DESC`,
    [userId]
  );
  return res.rows;
}

export interface ProfilePageInitialData {
  user: Record<string, unknown>;
  profile: Record<string, unknown> | null;
  documents: {
    id: string;
    original_filename: string;
    mime_type: string;
    size_bytes: number;
    category: string;
    status: string;
    created_at: string;
  }[];
  queries: {
    id: string;
    query_code: string;
    category: string;
    subject: string;
    status: string;
    resolution_details?: string | null;
    created_at: string;
  }[];
}

export async function getProfilePageData(authUser: {
  id: string;
  email: string;
  accountType: string;
  role: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  emailVerified: boolean;
  isActive: boolean;
  mfaEnabled: boolean;
}): Promise<ProfilePageInitialData> {
  const profilePromise =
    authUser.accountType === "customer"
      ? query<Record<string, unknown>>(
          `SELECT govt_id_masked, residence_type, property_interest, kyc_status, consent_rera_terms
           FROM customer_profiles WHERE user_id = $1`,
          [authUser.id]
        )
      : authUser.accountType === "vendor"
      ? query<Record<string, unknown>>(
          `SELECT company_name, authorized_signatory, gstin, cin_msme, rera_registration, vendor_type,
                  business_address, logo_url, identity_verified, vendor_category, annual_turnover,
                  compliance_status, approval_status, rejection_reason, requested_documents,
                  approved_at::text AS approved_at, consent_safety_code
           FROM vendor_profiles WHERE user_id = $1`,
          [authUser.id]
        )
      : Promise.resolve({ rows: [] as Record<string, unknown>[] });

  const [profileRes, docsRes, queriesRes] = await Promise.all([
    profilePromise,
    query<ProfilePageInitialData["documents"][number]>(
      `SELECT id, original_filename, mime_type, size_bytes, category, status, created_at::text AS created_at
       FROM documents WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [authUser.id]
    ),
    query<ProfilePageInitialData["queries"][number]>(
      `SELECT id, query_code, category, subject, status, resolution_details, created_at::text AS created_at
       FROM support_queries WHERE created_by = $1 ORDER BY created_at DESC LIMIT 100`,
      [authUser.id]
    ),
  ]);

  return {
    user: { ...authUser },
    profile: profileRes.rows[0] || null,
    documents: docsRes.rows,
    queries: queriesRes.rows,
  };
}
