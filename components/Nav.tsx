"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MODAL_OLAY, ModalDetay, ModalTur } from "@/lib/modal";
import { kullaniciCikisYap, useVeri } from "@/lib/store";
import { aktifOturumAl } from "@/lib/supabase";
import RastgeleModal from "./RastgeleModal";
import DenemeUretModal from "./DenemeUretModal";
import GirisKayitModal from "./GirisKayitModal";

const GIRIS_YOLU = "/giris/";

export default function Nav() {
  const yol = usePathname();
  const router = useRouter();
  const [modal, setModal] = useState<ModalTur | null>(null);
  const [uyelikHedef, setUyelikHedef] = useState<string | undefined>(undefined);
  const [uyelikKayit, setUyelikKayit] = useState(false);
  const [mobilAcik, setMobilAcik] = useState(false);
  const [profilMenuAcik, setProfilMenuAcik] = useState(false);
  const [testAcik, setTestAcik] = useState(false);
  const profilMenuRef = useRef<HTMLDivElement | null>(null);
  const testMenuRef = useRef<HTMLDivElement | null>(null);
  const mobilRef = useRef<HTMLDivElement | null>(null);
  const [kuruldu, setKuruldu] = useState(false);
  const veri = useVeri();
  const [oturumVar, setOturumVar] = useState(false);

  useEffect(() => {
    setKuruldu(true);
    setOturumVar(Boolean(aktifOturumAl()));
  }, [yol, veri.profil.eposta, veri.profil.ad]);

  useEffect(() => {
    const disTiklama = (e: MouseEvent) => {
      const t = e.target as Node;
      if (profilMenuRef.current && !profilMenuRef.current.contains(t)) setProfilMenuAcik(false);
      if (testMenuRef.current && !testMenuRef.current.contains(t)) setTestAcik(false);
      if (mobilRef.current && !mobilRef.current.contains(t) && !(t as HTMLElement)?.closest?.(".nav-burger")) setMobilAcik(false);
    };
    document.addEventListener("mousedown", disTiklama);
    return () => document.removeEventListener("mousedown", disTiklama);
  }, []);

  const basHarf = kuruldu ? (veri.profil.ad || "Ö").trim().slice(0, 1).toUpperCase() : "Ö";
  const profilFoto = kuruldu ? veri.profil.foto : undefined;
  const kisaAd = kuruldu && oturumVar && veri.profil.ad && veri.profil.ad !== "Öğrenci" ? veri.profil.ad : "Profil";

  const uyelikModaliniAc = (hedef?: string) => {
    if (aktifOturumAl()) return;
    setUyelikHedef(hedef);
    setMobilAcik(false);
    setModal("uyelik");
  };

  useEffect(() => {
    const dinle = (e: Event) => {
      const ev = e as CustomEvent<ModalDetay | ModalTur>;
      const det = typeof ev.detail === "string" ? { tur: ev.detail } : ev.detail;
      if (!det) return;
      if (det.tur === "uyelik") {
        if (aktifOturumAl()) return;
        setUyelikHedef(det.hedef);
        setUyelikKayit(Boolean((det as any).kayit));
        setModal("uyelik");
        return;
      }
      if (!aktifOturumAl()) {
        setUyelikHedef(undefined);
        setUyelikKayit(false);
        setModal("uyelik");
        return;
      }
      setModal(det.tur);
    };
    window.addEventListener(MODAL_OLAY, dinle);
    return () => window.removeEventListener(MODAL_OLAY, dinle);
  }, []);

  useEffect(() => {
    const yakala = (e: MouseEvent) => {
      if (aktifOturumAl()) return;
      if (document.querySelector(".modal-bg")) return;
      const hedef = e.target as HTMLElement | null;
      if (!hedef) return;
      if (
        hedef.closest(".nav-burger") ||
        hedef.closest(".slider-arrow") ||
        hedef.closest(".slider-nav") ||
        hedef.closest("[data-serbest]") ||
        hedef.closest(".tanitim-demo") ||
        hedef.closest(".tanitim-slider") ||
        hedef.closest(".gate-sayfa") ||
        hedef.closest(".nav-drop") ||
        hedef.closest(".nav-mobil")
      ) return;
      const aksiyonElemani = hedef.closest("button, a, input, select, .ders-card, .konu-card, .tile, .opt, .hedef-chip, .hedef-step") as HTMLElement | null;
      if (!aksiyonElemani) return;
      if (aksiyonElemani.tagName === "INPUT" || aksiyonElemani.tagName === "SELECT") return;
      if (aksiyonElemani.tagName === "A") {
        const href = aksiyonElemani.getAttribute("href") || "";
        if (href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
        const yolTemiz = href.replace(/^\/ega-lgs/, "") || "/";
        const serbestRotalar = ["/", "/giris", "/ogretmen/giris", "/ogretmen", "/ogretmen/tanitim"];
        const serbestMi = serbestRotalar.some((r) => yolTemiz === r || yolTemiz.startsWith(r + "/"));
        if (serbestMi) return;
        e.preventDefault();
        e.stopPropagation();
        uyelikModaliniAc(yolTemiz);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      uyelikModaliniAc();
    };
    document.addEventListener("click", yakala, true);
    return () => document.removeEventListener("click", yakala, true);
  }, []);

  useEffect(() => {
    setMobilAcik(false);
    setProfilMenuAcik(false);
    setTestAcik(false);
  }, [yol]);

  const modalOnAc = (tur: ModalTur, kayit = false) => {
    if (!aktifOturumAl() && tur !== "uyelik") {
      uyelikModaliniAc();
      return;
    }
    if (tur === "uyelik") setUyelikKayit(kayit);
    setModal(tur);
    setTestAcik(false);
    setMobilAcik(false);
  };

  const handleCikis = async () => {
    await kullaniciCikisYap();
    setOturumVar(false);
    setProfilMenuAcik(false);
    if (yol.startsWith("/profil")) router.push("/");
  };

  const linkAktif = (href: string) => yol === href || yol.startsWith(href.replace(/\/$/, ""));
  const testAktif = yol.startsWith("/banka") || yol.startsWith("/soru");

  return (
    <>
      <nav className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" title="Ana sayfa" aria-label="EGA ana sayfa">
            <span className="brand-mark brand-mark-glow" aria-hidden="true">
              <svg viewBox="0 0 40 40" width="40" height="40" fill="none">
                <defs>
                  <radialGradient id="egGlow" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#FFF3A3" />
                    <stop offset="55%" stopColor="#FFD400" />
                    <stop offset="100%" stopColor="#D9A800" />
                  </radialGradient>
                  <filter id="egGlowF" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="2.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <circle cx="20" cy="20" r="16" fill="rgba(255,212,0,0.10)" />
                <circle cx="20" cy="20" r="12.5" stroke="rgba(255,212,0,0.35)" strokeWidth="1" />
                <text x="20" y="26" textAnchor="middle" fontSize="24" fontFamily="Space Grotesk, Inter, sans-serif" fontWeight="800" fill="url(#egGlow)" filter="url(#egGlowF)">e</text>
              </svg>
            </span>
            <span className="brand-txt">
              <strong>EGA</strong>
              <span>LGS Hazırlık</span>
            </span>
          </Link>

          {kuruldu && !oturumVar ? (
          <div className="nav-links nav-links-misafir">
            <a href="#canli-analiz" className="nav-link">Canlı Analiz</a>
            <a href="#ozellikler" className="nav-link">Özellikler</a>
            <Link href="/ogretmen/" className="nav-link">Öğretmen Paneli</Link>
            <a href="#sss" className="nav-link">S.S.S.</a>
          </div>
          ) : kuruldu && oturumVar ? (
          <div className="nav-links">
            <Link href="/dersler/" className={`nav-link ${linkAktif("/dersler/") ? "active" : ""}`}>Dersler</Link>

            <div className="nav-drop" ref={testMenuRef}>
              <button type="button" className={`nav-link nav-drop-btn ${testAktif || testAcik ? "active" : ""}`} onClick={() => setTestAcik((v) => !v)} aria-expanded={testAcik} aria-haspopup="menu">
                Test Çöz <span className="nav-caret">▾</span>
              </button>
              {testAcik && (
                <div className="nav-drop-menu" role="menu">
                  <Link href="/banka/" className="nav-drop-item" role="menuitem" onClick={() => setTestAcik(false)}>Konu Testi</Link>
                  <button type="button" className="nav-drop-item" role="menuitem" onClick={() => modalOnAc("rastgele")}>Rastgele Soru</button>
                </div>
              )}
            </div>

            <Link href="/meb/" className={`nav-link ${linkAktif("/meb/") ? "active" : ""}`}>MEB Kitapları</Link>
          </div>
          ) : null}

          <div className="nav-buton">
            {kuruldu && oturumVar && <Link href="/denemeler/" className="nav-cta">Deneme Başlat</Link>}

            {kuruldu && !oturumVar && (
              <button type="button" className="nav-cta" onClick={() => modalOnAc("uyelik")}>Üye Ol / Giriş Yap</button>
            )}

            {kuruldu && oturumVar && (
              <div className="nav-profil-kapsam" ref={profilMenuRef}>
                <button
                  type="button"
                  className={`nav-profil ${yol.startsWith("/profil") || profilMenuAcik ? "active" : ""}`}
                  onClick={() => setProfilMenuAcik((v) => !v)}
                  aria-expanded={profilMenuAcik}
                  title="Profil Menüsü"
                >
                  <span className="nav-avatar">
                    {profilFoto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={profilFoto} alt={kisaAd} className="avatar-img" />
                    ) : (
                      basHarf
                    )}
                  </span>
                  <span>{kisaAd}</span>
                  <span style={{ fontSize: 10, opacity: 0.8 }}>▾</span>
                </button>

                {profilMenuAcik && (
                  <div className="nav-profil-menu" role="menu">
                    <Link href="/odevler/" className="nav-profil-item" role="menuitem" onClick={() => setProfilMenuAcik(false)}>
                      <span>Ödevlerim</span>
                    </Link>
                    <Link href="/profil/" className="nav-profil-item" role="menuitem" onClick={() => setProfilMenuAcik(false)}>
                      <span>Profil</span>
                    </Link>
                    <button type="button" className="nav-profil-item tehlike" role="menuitem" onClick={handleCikis}>
                      <span>Çıkış Yap</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {kuruldu && (
            <button className="nav-burger" onClick={() => setMobilAcik((o) => !o)} aria-label="Menüyü aç" aria-expanded={mobilAcik}>
              {mobilAcik ? "✕" : "☰"}
            </button>
            )}
          </div>
        </div>

        {mobilAcik && kuruldu && !oturumVar && (
          <div className="nav-mobil" ref={mobilRef}>
            <a href="#canli-analiz" className={`nav-mobil-link ${yol==="/" ? "" : ""}`} onClick={()=>setMobilAcik(false)}>Canlı Analiz</a>
            <a href="#ozellikler" className="nav-mobil-link" onClick={()=>setMobilAcik(false)}>Özellikler</a>
            <Link href="/ogretmen/" className="nav-mobil-link" onClick={()=>setMobilAcik(false)}>Öğretmen Paneli</Link>
            <a href="#sss" className="nav-mobil-link" onClick={()=>setMobilAcik(false)}>S.S.S.</a>
            <button type="button" className="nav-mobil-link nav-mobil-btn" onClick={()=>{ setMobilAcik(false); modalOnAc("uyelik"); }}>Üye Ol / Giriş Yap</button>
          </div>
        )}
        {mobilAcik && kuruldu && oturumVar && (
          <div className="nav-mobil" ref={mobilRef}>
            <Link href="/dersler/" className={`nav-mobil-link ${linkAktif("/dersler/") ? "active" : ""}`} onClick={() => setMobilAcik(false)}>Dersler</Link>
            <Link href="/banka/" className={`nav-mobil-link ${linkAktif("/banka/") ? "active" : ""}`} onClick={() => setMobilAcik(false)}>Konu Testi</Link>
            <button className="nav-mobil-link nav-mobil-btn" onClick={() => modalOnAc("rastgele")}>Rastgele Soru</button>
            <Link href="/meb/" className={`nav-mobil-link ${linkAktif("/meb/") ? "active" : ""}`} onClick={() => setMobilAcik(false)}>MEB Kitapları</Link>
            <Link href="/denemeler/" className="nav-mobil-link nav-mobil-cta" onClick={() => setMobilAcik(false)}>Deneme Başlat</Link>

            {kuruldu && !oturumVar && (
              <button type="button" className="nav-mobil-link nav-mobil-btn" onClick={() => modalOnAc("uyelik")}>Giriş Yap</button>
            )}
            {kuruldu && oturumVar && (
              <>
                <Link href="/odevler/" className={`nav-mobil-link ${linkAktif("/odevler/") ? "active" : ""}`} onClick={() => setMobilAcik(false)}>Ödevlerim</Link>
                <Link href="/profil/" className={`nav-mobil-link ${linkAktif("/profil/") ? "active" : ""}`} onClick={() => setMobilAcik(false)}>Profil</Link>
                <button type="button" className="nav-mobil-link nav-mobil-btn tehlike" onClick={() => { void handleCikis(); setMobilAcik(false); }}>Çıkış Yap</button>
              </>
            )}
          </div>
        )}
      </nav>

      {modal === "rastgele" && <RastgeleModal kapat={() => setModal(null)} />}
      {modal === "uret" && <DenemeUretModal kapat={() => setModal(null)} />}
      {modal === "uyelik" && (
        <GirisKayitModal
          baslangicMod={uyelikKayit ? "kayit" : "giris"}
          uyari={uyelikHedef ? "Bu bölümü görüntülemek ve işlem yapmak için önce ücretsiz hesap oluştur ya da giriş yap." : undefined}
          kapat={() => { setModal(null); setUyelikHedef(undefined); setUyelikKayit(false); }}
          basarili={() => {
            const hedef = uyelikHedef;
            setModal(null);
            setUyelikHedef(undefined);
            setUyelikKayit(false);
            if (hedef) {
              if (typeof window !== "undefined") window.location.assign(hedef);
              return;
            }
            if (typeof window !== "undefined") window.location.reload();
          }}
        />
      )}
    </>
  );
}
