import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  // Visitors get the seasonal tab icon; Google's crawlers get the default logo.
  async rewrites() {
    const icons = ["favicon.ico", "favicon-48x48.png", "icon-192.png", "apple-touch-icon.png"];
    return {
      beforeFiles: icons.map((name) => ({
        source: `/${name}`,
        has: [{ type: "header" as const, key: "user-agent", value: ".*[Gg]oogle.*" }],
        destination: `/default-icons/${name}`,
      })),
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
