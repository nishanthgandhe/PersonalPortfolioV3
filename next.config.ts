import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The chat function carries the embedding model, and only the Linux x64 runtime Vercel uses.
  // transformers.js loads onnxruntime-node through a dynamic require that tracing can't follow,
  // so its runtime files are listed here explicitly.
  outputFileTracingIncludes: {
    "/api/chat": [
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
    ],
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
