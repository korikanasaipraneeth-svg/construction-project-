import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getInitialExploreProperties } from "@/lib/dashboard-data";
import UserExploreClient from "@/components/dashboard/UserExploreClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function ExplorePropertiesContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [auth, sp] = await Promise.all([getServerAuthContext(), searchParams]);
  if (!auth) redirect("/login");
  if (auth.user.role !== "customer") redirect(getDashboardPathForUser(auth.user));

  const q = typeof sp.q === "string" ? sp.q : "";
  const category = typeof sp.category === "string" ? sp.category : "All";
  const featured = sp.featured === "true";

  const initial = await getInitialExploreProperties(auth.user.id, {
    q,
    category,
    featured,
  });

  return (
    <UserExploreClient
      initialProperties={initial.properties}
      initialPagination={initial.pagination}
      initialQuery={q}
      initialCategory={category}
      initialFeatured={featured}
    />
  );
}

export default function ExplorePropertiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          title="Explore Verified Properties"
          subtitle="Browse Admin-approved lands, open plots, apartments, villas, ventures, and commercial properties."
          cards={6}
        />
      }
    >
      <ExplorePropertiesContent searchParams={searchParams} />
    </Suspense>
  );
}
