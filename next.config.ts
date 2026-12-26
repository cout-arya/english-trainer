import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The quests moved to the Today page. Old links and bookmarks still work.
  redirects: () => [{ source: "/quests", destination: "/today", permanent: false }],
  // Forms carry resumes and other private text, which must not be printed.
  logging: { serverFunctions: false },
  // Loaded by Node as it is, because it opens its own network sockets.
  serverExternalPackages: ["microsoft-cognitiveservices-speech-sdk"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
