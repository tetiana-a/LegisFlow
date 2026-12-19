import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

// Thin weights for the light type; cyrillic for the UA and RU interface.
const inter = Inter({ subsets: ['latin', 'latin-ext', 'cyrillic'], weight: ['200', '300', '400', '500'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'LegisFlow — AI Legal Compliance Agent',
  description: 'Upload contracts, detect legal risks, and generate structured compliance recommendations with AI.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
