# 02 — PERFORMANCE AND LATENCY REPORT
**Project:** Anuradha Construction (`anuradha-construction` v1.0.0)  
**Environment:** Local Windows + PostgreSQL (`anuradha_construction`) + `next start` (`NEXT_DIST_DIR=.next-verify`)  
**Date:** 2026-12-01  

## 1. Actual Measured PostgreSQL & HTTP Latencies

### Database Query Timings (Live PostgreSQL)
| Query | Measured Time | Notes |
|---|---:|---|
| DB Ping (cold pool connect) | **152.54 ms** | Initial TCP + auth handshake |
| DB Ping (warm pool) | **4.90 ms** | Pooled connection reuse |
| `GET /api/properties` SQL (12 rows + lateral image + `COUNT(*) OVER()`) | **28.25 ms** | Uses `idx_property_media_image_lookup` |
| Admin Dashboard KPIs SQL (8 parallel subqueries) | **12.03 ms** | Single round-trip |

### Live HTTP Endpoint Timings (`next start` on `127.0.0.1:3211`)
| Endpoint | Status | Measured Time | Target (TTFB) | Status |
|---|---|---:|---:|---|
| `GET /` (SSR) | `200` | **160.45 ms** | ≤ 800 ms | **PASS** |
| `GET /api/health` | `200` | **32.85 ms** | ≤ 800 ms | **PASS** |
| `GET /api/projects` | `200` | **43.29 ms** | ≤ 800 ms | **PASS** |
| `GET /api/properties` (cold) | `200` | **53.51 ms** | ≤ 800 ms | **PASS** |
| `GET /api/properties` (warm cache) | `200` | **21.34 ms** | ≤ 800 ms | **PASS** |

## 2. Core Web Vitals & Browser Metrics
| Metric | Target | Status | Notes |
|---|---|---|---|
| TTFB | ≤ 800 ms | **PASS** | Measured 21.34 ms – 160.45 ms on local `next start` |
| LCP | ≤ 2.5 s | **NOT VERIFIED** | `/hero-frames/frame-001.webp` preloaded with `fetchPriority="high"`; live browser Lighthouse/RUM not executed |
| CLS | ≤ 0.1 | **NOT VERIFIED** | Explicit `width`/`height` on explore cards; live browser measurement not executed |
| INP | ≤ 200 ms | **NOT VERIFIED** | Live browser interaction trace not executed |
| FCP | ≤ 1.8 s | **NOT VERIFIED** | Live browser measurement not executed |

## 3. Optimizations Implemented
1. **Streaming Video Delivery (`GET /api/property-media/[id]`):** Replaced `fs.readFile` full-buffer RAM loading with `fs.createReadStream` + HTTP `206` Range requests and `preload="metadata"` on `<video>`, eliminating full-video downloads before user playback.
2. **Below-the-Fold Image Lazy Loading (`UserExploreClient.tsx`):** Added `loading={idx < 3 ? "eager" : "lazy"}` so offscreen cards do not contend with LCP.
3. **Shared Public Cache & Customer-Only Wishlist Check (`GET /api/properties`):** Skipped `wishlists` `EXISTS` subquery for non-customer roles and shared `"public:"` cache key across anonymous/vendor/admin callers (60.1% faster warm cache: 53.51 ms → 21.34 ms).
4. **Existing Verified Optimizations:** `Home` uses `next/dynamic` for below-the-fold sections, `ChatBotLoader` defers chatbot until `requestIdleCallback`/interaction, `getServerAuthContext` uses React `cache()`, and `dashboard-data.ts` uses `Promise.all` + `json_agg`.
