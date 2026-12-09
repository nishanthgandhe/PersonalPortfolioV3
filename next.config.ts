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
    ],
  },
  outputFileTracingExcludes: {
    "/api/**": [
      "./node_modules/onnxruntime-node/bin/napi-v*/darwin/**",
      "./node_modules/onnxruntime-node/bin/napi-v*/win32/**",
      "./node_modules/onnxruntime-node/bin/napi-v*/linux/arm64/**",
      "./node_modules/onnxruntime-web/**",
      "./node_modules/sharp/**",
      "./node_modules/@img/**",
    ],
  },
};

export default nextConfig;
