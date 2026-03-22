import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const _geist = Geist({ subsets: ["latin"] });
const _geistMono = Geist_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: 'Mockup Studio - 3D Product Mockup Generator',
  description: 'Create stunning 3D product mockups with ease',
  generator: 'v0.app',
  icons: {
    icon: '/PackTHC%20Logo%20-%20WHITE.png',
    shortcut: '/PackTHC%20Logo%20-%20WHITE.png',
    apple: '/PackTHC%20Logo%20-%20WHITE.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  )
}
