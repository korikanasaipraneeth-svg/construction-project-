# Anuradha Construction — Responsive Design System & Implementation Plan (Phases 2–10)

## 1. Visual Identity & Design System (Preserved)
- **Palette:** Navy (`#040B15`, `#06101E`, `#0B1F3A`), Gold (`#F5E3A1`, `#D4A72C`, `#B88E1E`), Slate (`#F8FAFC`–`#0F172A`), Teal (`#0F9D8A`), and Portal Orange (`#EA580C`).
- **Typography:** Lucida Calligraphy / Cormorant Garamond (`font-lucida`), Manrope (`font-heading`), Inter (`font-sans`), Playfair Display (`font-serif`), plus responsive `clamp()` display scales.
- **Breakpoints (Tailwind CSS):**
  - Base (`0px–639px`): Mobile-first single-column / compact 2-up layouts (`320px`, `360px`, `375px`, `390px`, `414px`, `430px`).
  - `sm` (`640px+`): Large phones landscape / small tablets.
  - `md` (`768px+`): Tablets & full desktop `<table>` views (`hidden md:block` vs `md:hidden` mobile cards).
  - `lg` (`1024px+`): Persistent desktop sidebar (`DashboardShell`), 12-col editorial splits, full multi-column forms.
  - `xl` / `2xl` (`1280px+`, `1440px+`, `1920px+`): Large desktop containers (`max-w-7xl` / `max-w-[1440px]`).

## 2. Reusable Responsive Rules
1. **Viewport & Safe Areas:** Use `100svh`/`100dvh` for full-viewport mobile modals/heroes, `env(safe-area-inset-*)` padding for fixed bottom/top overlays, and `overflow-x: clip` where safe (avoiding breaking `position: sticky`!).
2. **Grid & Flex Safety:** Always apply `min-w-0` on flex/grid children containing text, emails, or badges; `flex-wrap` on action toolbars and filter strips.
3. **Touch Accessibility:** Interactive buttons, tabs, and icon controls use at least `min-h-[40px]`–`44px` on mobile without bloating desktop density.
4. **Tables to Mobile Cards:** Preserve every column and action button on `< 768px` via clean stacked mobile cards (`md:hidden`), keeping the exact desktop `<table>` (`hidden md:block`) unchanged.
5. **Protected Backend Guarantee:** Zero changes to `src/app/api/**`, `src/lib/**`, `migrations/**`, auth, Argon2id, RBAC, vendor approval gating, or mediator contact-privacy enforcement.

## 3. Execution Rounds
1. **Phase 2 & 4 (Global CSS, FloatingNavbar, Footer, BabyRobotChatBot, DashboardShell, UI primitives)**
2. **Phase 3 (Landing: HeroSection, AboutSection, VisionSection, ProjectCarousel, ArchitecturalStorytelling, ContactSection, InteractiveMasterplan)**
3. **Phase 5 (Auth & Portal: ConsultationLoginModal, ConsultationPage, PortalPage, VendorPendingPage)**
4. **Phase 6 (User Module: Dashboard, Explore, PropertyDetails, Wishlist, Enquiries, Appointments, Bookings)**
5. **Phase 7 & 9 (Vendor & Mediator: Dashboard, Properties, PropertyWizard, Leads, Appointments, Bookings, Analytics, Mediators, Connections, Collaborations, Profile)**
6. **Phase 8 (Admin Module: Dashboard, Users, Vendors, Properties, Enquiries, Appointments, Bookings, Queries, Analytics, Settings)**
7. **Phases 11–16 (Playwright multi-viewport & workflow verification, accessibility/performance check, desktop regression check, final build/typecheck/tests, final documentation)**
