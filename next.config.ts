import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Serve images as they are, straight from the CDN. Vercel's image optimizer has a monthly
    // quota; once the Hobby quota ran out every new variant came back 402 and thumbnails broke.
    // The uploads are already web-sized JPEGs, so the optimizer buys little here.
    unoptimized: true,
  },
  // Match the old WordPress URLs, which all ended in a slash.
  // (The first entry in redirects() adds the slash, and exempts API routes such as Better Auth.)
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  experimental: {
    // Media uploads are sent in 2.5 MB chunks; imports can be up to 3.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  async redirects() {
    return [
      // Add the trailing slash to page URLs requested without one. This is a config redirect
      // rather than a middleware because a middleware runs a function on every request, including pages
      // served from the CDN. Skips files (a dot in the last segment), the Better Auth API
      // (its client calls paths without a slash) and static assets.
      {
        source: "/:path((?!api/|_next/|uploads/)(?:[^/]+/)*[^/.]+(?!/))",
        destination: "/:path/",
        permanent: true,
      },
      // Old dated permalinks such as /2022/04/16/indoor-plant-fertilizer/
      {
        source: "/:y(\\d{4})/:m(\\d{2})/:d(\\d{2})/:slug/",
        destination: "/:slug/",
        permanent: true,
      },
      // Old WordPress entry points that should never resolve on the new site.
      { source: "/wp-admin/:path*", destination: "/admin/", permanent: false },
      { source: "/wp-login.php", destination: "/sign-in/", permanent: false },
      { source: "/feed/", destination: "/sitemap.xml", permanent: true },
      // Old sized WordPress image URLs fall back to the original upload.
      {
        source: "/wp-content/uploads/:y/:m/:file",
        destination: "/uploads/:y/:m/:file",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
