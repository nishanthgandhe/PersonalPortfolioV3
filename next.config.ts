import type { NextConfig } from "next";

// transformers.js loads onnxruntime-node through a dynamic require that tracing can't follow,
// so the model and its runtime files are listed explicitly (Linux x64 only, what Vercel runs).
const MODEL_FILES = [
  "./.models/**/*",
  "./node_modules/onnxruntime-node/package.json",
  "./node_modules/onnxruntime-node/dist/**/*",
  "./node_modules/onnxruntime-node/bin/napi-v*/linux/x64/onnxruntime_binding.node",
  "./node_modules/onnxruntime-node/bin/napi-v*/linux/x64/libonnxruntime.so*",
  "./node_modules/onnxruntime-node/node_modules/**/*",
  "./node_modules/onnxruntime-common/**/*",
  // sharp loads its native addon by a computed path; these exist only after a Linux install.
  "./node_modules/@img/sharp-linux-x64/**/*",
  "./node_modules/@img/sharp-libvips-linux-x64/**/*",
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // The Resume and Contact pages were folded into the sidebar; old links keep working.
  async redirects() {
    return [
      { source: "/resume", destination: "/resume.pdf", permanent: true },
      { source: "/contact", destination: "/", permanent: true },
    ];
  },
  partialPrefetching: true,
  outputFileTracingIncludes: {
    "/api/chat": MODEL_FILES,
    // Saving an answer from Discord embeds it, so this route carries the model too.
    "/api/discord": MODEL_FILES,
  },
  outputFileTracingExcludes: {
    "/api/**": [
      "./node_modules/onnxruntime-node/bin/napi-v*/darwin/**",
      "./node_modules/onnxruntime-node/bin/napi-v*/win32/**",
      "./node_modules/onnxruntime-node/bin/napi-v*/linux/arm64/**",
      "./node_modules/onnxruntime-web/**",
      // transformers.js imports sharp at startup (never used for text), so it must ship: Linux x64 only.
      "./node_modules/@img/sharp-darwin*/**",
      "./node_modules/@img/sharp-libvips-darwin*/**",
      "./node_modules/@img/sharp-win32*/**",
      "./node_modules/@img/sharp-wasm32/**",
      "./node_modules/@img/sharp-linuxmusl*/**",
      "./node_modules/@img/sharp-libvips-linuxmusl*/**",
      "./node_modules/@img/sharp-linux-arm*/**",
      "./node_modules/@img/sharp-libvips-linux-arm*/**",
    ],
  },
};

export default nextConfig;
