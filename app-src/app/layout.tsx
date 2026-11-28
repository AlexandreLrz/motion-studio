import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { googleFontsCss } from '@/lib/fonts';
import { Shell } from './shell';
import './globals.css';

const sans = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-ui', display: 'swap' });

export const metadata: Metadata = { title: 'Motion Studio', description: 'Motion design and sound design from a voice recording' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* Video fonts, used by the font picker previews. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={googleFontsCss()} />
      </head>
      <body suppressHydrationWarning>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
