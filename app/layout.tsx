import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './globals.css';

import type { Metadata, Viewport } from 'next';

import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'ChargeHub · EV parking and charging in Dhaka', template: '%s · ChargeHub' },
  description:
    'Find a parking or charging bay near you, book a time slot and pay in a minute. Garage owners list their space and earn.',
};

export const viewport: Viewport = { themeColor: '#1d2b33' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
