"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Nav from "./Nav";
import KilitPerdesi from "./KilitPerdesi";
import GirisKayitModal from "./GirisKayitModal";
import { aktifOturumAl } from "@/lib/supabase";

/**
 * Öğrenci sayfaları ana gezinme çubuğu + alt bilgi ile,
 * öğretmen paneli (/ogretmen/...) ise kendi kabuğuyla (app/ogretmen/layout.tsx)
 * görüntülenir. Giriş sayfası menü barsız ayrı ekrandır.
 * Oturum açılmadan ders / soru / test / deneme rotalarına doğrudan gidilirse
 * içerik gösterilmez, üyelik isteyen modal açılır.
 */
export default function Kabuk({ children }: { children: React.ReactNode }) {
  const yol = usePathname() || "/";
  const router = useRouter();
  const [hazir, setHazir] = useState(false);
  const [kilitli, setKilitli] = useState(false);

  useEffect(() => {
    setKilitli(
      !aktifOturumAl() && yol !== "/" && !yol.startsWith("/giris")
    );
    setHazir(true);
  }, [yol]);

  if (yol.startsWith("/ogretmen")) {
    return <main className="ogt-main">{children}</main>;
  }

  // Giriş ekranı menü barı olmayan, tam ekran ayrı sayfa olarak açılır.
  if (yol.startsWith("/giris")) {
    return <main>{children}</main>;
  }

  if (!hazir) {
    return (
      <>
        <Nav />
        <main className="shell" style={{ minHeight: "70vh" }} />
      </>
    );
  }

  if (kilitli) {
    return (
      <>
        <Nav />
        <main className="shell" style={{ minHeight: "70vh" }} />
        <GirisKayitModal
          kapat={() => router.push("/")}
          basarili={() => {
            window.location.reload();
          }}
        />
      </>
    );
  }

  return (
    <>
      <Nav />
      <KilitPerdesi />
      <main className="shell">{children}</main>
      <div className="eg-kayan yaz" aria-hidden="true">
        <div className="eg-kayan-track">
          <span>EGA · LGS HAZIRLIK PLATFORMU · ÇIKMIŞ DENEMELER 2018-2025 · ÖĞRETMEN PANELİ · ÖDEV TAKİBİ · PERFORMANS ANALİZİ · </span>
          <span aria-hidden="true">EGA · LGS HAZIRLIK PLATFORMU · ÇIKMIŞ DENEMELER 2018-2025 · ÖĞRETMEN PANELİ · ÖDEV TAKİBİ · PERFORMANS ANALİZİ · </span>
          <span aria-hidden="true">EGA · LGS HAZIRLIK PLATFORMU · ÇIKMIŞ DENEMELER 2018-2025 · ÖĞRETMEN PANELİ · ÖDEV TAKİBİ · PERFORMANS ANALİZİ · </span>
          <span aria-hidden="true">EGA · LGS HAZIRLIK PLATFORMU · ÇIKMIŞ DENEMELER 2018-2025 · ÖĞRETMEN PANELİ · ÖDEV TAKİBİ · PERFORMANS ANALİZİ · </span>
        </div>
      </div>
      <footer className="footer footer-yeni footer-sari">
        <div className="footer-ic">
          <div className="footer-marka">
            <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:12 }}>
              <span className="brand-mark brand-mark-glow" aria-hidden="true">
                <svg viewBox="0 0 40 40" width="42" height="42" fill="none">
                  <defs>
                    <radialGradient id="egGlowFtr" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#FFF3A3" />
                      <stop offset="55%" stopColor="#FFD400" />
                      <stop offset="100%" stopColor="#D9A800" />
                    </radialGradient>
                  </defs>
                  <circle cx="20" cy="20" r="16" fill="rgba(15,23,42,0.08)" />
                  <text x="20" y="26" textAnchor="middle" fontSize="24" fontFamily="Space Grotesk, Inter, sans-serif" fontWeight="800" fill="url(#egGlowFtr)">e</text>
                </svg>
              </span>
              <div>
                <b style={{ fontFamily:"var(--font-display)", fontSize:26, display:"block", lineHeight:1, color:"#0F172A" }}>EGA</b>
                <span className="small" style={{color:"#334155"}}>LGS Hazırlık Platformu</span>
              </div>
            </div>
            <p className="small" style={{ maxWidth: 340, lineHeight: 1.9, color:"#334155" }}>
              MEB uyumlu sorular, gerçek deneme deneyimi ve akıllı analizle LGS hazırlığını tek platformda topla.
            </p>
          </div>

          <div className="footer-kolon">
            <b className="footer-baslik">Keşfet</b>
            <ul className="footer-liste">
              <li><Link href="/">Anasayfa</Link></li>
              <li><a href="#canli-analiz">Canlı Analiz</a></li>
              <li><Link href="/dersler/">Dersler</Link></li>
              <li><a href="#ozellikler">Özellikler</a></li>
              <li><a href="#sss">S.S.S.</a></li>
            </ul>
          </div>

          <div className="footer-kolon">
            <b className="footer-baslik">Paneller</b>
            <ul className="footer-liste">
              <li><Link href="/giris/">Öğrenci Girişi</Link></li>
              <li><Link href="/ogretmen/">Öğretmen Anasayfası</Link></li>
              <li><Link href="/ogretmen/giris/">Öğretmen Girişi</Link></li>
              <li><button type="button" className="footer-link-btn" onClick={() => window.dispatchEvent(new CustomEvent("ega-modal", { detail: { tur: "uyelik", kayit: true } }))}>Üye Ol / Giriş Yap</button></li>
            </ul>
          </div>

          <div className="footer-kolon">
            <b className="footer-baslik">Platform</b>
            <ul className="footer-liste">
              <li><Link href="/banka/">Test Çöz</Link></li>
              <li><Link href="/denemeler/">Denemeler</Link></li>
              <li><Link href="/meb/">MEB Kitapları</Link></li>
              <li><Link href="/istatistik/">İlerleme</Link></li>
            </ul>
          </div>
        </div>

        <div className="footer-alt">
          <span className="small">© 2026 Ega LGS. Tüm hakları saklıdır.</span>
          <button type="button" className="footer-yukari" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Yukarı çık">↑</button>
        </div>
      </footer>
    </>
  );
}
