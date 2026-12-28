"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  epostaDogrulamaKoduGonder,
  fotoDosyasiniIsle,
  kullaniciGirisYap,
  kullaniciKayitOl,
} from "@/lib/store";
import { ogretmenGirisIstek } from "@/lib/ogretmenApi";

interface Props {
  baslangicMod?: "giris" | "kayit";
  uyari?: string;
  kapat: () => void;
  basarili?: () => void;
}

export default function GirisKayitModal({
  baslangicMod = "giris",
  uyari,
  kapat,
  basarili,
}: Props) {
  const router = useRouter();
  const fotoRef = useRef<HTMLInputElement | null>(null);
  const modalKutuRef = useRef<HTMLDivElement | null>(null);
  const [mod, setMod] = useState<"giris" | "kayit">(baslangicMod);
  const [rol, setRol] = useState<"ogrenci" | "ogretmen">("ogrenci");

  useEffect(() => {
    setMod(baslangicMod);
  }, [baslangicMod]);

  // Giriş alanları
  const [girisEposta, setGirisEposta] = useState("");
  const [girisParola, setGirisParola] = useState("");

  // Öğretmen giriş alanları
  const [ogretmenEposta, setOgretmenEposta] = useState("");
  const [ogretmenParola, setOgretmenParola] = useState("");

  // Kayıt alanları (Adım 1: Bilgiler, Adım 2: E-posta Doğrulama Kodu)
  const [kayitAdim, setKayitAdim] = useState<"bilgi" | "dogrulama">("bilgi");
  const [ad, setAd] = useState("");
  const [soyad, setSoyad] = useState("");
  const [eposta, setEposta] = useState("");
  const [parola, setParola] = useState("");
  const [parolaTekrar, setParolaTekrar] = useState("");
  const [foto, setFoto] = useState<string | undefined>(undefined);
  const [dogrulamaKodu, setDogrulamaKodu] = useState("");
  const [gonderilenKodBilgi, setGonderilenKodBilgi] = useState<string | null>(
    null
  );

  const [yukleniyor, setYukleniyor] = useState(false);
  const [mesaj, setMesaj] = useState<{
    tur: "ok" | "hata";
    yazi: string;
  } | null>(null);

  const basaKaydir = () => {
    modalKutuRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") kapat(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kapat]);

  const fotoYukle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const dosya = e.target.files?.[0];
    if (!dosya) return;
    try {
      const uri = await fotoDosyasiniIsle(dosya);
      setFoto(uri);
    } catch {
      setMesaj({ tur: "hata", yazi: "Fotoğraf işlenemedi." });
    }
    e.target.value = "";
  };

  const handleGiris = async (e: React.FormEvent) => {
    e.preventDefault();
    setMesaj(null);
    setYukleniyor(true);
    const sonuc = await kullaniciGirisYap(girisEposta, girisParola);
    setYukleniyor(false);
    if (!sonuc.ok) {
      setMesaj({ tur: "hata", yazi: sonuc.mesaj });
      basaKaydir();
      return;
    }
    setMesaj({ tur: "ok", yazi: sonuc.mesaj });
    setTimeout(() => {
      basarili?.();
      kapat();
    }, 350);
  };

  const handleOgretmenGiris = async (e: React.FormEvent) => {
    e.preventDefault();
    setMesaj(null);
    if (!ogretmenEposta.trim() || !ogretmenParola.trim()) {
      setMesaj({
        tur: "hata",
        yazi: "Kullanıcı adı (veya e-posta) ve parola alanlarını doldurun.",
      });
      return;
    }
    setYukleniyor(true);
    const yanit = await ogretmenGirisIstek(ogretmenEposta, ogretmenParola);
    setYukleniyor(false);
    if (!yanit.ok) {
      setMesaj({
        tur: "hata",
        yazi: yanit.mesaj || "Öğretmen girişi yapılamadı.",
      });
      basaKaydir();
      return;
    }
    setMesaj({ tur: "ok", yazi: yanit.mesaj || "Giriş başarılı. Öğretmen paneline yönlendiriliyorsunuz..." });
    setTimeout(() => {
      kapat();
      router.push("/ogretmen/");
    }, 500);
  };

  const kodGonder = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setMesaj(null);
    if (!ad.trim()) {
      setMesaj({ tur: "hata", yazi: "Lütfen adınızı girin." });
      basaKaydir();
      return;
    }
    if (!soyad.trim()) {
      setMesaj({ tur: "hata", yazi: "Lütfen soyadınızı girin." });
      basaKaydir();
      return;
    }
    if (parola.length < 6) {
      setMesaj({ tur: "hata", yazi: "Parola en az 6 karakter olmalıdır." });
      basaKaydir();
      return;
    }
    if (parola !== parolaTekrar) {
      setMesaj({
        tur: "hata",
        yazi: "Girdiğiniz parolalar birbiriyle eşleşmiyor.",
      });
      basaKaydir();
      return;
    }
    setYukleniyor(true);
    const yanit = await epostaDogrulamaKoduGonder({
      ad,
      soyad,
      eposta,
      parola,
    });
    setYukleniyor(false);
    if (!yanit.ok) {
      setMesaj({ tur: "hata", yazi: yanit.mesaj });
      basaKaydir();
      return;
    }
    setKayitAdim("dogrulama");
    setDogrulamaKodu(yanit.dogrulamaKodu || "");
    setGonderilenKodBilgi(yanit.dogrulamaKodu || null);
    setMesaj({ tur: "ok", yazi: yanit.mesaj });
    basaKaydir();
  };

  const handleKayitTamamla = async (e: React.FormEvent) => {
    e.preventDefault();
    setMesaj(null);
    if (dogrulamaKodu.trim().length !== 6) {
      setMesaj({
        tur: "hata",
        yazi: "Lütfen e-posta adresinize gönderilen 6 haneli doğrulama kodunu girin.",
      });
      basaKaydir();
      return;
    }
    setYukleniyor(true);
    const sonuc = await kullaniciKayitOl({
      ad,
      soyad,
      eposta,
      parola,
      dogrulamaKodu: dogrulamaKodu.trim(),
      foto,
    });
    setYukleniyor(false);
    if (!sonuc.ok) {
      setMesaj({ tur: "hata", yazi: sonuc.mesaj });
      basaKaydir();
      return;
    }
    setMesaj({ tur: "ok", yazi: sonuc.mesaj });
    setTimeout(() => {
      basarili?.();
      kapat();
    }, 400);
  };

  return (
    <div className="modal-bg giris-modal-kapsam" onClick={(e) => { if (e.target === e.currentTarget) kapat(); }}>
      <div ref={modalKutuRef} className="modal orta kaydir giris-modal-split">
        <div className="giris-split-sol" aria-hidden="true">
          <div className="giris-split-marka"><span className="brand-mark">E</span><b>EGA</b></div>
          <p className="eyebrow" style={{ display:"block", marginTop: 24 }}>LGS HAZIRLIK PLATFORMU</p>
          <h3 style={{ margin: "10px 0 12px", fontSize: 34, fontFamily: "var(--font-display)", lineHeight: 1.1 }}>Çalışmanı plana dönüştür.</h3>
          <p className="small muted" style={{ lineHeight: 1.8, maxWidth: 320 }}>Çıkmış sorular, denemeler, analiz ve öğretmen takibi tek hesapta.</p>
          <div className="giris-split-liste">
            <div className="giris-split-madde"><span className="giris-split-ikon">◈</span><span>Gerçek MEB soruları ve denemeler</span></div>
            <div className="giris-split-madde"><span className="giris-split-ikon">▦</span><span>Konu bazlı akıllı analiz</span></div>
            <div className="giris-split-madde"><span className="giris-split-ikon">◉</span><span>Öğretmen ödev ve takip sistemi</span></div>
          </div>
          <div className="giris-split-stat">
            <div><b>7959+</b><span>Soru</span></div>
            <div><b>8</b><span>Yıl deneme</span></div>
            <div><b>6</b><span>Ders</span></div>
          </div>
        </div>

        <div className="giris-split-sag">
        <div className="modal-ust">
          <div className="row" style={{ gap: 10 }}>
            <span className="eyebrow" style={{ display:"block" }}>HESAP</span>
          </div>
          <button type="button" className="modal-kapat" onClick={kapat} aria-label="Kapat">✕</button>
        </div>

        <div className="auth-tabs" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`auth-tab ${mod === "giris" ? "on" : ""}`}
            onClick={() => {
              setMod("giris");
              setMesaj(null);
            }}
          >
            Giriş Yap
          </button>
          <button
            type="button"
            className={`auth-tab ${mod === "kayit" ? "on" : ""}`}
            onClick={() => {
              setMod("kayit");
              setKayitAdim("bilgi");
              setMesaj(null);
            }}
          >
            Ücretsiz Kayıt Ol
          </button>
        </div>

        {mesaj && (
          <div
            className={`auth-mesaj ${mesaj.tur === "ok" ? "ok" : "hata"}`}
            role="alert"
          >
            {mesaj.yazi}
          </div>
        )}

        {mod === "giris" && (
          <div
            className="giris-rol-secim"
            role="group"
            aria-label="Giriş türünü seçin"
          >
            <button
              type="button"
              className={`giris-rol-kart ${rol === "ogrenci" ? "on" : ""}`}
              aria-pressed={rol === "ogrenci"}
              onClick={() => {
                setRol("ogrenci");
                setMesaj(null);
              }}
            >
              <span className="giris-rol-ikon" aria-hidden="true" style={{ color: "var(--acc)", fontFamily: "var(--font-display)", fontWeight: 800 }}>◎</span>
              <b>Öğrenci Girişi</b>
              <em>Soru çöz, ödevlerini takip et</em>
            </button>
            <button
              type="button"
              className={`giris-rol-kart ${rol === "ogretmen" ? "on" : ""}`}
              aria-pressed={rol === "ogretmen"}
              onClick={() => {
                setRol("ogretmen");
                setMesaj(null);
              }}
            >
              <span className="giris-rol-ikon" aria-hidden="true" style={{ color: "var(--acc)", fontFamily: "var(--font-display)", fontWeight: 800 }}>◈</span>
              <b>Öğretmen Girişi</b>
              <em>Sınıf ve ödevlerini yönet</em>
            </button>
          </div>
        )}

        {mod === "giris" && rol === "ogretmen" ? (
          <form
            onSubmit={handleOgretmenGiris}
            className="stack"
            style={{ gap: 14 }}
          >
            <div>
              <label className="small muted" htmlFor="modal-ogretmen-eposta">
                Öğretmen Kullanıcı Adı veya E-posta
              </label>
              <input
                id="modal-ogretmen-eposta"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
                value={ogretmenEposta}
                onChange={(e) => setOgretmenEposta(e.target.value)}
                placeholder="ogretmen.adi veya ogretmen@okul.com"
                style={{ width: "100%", marginTop: 6 }}
              />
            </div>

            <div>
              <label className="small muted" htmlFor="modal-ogretmen-parola">
                Parola
              </label>
              <input
                id="modal-ogretmen-parola"
                type="password"
                autoComplete="current-password"
                required
                value={ogretmenParola}
                onChange={(e) => setOgretmenParola(e.target.value)}
                placeholder="••••••••"
                style={{ width: "100%", marginTop: 6 }}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={yukleniyor}
              style={{ width: "100%", justifyContent: "center", marginTop: 4 }}
            >
              {yukleniyor ? "Giriş yapılıyor..." : "Öğretmen Girişi Yap →"}
            </button>

            <div className="between wrap" style={{ paddingTop: 4 }}>
              <span className="small muted">Öğretmen hesabın yok mu?</span>
              <Link
                href="/ogretmen/giris/?mod=kayit"
                className="avatar-link"
                onClick={kapat}
              >
                Öğretmen kaydı oluştur →
              </Link>
            </div>

            <div className="small muted" style={{ paddingTop: 2 }}>
              Öğretmen hesapları öğrenci hesaplarından ayrıdır.{" "}
              <Link href="/ogretmen/giris/" onClick={kapat}>
                Öğretmen Paneli →
              </Link>
            </div>
          </form>
        ) : mod === "giris" ? (
          <form onSubmit={handleGiris} className="stack" style={{ gap: 14 }}>
            <div>
              <label className="small muted" htmlFor="modal-giris-eposta">
                Kullanıcı Adı veya E-posta
              </label>
              <input
                id="modal-giris-eposta"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
                value={girisEposta}
                onChange={(e) => setGirisEposta(e.target.value)}
                placeholder="kullanici.adi veya eposta@okul.com"
                style={{ width: "100%", marginTop: 6 }}
              />
            </div>

            <div>
              <label className="small muted" htmlFor="modal-giris-parola">
                Parola
              </label>
              <input
                id="modal-giris-parola"
                type="password"
                required
                value={girisParola}
                onChange={(e) => setGirisParola(e.target.value)}
                placeholder="••••••••"
                style={{ width: "100%", marginTop: 6 }}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={yukleniyor}
              style={{ width: "100%", justifyContent: "center", marginTop: 4 }}
            >
              {yukleniyor ? "Giriş yapılıyor..." : "Giriş Yap ve Devam Et →"}
            </button>

            <div className="between wrap" style={{ paddingTop: 4 }}>
              <span className="small muted">Henüz hesabın yok mu?</span>
              <button
                type="button"
                className="avatar-link"
                onClick={() => {
                  setMod("kayit");
                  setKayitAdim("bilgi");
                  setMesaj(null);
                }}
              >
                Hemen kayıt ol →
              </button>
            </div>

            <div className="small muted" style={{ paddingTop: 2 }}>
              Öğretmen misiniz? Yukarıdan{" "}
              <button
                type="button"
                className="avatar-link"
                onClick={() => {
                  setRol("ogretmen");
                  setMesaj(null);
                }}
              >
                Öğretmen Girişi
              </button>{" "}
              seçin.
            </div>
          </form>
        ) : kayitAdim === "bilgi" ? (
          <form onSubmit={kodGonder} className="stack" style={{ gap: 13 }}>
            <div className="kayit-foto-satir">
              <button
                type="button"
                className="kayit-foto-btn"
                onClick={() => fotoRef.current?.click()}
              >
                {foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={foto} alt="Önizleme" className="avatar-img" />
                ) : (
                  <span>📷</span>
                )}
              </button>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                  Profil Fotoğrafı (İsteğe Bağlı)
                </div>
                <div className="row" style={{ marginTop: 6, marginBottom: 0 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => fotoRef.current?.click()}
                  >
                    {foto ? "Değiştir" : "Fotoğraf Seç"}
                  </button>
                  {foto && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setFoto(undefined)}
                    >
                      Kaldır
                    </button>
                  )}
                </div>
              </div>
              <input
                ref={fotoRef}
                type="file"
                accept="image/*"
                onChange={fotoYukle}
                style={{ display: "none" }}
              />
            </div>

            <div className="g-2">
              <div>
                <label className="small muted" htmlFor="modal-kayit-ad">
                  İsim *
                </label>
                <input
                  id="modal-kayit-ad"
                  type="text"
                  required
                  value={ad}
                  onChange={(e) => setAd(e.target.value)}
                  placeholder="Adın"
                  style={{ width: "100%", marginTop: 6 }}
                />
              </div>
              <div>
                <label className="small muted" htmlFor="modal-kayit-soyad">
                  Soyisim *
                </label>
                <input
                  id="modal-kayit-soyad"
                  type="text"
                  required
                  value={soyad}
                  onChange={(e) => setSoyad(e.target.value)}
                  placeholder="Soyadın"
                  style={{ width: "100%", marginTop: 6 }}
                />
              </div>
            </div>

            <div>
              <label className="small muted" htmlFor="modal-kayit-eposta">
                E-posta Adresi (Mail) *
              </label>
              <input
                id="modal-kayit-eposta"
                type="email"
                required
                value={eposta}
                onChange={(e) => setEposta(e.target.value)}
                placeholder="ogrenci@okul.com"
                style={{ width: "100%", marginTop: 6 }}
              />
            </div>

            <div className="g-2">
              <div>
                <label className="small muted" htmlFor="modal-kayit-parola">
                  Parola (en az 6 karakter) *
                </label>
                <input
                  id="modal-kayit-parola"
                  type="password"
                  required
                  minLength={6}
                  value={parola}
                  onChange={(e) => setParola(e.target.value)}
                  placeholder="••••••"
                  style={{ width: "100%", marginTop: 6 }}
                />
              </div>
              <div>
                <label
                  className="small muted"
                  htmlFor="modal-kayit-parola-tekrar"
                >
                  Parola Tekrar *
                </label>
                <input
                  id="modal-kayit-parola-tekrar"
                  type="password"
                  required
                  minLength={6}
                  value={parolaTekrar}
                  onChange={(e) => setParolaTekrar(e.target.value)}
                  placeholder="••••••"
                  style={{ width: "100%", marginTop: 6 }}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={yukleniyor}
              style={{ width: "100%", justifyContent: "center", marginTop: 6 }}
            >
              {yukleniyor
                ? "Doğrulama Kodu Gönderiliyor..."
                : "E-postama Doğrulama Kodu Gönder →"}
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleKayitTamamla}
            className="stack"
            style={{ gap: 14 }}
          >
            <div className="otp-bilgi-kutu">
              <div style={{ fontWeight: 700, fontSize: 14 }}>
                ✉️ E-posta Doğrulama Kodu Gönderildi
              </div>
              <p className="small muted" style={{ marginTop: 4 }}>
                <strong>{eposta}</strong> adresine gönderilen 6 haneli doğrulama
                kodunu aşağıya girin.
              </p>
              {gonderilenKodBilgi && (
                <div className="otp-onizleme">
                  <span>Gelen Kutusu Doğrulama Kodunuz:</span>
                  <b>{gonderilenKodBilgi}</b>
                </div>
              )}
            </div>

            <div>
              <label className="small muted" htmlFor="modal-otp-input">
                6 Haneli Doğrulama Kodu *
              </label>
              <input
                id="modal-otp-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                autoFocus
                value={dogrulamaKodu}
                onChange={(e) =>
                  setDogrulamaKodu(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="000000"
                className="otp-input"
                style={{ width: "100%", marginTop: 6 }}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={yukleniyor || dogrulamaKodu.length !== 6}
              style={{ width: "100%", justifyContent: "center", marginTop: 4 }}
            >
              {yukleniyor
                ? "Doğrulanıyor ve Kaydediliyor..."
                : "Kodu Doğrula ve Kaydı Tamamla ✓"}
            </button>

            <div className="between wrap" style={{ paddingTop: 4 }}>
              <button
                type="button"
                className="avatar-link"
                onClick={() => {
                  setKayitAdim("bilgi");
                  setMesaj(null);
                }}
              >
                ← Bilgileri düzenle
              </button>
              <button
                type="button"
                className="avatar-link"
                onClick={() => kodGonder()}
              >
                Kodu tekrar gönder ↻
              </button>
            </div>
          </form>
        )}
        {mod === "kayit" && (
          <div
            className="small muted"
            style={{
              paddingTop: 12,
              marginTop: 14,
              borderTop: "1px solid var(--line)",
            }}
          >
            Öğretmen misiniz?{" "}
            <Link href="/ogretmen/giris/?mod=kayit" onClick={kapat}>
              Öğretmen kaydı oluştur →
            </Link>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
