import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ChargeHub',
  description: 'Book EV parking and charging bays across Dhaka.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
