const sdkDevelopmentDirectories = new Map([
  ["production", ".next-online-center"],
  ["actual", ".next-actual-development"],
]);

/** @type {import('next').NextConfig} */
const nextConfig = {
  cleanDistDir: true,
  distDir:
    process.env.NODE_ENV === "development"
      ? (sdkDevelopmentDirectories.get(process.env.FELINE_SDK_DEV_TARGET ?? "") ?? ".next")
      : ".next",
  allowedDevOrigins: ["blog.user-center.test"],
  async redirects() {
    return [
      { source: "/blog/new", destination: "/saas/blog/new", permanent: true },
      { source: "/blog/drafts", destination: "/saas/blog/drafts", permanent: true },
      { source: "/blog/edit/:id", destination: "/saas/blog/edit/:id", permanent: true },
    ];
  },
  outputFileTracingIncludes: {
    "/*": ["./config/user-center.production.profiles.json"],
  },
  logging: { incomingRequests: false, browserToTerminal: false, serverFunctions: false },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "prod-files-secure.s3.us-west-2.amazonaws.com",
      },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.svg": {
        loaders: ["@svgr/webpack"],
        as: "*.js",
      },
    },
  },
};

export default nextConfig;
