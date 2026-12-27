import type { Metadata, Viewport } from 'next';
import { I18nProvider } from '../i18n';
import './globals.css';

export const metadata: Metadata = {
  title: 'Griot — uma conversa inteligente',
  description: 'Converse com uma IA com tecnologia GitHub Copilot.',
  manifest: '/manifest.webmanifest',
  icons: {
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Griot',
  },
};

export const viewport: Viewport = {
  themeColor: '#7165e8',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
