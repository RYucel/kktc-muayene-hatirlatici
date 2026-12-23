import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Muayene Hatırlatıcı · KKTC özel araç muayene takvimi",
    template: "%s · Muayene Hatırlatıcı",
  },
  description:
    "KKTC'deki özel araçlar için resmî muayene duyurularına göre ücretsiz e-posta ve Telegram hatırlatmaları. Plakanızın yalnızca harf öneki kullanılır.",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#f4eee3",
  width: "device-width",
  initialScale: 1,
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
