import type { NextConfig } from 'next';

/**
 * The browser talks to the API through this app's own origin (/api/*), so the
 * API's httpOnly auth cookies are first-party: no third-party cookie issues,
 * no CORS preflights, and tokens never reach JavaScript.
 */
const API_URL = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Don't write AGENTS.md / CLAUDE.md into the repo on dev start.
  agentRules: false,
  output: 'standalone',
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
