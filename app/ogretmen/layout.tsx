"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ogretmenCikisIstek,
  ogretmenOturumAl,
  type OgretmenOturumu,
} from "@/lib/ogretmenApi";

const MENU = [
  { href: "/ogretmen/", ad: "Genel Bakış", ikon: "▦" },
  { href: "/ogretmen/ogrenciler/", ad: "Öğrenciler", ikon: "👥" },
  { href: "/ogretmen/siniflar/", ad: "Sınıflar & Gruplar", ikon: "🏫" },
  { href: "/ogretmen/odevler/", ad: "Ödev & Sınavlarım", ikon: "📋" },
  { href: "/ogretmen/odevler/olustur/", ad: "Yeni Oluştur", ikon: "✚" },
];

function menuAktif(yol: string, href: string): boolean {
  const y = yol.replace(/\/+$/, "");
  const h = href.replace(/\/+$/, "");
  if (h === "/ogretmen") return y === "/ogretmen";
  if (h === "/ogretmen/odevler")
    return y === h || (y.startsWith(h + "/") && !y.startsWith("/ogretmen/odevler/olustur"));
  if (h === "/ogretmen/odevler/olustur") return y.startsWith(h);
  return y === h || y.startsWith(h + "/");
}

export default function OgretmenKokLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const yol = usePathname() || "";
  const router = useRouter();
  const girisSayfasi = yol.startsWith("/ogretmen/giris");
  const tanitimSayfasi = yol.startsWith("/ogretmen/tanitim");
  const [oturum, setOturum] = useState<OgretmenOturumu | null>(null);
  const [kontrolEdildi, setKontrolEdildi] = useState(false);
  const [menuAcik, setMenuAcik] = useState(false);

  useEffect(() => {
    const o = ogretmenOturumAl();
    setOturum(o);
    setKontrolEdildi(true);
    setMenuAcik(false);
    if (!girisSayfasi && !tanitimSayfasi && !o) {
      router.replace("/ogretmen/giris/");
    }
  }, [yol, girisSayfasi, tanitimSayfasi, router]);

  if (girisSayfasi || tanitimSayfasi) {
    return <>{children}</>;
  }

  if (!kontrolEdildi || !oturum) {
    return (
      <div className="ogt-yukleniyor">
        <span className="ogt-yukleniyor-kare">E</span>
        <p>Öğretmen oturumu kontrol ediliyor…</p>
      </div>
    );
  }

  const cikis = async () => {
    await ogretmenCikisIstek();
    router.replace("/ogretmen/giris/");
  };

  const o = oturum.ogretmen;
  const basHarf = (o.ad || "Ö").trim().slice(0, 1).toUpperCase();

  return (
    <div className="ogt-kabuk">
      <header className="ogt-ust">
        <div className="ogt-ust-in">
          <Link href="/ogretmen/" className="ogt-marka" title="Öğretmen paneline dön">
            <span className="ogt-marka-kare">E</span>
            <span className="ogt-marka-yazi">
              <strong>EGA</strong>
              <em>ÖĞRETMEN PANELİ</em>
            </span>
          </Link>

          <nav className="ogt-menu" aria-label="Öğretmen paneli menüsü">
            {MENU.map((m) => (
              <Link
                key={m.href}
                href={m.href}
                className={`ogt-menu-link ${menuAktif(yol, m.href) ? "aktif" : ""} ${
                  m.href.endsWith("/olustur/") ? "vurgu" : ""
                }`}
              >
                <span aria-hidden>{m.ikon}</span>
                <span>{m.ad}</span>
              </Link>
            ))}
          </nav>

          <div className="ogt-ust-sag">
            <Link href="/" className="ogt-site-link" title="Öğrenci sitesine dön">
              ↗ Siteye dön
            </Link>
            <span className="ogt-kullanici" title={o.eposta}>
              <span className="ogt-avatar">
                {o.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={o.foto} alt={o.ad} className="avatar-img" />
                ) : (
                  basHarf
                )}
              </span>
              <span className="ogt-kullanici-ad">
                {o.ad} {o.soyad}
                <small>{o.brans || "Öğretmen"}</small>
              </span>
            </span>
            <button type="button" className="ogt-cikis" onClick={cikis}>
              Çıkış
            </button>
            <button
              type="button"
              className="ogt-burger"
              onClick={() => setMenuAcik((v) => !v)}
              aria-label="Menüyü aç/kapat"
              aria-expanded={menuAcik}
            >
              {menuAcik ? "✕" : "☰"}
            </button>
          </div>
        </div>

        {menuAcik && (
          <nav className="ogt-menu-mobil" aria-label="Mobil öğretmen menüsü">
            {MENU.map((m) => (
              <Link
                key={m.href}
                href={m.href}
                className={`ogt-menu-link ${menuAktif(yol, m.href) ? "aktif" : ""}`}
              >
                <span aria-hidden>{m.ikon}</span>
                <span>{m.ad}</span>
              </Link>
            ))}
            <Link href="/" className="ogt-menu-link">
              ↗ Siteye dön
            </Link>
            <button
              type="button"
              className="ogt-menu-link cikis"
              onClick={cikis}
            >
              🚪 Çıkış yap
            </button>
          </nav>
        )}
      </header>

      <main className="ogt-icerik">{children}</main>

      <footer className="ogt-alt">
        <b>EGA</b> · Öğretmen Paneli — sınıflar, öğrenci takibi, ödev ve sınav
        oluşturucu. Öğretmen hesapları öğrenci hesaplarından ayrı tutulur.
      </footer>
    </div>
  );
}
