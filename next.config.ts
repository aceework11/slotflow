import type { NextConfig } from "next";

/**
 * Security headers live here rather than only in vercel.json, so they apply
 * to `next start` and any self-hosted deployment too. vercel.json alone
 * means a self-hosted copy ships with none of them.
 */
const isDev = process.env.NODE_ENV === "development";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  {
    // No third-party scripts, styles, or frames are used anywhere in this
    // app, so the policy can be strict. 'unsafe-inline' on style-src is
    // required by Next's injected critical CSS; script-src needs it for the
    // theme bootstrap that has to run before first paint.
    //
    // 'unsafe-eval' is added in development only: React's dev build uses
    // eval() for the error overlay and fast refresh. Production never needs
    // it, and shipping it there would weaken the policy for no benefit.
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self' data:",
      isDev ? "connect-src 'self' ws: wss:" : "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
