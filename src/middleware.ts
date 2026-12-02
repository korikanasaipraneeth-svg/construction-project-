import { NextRequest, NextResponse } from "next/server";

const ALLOWED_ORIGINS_SET = new Set(
  (
    process.env.ALLOWED_ORIGINS ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  )
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean)
);

function isOriginAllowed(origin: string | null, host: string | null): boolean {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, "");
  if (ALLOWED_ORIGINS_SET.has(normalized)) return true;
  if (host && (normalized === `http://${host}` || normalized === `https://${host}`)) {
    return true;
  }
  return false;
}

const IS_PROD = process.env.NODE_ENV === "production";
const ENFORCE_HTTPS = IS_PROD && process.env.ENFORCE_HTTPS === "true";

const CSP_HEADER = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${IS_PROD ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://images.unsplash.com https://assets.aceternity.com",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

export function middleware(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const isApi = request.nextUrl.pathname.startsWith("/api/");

  // Enforce HTTPS behind reverse proxies when ENFORCE_HTTPS=true
  if (ENFORCE_HTTPS && request.headers.get("x-forwarded-proto") === "http" && host) {
    const httpsUrl = new URL(request.url);
    httpsUrl.protocol = "https:";
    httpsUrl.host = host;
    return NextResponse.redirect(httpsUrl, 308);
  }

  if (isApi && !isOriginAllowed(origin, host)) {
    return NextResponse.json({ error: "CORS origin not allowed." }, { status: 403 });
  }

  if (isApi && request.method === "OPTIONS") {
    const preflight = new NextResponse(null, { status: 204 });
    if (origin) {
      preflight.headers.set("Access-Control-Allow-Origin", origin);
      preflight.headers.set("Access-Control-Allow-Credentials", "true");
      preflight.headers.set("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
      preflight.headers.set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token");
      preflight.headers.set("Vary", "Origin");
    }
    return preflight;
  }

  const response = NextResponse.next();

  response.headers.set("Content-Security-Policy", CSP_HEADER);
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("X-DNS-Prefetch-Control", "on");

  if (IS_PROD) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
  }

  if (isApi && origin && isOriginAllowed(origin, host)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Vary", "Origin");
  }

  return response;
}

export const config = {
  matcher: [
    "/api/:path*",
    "/((?!api/|_next/static|_next/image|favicon\\.ico|hero-frames/|vision-frames/|.*\\.(?:webp|png|jpg|jpeg|gif|svg|ico|mp4|webm|woff|woff2|ttf|css|js|map)$).*)",
  ],
};
