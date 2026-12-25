import type { Metadata } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import './globals.css';

const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-sans',
  display: 'swap',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TensorBench — Live Bittensor dTAO Forensics & Subnet Fork Workbench',
  description:
    'Fork any live Bittensor Finney Mainnet or Testnet subnet to stress-test dTAO AMM liquidity, simulate Yuma3 Liquid Alpha defenses, audit hyperparameters, and generate verified btcli & SDK configs.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="min-h-screen bg-[#F4F6F9] text-[#0D1B2A] antialiased selection:bg-[#0052FF]/15 selection:text-[#0D1B2A]">
        {children}
      </body>
    </html>
  );
}
