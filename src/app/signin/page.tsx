"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ConsultationLoginModal, { ModalMode } from "@/components/ConsultationLoginModal";

const VALID_MODES = new Set<ModalMode>([
  "login",
  "select-type",
  "register-customer",
  "register-vendor",
  "forgot",
]);

function SignInModalWithParams() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawMode = searchParams.get("mode") as ModalMode | null;
  const defaultMode: ModalMode = rawMode && VALID_MODES.has(rawMode) ? rawMode : "login";

  return (
    <ConsultationLoginModal
      isOpen={true}
      defaultMode={defaultMode}
      onClose={() => router.push("/")}
    />
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#06101E]" />}>
      <SignInModalWithParams />
    </Suspense>
  );
}
