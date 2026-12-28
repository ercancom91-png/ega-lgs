import type { Metadata } from "next";
import "./globals.css";
import Kabuk from "@/components/Kabuk";

export const metadata: Metadata = {
  title: "EGA · LGS Hazırlık Platformu",
  description:
    "MEB çıkmış LGS denemeleri (2018–2025), çalışma kitapları, gerçek soru bankası ve resmî sürelerle sınav simülasyonu. Liseye hazırlanan öğrenciler için.",
  openGraph: {
    title: "EGA · LGS Hazırlık Platformu",
    description: "Çıkmış sorular, konu testleri, deneme simülasyonu ve akıllı takip tek platformda.",
    type: "website",
    locale: "tr_TR",
  },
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
          <svg className="bg-cizimler" viewBox="0 0 1400 900" preserveAspectRatio="xMidYMid slice">
            <g fill="none" stroke="rgba(255,212,0,0.16)" strokeWidth="2.2">
              <circle cx="180" cy="160" r="90" />
              <circle cx="180" cy="160" r="55" stroke="rgba(255,212,0,0.10)" />
              <path d="M1080 120l90 160h-180z" />
              <path d="M1180 620h180v140h-180z" />
              <path d="M80 700c80-120 180-120 260 0s180 120 260 0" />
              <path d="M980 760l120-120 120 120-120 120z" stroke="rgba(255,212,0,0.10)" />
            </g>
            <g fill="none" stroke="rgba(255,212,0,0.22)" strokeWidth="3" strokeLinecap="square">
              <path d="M560 120h120M620 60v120" />
              <path d="M300 520l70 70-70 70-70-70z" />
              <path d="M760 260c0-44 36-80 80-80s80 36 80 80-36 80-80 80" />
              <path d="M860 300l30 60" />
            </g>
            <g fill="rgba(255,212,0,0.05)" stroke="rgba(255,212,0,0.12)" strokeWidth="1.5">
              <rect x="1040" y="360" width="120" height="80" />
              <path d="M1120 360l40-24v80l-40 24z" />
            </g>
          </svg>
        </div>
        <Kabuk>{children}</Kabuk>
      </body>
    </html>
  );
}
