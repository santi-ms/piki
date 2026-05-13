import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      // Accept image URLs served from any Supabase project — covers our
      // current bucket origin plus future regional moves.
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
