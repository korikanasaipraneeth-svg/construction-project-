import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext, getDashboardPathForUser } from "@/lib/auth";
import { getUserWishlistData } from "@/lib/dashboard-data";
import UserWishlistClient from "@/components/dashboard/UserWishlistClient";
import { DashboardLoadingSkeleton } from "@/components/dashboard/DashboardLoadingSkeleton";

export const dynamic = "force-dynamic";

async function UserWishlistContent() {
  const auth = await getServerAuthContext();
  if (!auth) redirect("/login");
  if (auth.user.role !== "customer") redirect(getDashboardPathForUser(auth.user));

  const items = await getUserWishlistData(auth.user.id);
  return <UserWishlistClient initialItems={items} />;
}

export default function UserWishlistPage() {
  return (
    <Suspense
      fallback={
        <DashboardLoadingSkeleton
          title="My Wishlist"
          subtitle="Track saved properties and receive automatic alerts if availability status changes."
          cards={3}
        />
      }
    >
      <UserWishlistContent />
    </Suspense>
  );
}
