/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['127.0.2.2'],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/PackTHCLogo-WHITE.png',
        destination: '/PackTHC%20Logo%20-%20WHITE.png',
      },
    ]
  },
}

export default nextConfig
