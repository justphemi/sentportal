import type { NextConfig } from "next";

// the screens are built as plain static files and shipped inside the app,
// so they work with no internet and no server
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ["@sentportal/shared"],
  // the app is only ever opened by electron, never by a browser on the web
  poweredByHeader: false,
  devIndicators: false,
  // don't write agent instruction files into the project on every dev start
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
