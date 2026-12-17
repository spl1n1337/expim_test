import type { NextConfig } from 'next'

const apiOrigin = process.env.API_ORIGIN || 'http://127.0.0.1:3000'

const nextConfig: NextConfig = {
  async rewrites() {
    // In production Nginx usually proxies /api → Nest directly.
    // Rewrite remains for local `next start` / `next dev` without Nginx.
    return [
      {
        source: '/api/:path*',
        destination: `${apiOrigin}/api/:path*`,
      },
    ]
  },
}

export default nextConfig
