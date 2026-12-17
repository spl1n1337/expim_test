import type { Metadata } from 'next'
import { IBM_Plex_Mono, Manrope } from 'next/font/google'
import { AuthProvider } from '@/components/auth-provider'
import './globals.css'

const manrope = Manrope({
  variable: '--font-geist-sans',
  subsets: ['latin', 'cyrillic'],
})

const plexMono = IBM_Plex_Mono({
  variable: '--font-geist-mono',
  weight: ['400', '500'],
  subsets: ['latin', 'cyrillic'],
})

export const metadata: Metadata = {
  title: 'EXPIM — Управленческая аналитика',
  description: 'Прототип товарного учёта и FIFO-аналитики для Ozon / Wildberries',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ru" className="dark">
      <body className={`${manrope.variable} ${plexMono.variable} font-sans antialiased`}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  )
}
