"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Nav from "./Nav";
import KilitPerdesi from "./KilitPerdesi";

/**
 * Öğrenci sayfaları ana gezinme çubuğu + alt bilgi ile,
 * öğretmen paneli (/ogretmen/...) ise kendi kabuğuyla (app/ogretmen/layout.tsx)
 * görüntülenir. Böylece öğretmen paneli öğrenci misafir kilidinden etkilenmez.
 */
export default function Kabuk({ children }: { children: React.ReactNode }) {
  const yol = usePathname() || "/";

  if (yol.startsWith("/ogretmen")) {
    return <main className="ogt-main">{children}</main>;
  }

  // Giriş ekranı menü barı olmayan, tam ekran ayrı sayfa olarak açılır.
  if (yol.startsWith("/giris")) {
    return <main className="giris-sayfa">{children}</main>;
  }

  return (
    <>
      <Nav />
      <KilitPerdesi />
      <main className="shell">{children}</main>
      <footer className="footer">
        <b>EGA</b> — MEB çıkmış sorular, çalışma kitapları ve resmî LGS
        kurallarıyla hazırlanan ücretsiz hazırlık platformu.
        <br />
        Puanlama MEB kılavuzundaki formülle (ham puan = doğru − yanlış/3, katsayı
        4/1) hesaplanır; tahmini değerdir.
        <br />
        <span className="footer-ogretmen">
          Eğitimciler için{" "}
          <Link href="/ogretmen/giris/">Öğretmen Paneli →</Link>
        </span>
      </footer>
    </>
  );
}
