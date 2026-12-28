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
      <footer className="footer">
        <div className="footer-ic">
          <div>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
              <span className="brand-mark" style={{ width:34, height:34, fontSize:18 }}>E</span>
              <b style={{ fontFamily:"var(--font-display)", fontSize:22 }}>EGA</b>
            </div>
            <p className="small muted" style={{ maxWidth: 420, lineHeight: 1.8 }}>
              MEB çıkmış sorular, çalışma kitapları ve resmî LGS kurallarıyla hazırlanan hazırlık platformu.
            </p>
          </div>
          <div className="footer-links">
            <Link href="/dersler/">Dersler</Link>
            <Link href="/banka/">Test Çöz</Link>
            <Link href="/meb/">MEB Kitapları</Link>
            <Link href="/denemeler/">Denemeler</Link>
            <Link href="/ogretmen/tanitim/">Öğretmen Paneli</Link>
          </div>
        </div>
        <div className="footer-alt small muted">
          Puanlama MEB kılavuzundaki formülle (ham puan = doğru − yanlış/3, katsayı 4/1) hesaplanır; tahmini değerdir.
        </div>
      </footer>
    </>
  );
}
