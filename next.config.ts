import type { NextConfig } from "next";

// Which sites may show the questions in an iframe (the lander). Space separated, such as
// "https://brandbuilt.com https://www.brandbuilt.com". Empty allows any site. Read when the app is built.
const embedParents = process.env.EMBED_PARENT_ORIGINS?.trim() || "*";

const config: NextConfig = {
  outputFileTracingIncludes: { "/**": ["./src/config/*.txt"] },
  async headers() {
    return [
      // No page may be shown inside another site, so nobody can frame the admin page or a lead's guide.
      { source: "/:path((?!embed$).*)", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }, { key: "X-Frame-Options", value: "DENY" }] },
      // Except the questions, which the lander embeds.
      { source: "/embed", headers: [{ key: "Content-Security-Policy", value: `frame-ancestors ${embedParents}` }] },
    ];
  },
};
export default config;
