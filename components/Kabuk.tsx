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
      <footer className="footer footer-yeni">
        <div className="footer-glow" aria-hidden="true" />
        <div className="footer-ic">
          <div className="footer-marka">
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
              <span className="brand-mark" style={{ width:38, height:38, fontSize:20 }}>E</span>
              <div>
                <b style={{ fontFamily:"var(--font-display)", fontSize:24, display:"block", lineHeight:1 }}>EGA</b>
                <span className="small muted">LGS Hazırlık Platformu</span>
              </div>
            </div>
            <p className="small muted" style={{ maxWidth: 360, lineHeight: 1.9 }}>
              MEB müfredatına uyumlu sorular, gerçek deneme deneyimi ve akıllı analizle LGS hazırlığını tek platformda topla.
            </p>
            <div className="footer-durum"><span className="tanitim-canli-nokta" /> Platform aktif</div>
            <div className="footer-sosyal">
              <a href="https://www.meb.gov.tr" target="_blank" rel="noreferrer" aria-label="MEB" className="footer-sosyal-link">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4 10l8-6 8 6v9H4z" stroke="var(--acc)" strokeWidth="1.8"/><path d="M9 19v-5h6v5" stroke="var(--acc)" strokeWidth="1.8"/></svg>
              </a>
              <a href="mailto:destek@ega-lgs.local" aria-label="E-posta" className="footer-sosyal-link">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4 6h16v12H4z" stroke="var(--acc)" strokeWidth="1.8"/><path d="m4 7 8 7 8-7" stroke="var(--acc)" strokeWidth="1.8"/></svg>
              </a>
              <a href="/ogretmen/tanitim/" aria-label="Öğretmen Paneli" className="footer-sosyal-link">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M7 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm10 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 20c0-3 2.2-5 5-5s5 2 5 5M14 20c0-2.2 1.6-4 4-4s4 1.8 4 4" stroke="var(--acc)" strokeWidth="1.8"/></svg>
              </a>
            </div>
          </div>

          <div className="footer-kolon">
            <b className="footer-baslik">Platform</b>
            <Link href="/dersler/">Dersler</Link>
            <Link href="/banka/">Test Çöz</Link>
            <Link href="/meb/">MEB Kitapları</Link>
            <Link href="/denemeler/">Denemeler</Link>
          </div>

          <div className="footer-kolon">
            <b className="footer-baslik">Öğrenci</b>
            <Link href="/giris/">Giriş Yap</Link>
            <Link href="/istatistik/">İlerleme Takibi</Link>
            <Link href="/odevler/">Ödevlerim</Link>
            <Link href="/profil/">Profil</Link>
          </div>

          <div className="footer-kolon">
            <b className="footer-baslik">Öğretmen</b>
            <Link href="/ogretmen/tanitim/">Panel Tanıtımı</Link>
            <Link href="/ogretmen/giris/">Öğretmen Girişi</Link>
            <span className="small muted" style={{ marginTop: 10, lineHeight: 1.8, display:"block" }}>Sınıf yönetimi, ödev atama ve öğrenci analizi.</span>
          </div>

          <div className="footer-kolon footer-cta-kutu">
            <b className="footer-baslik">Hızlı Başlangıç</b>
            <p className="small muted" style={{ lineHeight: 1.8, marginBottom: 14 }}>Hemen başla, hedef puanına planlı ilerle.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.dispatchEvent(new CustomEvent("ega-modal", { detail: { tur: "uyelik", kayit: true } }))}>Hemen Başla</button>
          </div>
        </div>

        <div className="footer-alt">
          <span className="small muted">© 2026 EGA LGS Hazırlık Platformu. Tüm hakları saklıdır.</span>
          <span className="small muted">Puanlama MEB formülüne göre tahmini hesaplanır (doğru − yanlış/3).</span>
          <button type="button" className="footer-yukari" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Yukarı çık">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M12 19V5m0 0-5 5m5-5 5 5" stroke="currentColor" strokeWidth="1.8"/></svg>
          </button>
        </div>
      </footer>
    </>
  );
}
