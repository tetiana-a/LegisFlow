import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LegisFlow — AI Legal Compliance Agent',
  description: 'Upload contracts, detect legal risks, and generate structured compliance recommendations with AI.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
