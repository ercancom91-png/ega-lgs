import type { Metadata } from "next";
import "./globals.css";
import Kabuk from "@/components/Kabuk";

export const metadata: Metadata = {
  title: "EGA · LGS Hazırlık Platformu",
  description:
    "MEB çıkmış LGS denemeleri (2018–2025), çalışma kitapları, 7.000+ soruluk gerçek soru bankası ve resmî sürelerle sınav simülasyonu. Liseye hazırlanan öğrenciler için.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div className="bg-fx" aria-hidden>
          <div className="grid-lines" />
        </div>
        <Kabuk>{children}</Kabuk>
      </body>
    </html>
  );
}
