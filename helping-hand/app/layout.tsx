import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { Auth0Provider } from '@auth0/nextjs-auth0/client';
import { RealtimeProvider } from '@/components/RealtimeProvider';
import { FeedbackProvider } from '@/components/Feedback';
import Navbar from '@/components/Navbar';
import BottomNav from '@/components/BottomNav';
import './globals.css';

export const metadata: Metadata = {
  title: 'Helping Hand – Your Personal Growth & Milestone Journey',
  description: 'Track your goals, build habits, collaborate with friends, and unlock rewards on your interactive journey.',
  keywords: ['goal tracker', 'habit tracker', 'personal growth', 'productivity', 'milestones', 'rewards'],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#041016' },
    { media: '(prefers-color-scheme: light)', color: '#f3f9fb' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('hh-theme') || 'dark';
                  document.documentElement.setAttribute('data-theme', theme);
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body style={{ minHeight: '100vh', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}>
        <Auth0Provider>
          <FeedbackProvider>
            <RealtimeProvider>
              <Suspense fallback={<div className="hh-navbar-spacer" aria-hidden="true" />}>
                <Navbar />
              </Suspense>
              {children}
              <Suspense fallback={null}>
                <BottomNav />
              </Suspense>
            </RealtimeProvider>
          </FeedbackProvider>
        </Auth0Provider>
      </body>
    </html>
  );
}
