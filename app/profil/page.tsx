"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  fotoDosyasiniIsle,
  hesapSil,
  kullaniciCikisYap,
  ozetHesapla,
  profilGuncelle,
  useVeri,
} from "@/lib/store";
import {
  aktifOturumAl,
  supabaseHesapGuncelle,
  supabaseHesapSil,
  supabaseParolaGuncelle,
} from "@/lib/supabase";

type Sekme = "profil" | "ayarlar" | "gizlilik";

export default function ProfilSayfasi() {
  const router = useRouter();
  const veri = useVeri();
  const ozet = ozetHesapla(veri);
  const fotoRef = useRef<HTMLInputElement | null>(null);

  const [sekme, setSekme] = useState<Sekme>("profil");
  const [oturum, setOturum] = useState(() => aktifOturumAl());

  const [ad, setAd] = useState("");
  const [soyad, setSoyad] = useState("");
  const [eposta, setEposta] = useState("");
  const [kullaniciAdi, setKullaniciAdi] = useState("");

  const [mevcutParola, setMevcutParola] = useState("");
  const [yeniParola, setYeniParola] = useState("");
  const [yeniParola2, setYeniParola2] = useState("");

  const [mesaj, setMesaj] = useState<{ tur: "ok" | "hata"; yazi: string } | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);

  const [silAcik, setSilAcik] = useState(false);
  const [silOnay, setSilOnay] = useState("");

  useEffect(() => {
    setOturum(aktifOturumAl());
    setAd(veri.profil.ad || "");
    setSoyad(veri.profil.soyad || "");
    setEposta(veri.profil.eposta || "");
    const e = (veri.profil.eposta || "").trim().toLowerCase();
    setKullaniciAdi(e.includes("@") ? e.split("@")[0] : e);
  }, [veri.profil.ad, veri.profil.soyad, veri.profil.eposta]);

  const tamAd = [veri.profil.ad || "Öğrenci", veri.profil.soyad].filter(Boolean).join(" ");
  const basHarf = (veri.profil.ad || "Ö").trim().slice(0, 1).toUpperCase();

  const bilgiMesaj = (tur: "ok" | "hata", yazi: string) => {
    setMesaj({ tur, yazi });
    setTimeout(() => setMesaj(null), 3500);
  };

  const fotoYukle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const dosya = e.target.files?.[0];
    if (!dosya) return;
    try {
      const uri = await fotoDosyasiniIsle(dosya);
      profilGuncelle({ foto: uri });
      bilgiMesaj("ok", "Profil fotoğrafın güncellendi.");
    } catch {
      bilgiMesaj("hata", "Fotoğraf yüklenemedi.");
    }
    e.target.value = "";
  };

  const kaydetProfil = async () => {
    setYukleniyor(true);
    const yeniEposta = eposta.trim().toLowerCase();
    const sonuc = await supabaseHesapGuncelle({
      ad: ad.trim() || "Öğrenci",
      soyad: soyad.trim(),
      eposta: yeniEposta,
    });
    profilGuncelle({
      ad: ad.trim() || "Öğrenci",
      soyad: soyad.trim(),
      eposta: yeniEposta,
    });
    setYukleniyor(false);
    if (!sonuc.ok) {
      bilgiMesaj("hata", sonuc.mesaj);
      return;
    }
    setOturum(aktifOturumAl());
    bilgiMesaj("ok", "Profil bilgilerin kaydedildi.");
  };

  const sifreDegistir = async () => {
    if (!mevcutParola || !yeniParola) {
      bilgiMesaj("hata", "Mevcut parolanı ve yeni parolanı gir.");
      return;
    }
    if (yeniParola.length < 6) {
      bilgiMesaj("hata", "Yeni parola en az 6 karakter olmalı.");
      return;
    }
    if (yeniParola !== yeniParola2) {
      bilgiMesaj("hata", "Yeni parolalar eşleşmiyor.");
      return;
    }
    setYukleniyor(true);
    const hedefEposta = (oturum?.eposta || veri.profil.eposta || "").trim().toLowerCase();
    const sonuc = await supabaseParolaGuncelle(hedefEposta, mevcutParola, yeniParola);
    setYukleniyor(false);
    if (!sonuc.ok) {
      bilgiMesaj("hata", sonuc.mesaj);
      return;
    }
    setMevcutParola("");
    setYeniParola("");
    setYeniParola2("");
    bilgiMesaj("ok", "Parolan güncellendi.");
  };

  const cikisYap = async () => {
    await kullaniciCikisYap();
    router.push("/");
  };

  const hesabiSil = async () => {
    if (silOnay.trim() !== "HESABIMI SİL") return;
    setYukleniyor(true);
    await supabaseHesapSil();
    await hesapSil();
    setYukleniyor(false);
    router.push("/");
  };

  return (
    <div className="profil-sayfa">
      <div className="arka-vektorler" aria-hidden="true">
        <span className="av av-a">∑</span>
        <span className="av av-b">π</span>
        <span className="av av-c">⚛</span>
        <span className="av av-d">△</span>
        <span className="av av-e">∞</span>
        <span className="av av-f">✎</span>
      </div>

      <section className="profil-ust">
        <p className="eyebrow">HESAP</p>
        <h1 className="h-sec" style={{ margin: "10px 0 6px" }}>Profil</h1>
        <p className="lead">Hesap bilgilerini ve gizlilik ayarlarını buradan yönet.</p>
      </section>

      <div className="profil-duzen">
        <aside className="profil-sol panel panel-pad">
          <div className="profil-kimlik">
            <button
              type="button"
              className="profil-avatar-buyuk"
              onClick={() => fotoRef.current?.click()}
              title="Fotoğrafı değiştir"
            >
              {veri.profil.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={veri.profil.foto} alt={tamAd} className="avatar-img" />
              ) : (
                <span>{basHarf}</span>
              )}
            </button>
            <input ref={fotoRef} type="file" accept="image/*" hidden onChange={fotoYukle} />
            <div style={{ minWidth: 0 }}>
              <b className="profil-ad">{tamAd}</b>
              <div className="small muted" style={{ marginTop: 4, wordBreak: "break-word" }}>
                {veri.profil.eposta || "E-posta eklenmedi"}
              </div>
            </div>
          </div>

          <nav className="profil-sekmeler" aria-label="Profil sekmeleri">
            {([
              ["profil", "Profil"],
              ["ayarlar", "Ayarlar"],
              ["gizlilik", "Gizlilik"],
            ] as [Sekme, string][]).map(([id, etiket]) => (
              <button
                key={id}
                type="button"
                className={`profil-sekme ${sekme === id ? "on" : ""}`}
                onClick={() => { setSekme(id); setMesaj(null); setSilAcik(false); setSilOnay(""); }}
              >
                {etiket}
              </button>
            ))}
          </nav>

          <div className="profil-mini">
            <div className="profil-mini-satir"><span>Çözülen soru</span><b>{ozet.toplamSoru}</b></div>
            <div className="profil-mini-satir"><span>Doğruluk</span><b>%{ozet.dogruYuzde}</b></div>
            <div className="profil-mini-satir"><span>Net</span><b>{ozet.net}</b></div>
          </div>
        </aside>

        <main className="profil-sag panel panel-pad">
          {mesaj && <div className={`auth-mesaj ${mesaj.tur === "ok" ? "ok" : "hata"}`} style={{ marginBottom: 16 }}>{mesaj.yazi}</div>}

          {sekme === "profil" && (
            <div className="stack" style={{ gap: 18 }}>
              <div>
                <p className="eyebrow">PROFİL BİLGİLERİ</p>
                <h2 className="h-sec" style={{ fontSize: 28, marginTop: 10 }}>Hesap bilgilerin</h2>
              </div>
              <div className="profil-form-grid">
                <label className="stack" style={{ gap: 6 }}>
                  <span className="small muted">Ad</span>
                  <input value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Adın" />
                </label>
                <label className="stack" style={{ gap: 6 }}>
                  <span className="small muted">Soyad</span>
                  <input value={soyad} onChange={(e) => setSoyad(e.target.value)} placeholder="Soyadın" />
                </label>
                <label className="stack" style={{ gap: 6 }}>
                  <span className="small muted">E-posta</span>
                  <input type="email" value={eposta} onChange={(e) => { setEposta(e.target.value); const v = e.target.value.trim().toLowerCase(); setKullaniciAdi(v.includes("@") ? v.split("@")[0] : v); }} placeholder="ornek@posta.com" />
                </label>
                <label className="stack" style={{ gap: 6 }}>
                  <span className="small muted">Kullanıcı adı</span>
                  <input value={kullaniciAdi} readOnly placeholder="eposta öncesi" style={{ opacity: 0.8 }} />
                </label>
              </div>
              <div className="row wrap">
                <button type="button" className="btn btn-primary" onClick={kaydetProfil} disabled={yukleniyor}>
                  {yukleniyor ? "Kaydediliyor..." : "Bilgileri Kaydet"}
                </button>
                <button type="button" className="btn" onClick={() => fotoRef.current?.click()}>Fotoğrafı Değiştir</button>
              </div>
            </div>
          )}

          {sekme === "ayarlar" && (
            <div className="stack" style={{ gap: 18 }}>
              <div>
                <p className="eyebrow">AYARLAR</p>
                <h2 className="h-sec" style={{ fontSize: 28, marginTop: 10 }}>Parola ve hesap ayarları</h2>
              </div>

              <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                <p className="eyebrow">ŞİFRE DEĞİŞTİR</p>
                <div className="stack" style={{ gap: 12, marginTop: 14, maxWidth: 520 }}>
                  <label className="stack" style={{ gap: 6 }}>
                    <span className="small muted">Mevcut parola</span>
                    <input type="password" value={mevcutParola} onChange={(e) => setMevcutParola(e.target.value)} placeholder="Mevcut parolan" />
                  </label>
                  <label className="stack" style={{ gap: 6 }}>
                    <span className="small muted">Yeni parola</span>
                    <input type="password" value={yeniParola} onChange={(e) => setYeniParola(e.target.value)} placeholder="En az 6 karakter" />
                  </label>
                  <label className="stack" style={{ gap: 6 }}>
                    <span className="small muted">Yeni parola (tekrar)</span>
                    <input type="password" value={yeniParola2} onChange={(e) => setYeniParola2(e.target.value)} placeholder="Yeni parolayı tekrar yaz" />
                  </label>
                  <div>
                    <button type="button" className="btn btn-primary" onClick={sifreDegistir} disabled={yukleniyor}>
                      {yukleniyor ? "Güncelleniyor..." : "Parolayı Güncelle"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                <p className="eyebrow">HESAP</p>
                <p className="small muted" style={{ marginTop: 10, lineHeight: 1.7 }}>
                  E-posta ve kullanıcı adı bilgilerini <b>Profil</b> sekmesinden güncelleyebilirsin.
                </p>
                <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => setSekme("profil")}>Profil sekmesine git</button>
              </div>
            </div>
          )}

          {sekme === "gizlilik" && (
            <div className="stack" style={{ gap: 18 }}>
              <div>
                <p className="eyebrow">GİZLİLİK</p>
                <h2 className="h-sec" style={{ fontSize: 28, marginTop: 10 }}>Oturum ve hesap</h2>
              </div>

              <div className="panel panel-pad" style={{ background: "var(--panel-2)" }}>
                <p className="eyebrow">ÇIKIŞ YAP</p>
                <p className="small muted" style={{ marginTop: 10, lineHeight: 1.7 }}>Bu cihazdaki oturumunu kapatırsın.</p>
                <button type="button" className="btn" style={{ marginTop: 12 }} onClick={cikisYap}>Çıkış Yap</button>
              </div>

              <div className="panel panel-pad" style={{ background: "var(--panel-2)", borderColor: "rgba(255,90,90,.25)" }}>
                <p className="eyebrow">HESABI SİL</p>
                <p className="small muted" style={{ marginTop: 10, lineHeight: 1.7 }}>
                  Hesabını ve bu cihazdaki verilerini kalıcı olarak silersin. Bu işlem geri alınamaz.
                </p>
                {!silAcik ? (
                  <button type="button" className="btn btn-red" style={{ marginTop: 12 }} onClick={() => setSilAcik(true)}>Hesabımı Sil</button>
                ) : (
                  <div className="stack" style={{ gap: 10, marginTop: 14, maxWidth: 520 }}>
                    <div className="auth-mesaj hata" role="alert">
                      Onay için aşağıya <b>HESABIMI SİL</b> yaz.
                    </div>
                    <input
                      value={silOnay}
                      onChange={(e) => setSilOnay(e.target.value)}
                      placeholder="HESABIMI SİL"
                      aria-label="Hesap silme onayı"
                    />
                    <div className="row wrap">
                      <button
                        type="button"
                        className="btn btn-red"
                        disabled={silOnay.trim() !== "HESABIMI SİL" || yukleniyor}
                        onClick={hesabiSil}
                      >
                        Hesabı Kalıcı Olarak Sil
                      </button>
                      <button type="button" className="btn" onClick={() => { setSilAcik(false); setSilOnay(""); }}>Vazgeç</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
