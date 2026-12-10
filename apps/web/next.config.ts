import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Inter para los PDF se lee del disco en runtime: hay que empaquetarla con la ruta.
  outputFileTracingIncludes: { "/api/pdf": ["./lib/fonts/**"] },
};

export default nextConfig;
