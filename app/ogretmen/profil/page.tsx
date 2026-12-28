"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ogretmenCikisIstek, ogretmenOturumAl, type OgretmenProfili } from "@/lib/ogretmenApi";

export default function OgretmenProfilPage() {
  const router = useRouter();
  const [ogretmen, setOgretmen] = useState<OgretmenProfili | null>(null);
  const [ad, setAd] = useState("");
  const [soyad, setSoyad] = useState("");
  const [eposta, setEposta] = useState("");
  const [brans, setBrans] = useState("");
  const [okul, setOkul] = useState("");
  const [mesaj, setMesaj] = useState<string | null>(null);

  useEffect(() => {
    const o = ogretmenOturumAl()?.ogretmen || null;
    setOgretmen(o);
    if (o) {
      setAd(o.ad || ""); setSoyad(o.soyad || ""); setEposta(o.eposta || "");
      setBrans(o.brans || ""); setOkul(o.okul || "");
    }
  }, []);

  const kaydet = () => {
    try {
      const ham = localStorage.getItem("ega.lgs.ogretmen.oturum.v1");
      if (ham) {
        const parsed = JSON.parse(ham);
        parsed.ogretmen = { ...parsed.ogretmen, ad: ad.trim(), soyad: soyad.trim(), eposta: eposta.trim(), brans: brans.trim(), okul: okul.trim() };
        localStorage.setItem("ega.lgs.ogretmen.oturum.v1", JSON.stringify(parsed));
        setOgretmen(parsed.ogretmen);
        setMesaj("Profil bilgileri kaydedildi.");
        setTimeout(() => setMesaj(null), 2500);
      }
    } catch {
      setMesaj("Kaydedilemedi.");
    }
  };

  const cikis = async () => {
    await ogretmenCikisIstek();
    router.replace("/ogretmen/giris/");
  };

  const basHarf = (ogretmen?.ad || "Ö").slice(0, 1).toUpperCase();

  return (
    <div className="ogt-sayfa">
      <section className="ogt-baslik-alan">
        <div>
          <h1 className="h-sec ogt-h1">Profil</h1>
          <p className="lead">Hesap bilgilerini ve oturumunu buradan yönet.</p>
        </div>
      </section>

      {mesaj && <div className="auth-mesaj ok" role="status">{mesaj}</div>}

      <div className="profil-duzen">
        <aside className="panel panel-pad profil-sol">
          <div className="profil-kimlik">
            <div className="profil-avatar-buyuk"><span>{basHarf}</span></div>
            <div style={{ minWidth: 0 }}>
              <b className="profil-ad">{ad || ogretmen?.ad || "Öğretmen"} {soyad || ogretmen?.soyad || ""}</b>
              <div className="small muted" style={{ marginTop: 4, wordBreak: "break-word" }}>{eposta || ogretmen?.eposta || ""}</div>
            </div>
          </div>
          <div className="profil-mini">
            <div className="profil-mini-satir"><span>Branş</span><b>{brans || "—"}</b></div>
            <div className="profil-mini-satir"><span>Okul</span><b>{okul || "—"}</b></div>
          </div>
          <button type="button" className="btn" style={{ marginTop: 18, width: "100%" }} onClick={cikis}>Çıkış Yap</button>
        </aside>

        <main className="panel panel-pad profil-sag">
          <div className="stack" style={{ gap: 18 }}>
            <div>
              <h2 className="h-sec" style={{ fontSize: 28, marginTop: 0 }}>Hesap bilgileri</h2>
              <p className="small muted" style={{ marginTop: 6 }}>Bilgilerini güncelleyebilirsin.</p>
            </div>
            <div className="profil-form-grid">
              <label className="stack" style={{ gap: 6 }}><span className="small muted">Ad</span><input value={ad} onChange={(e)=>setAd(e.target.value)} /></label>
              <label className="stack" style={{ gap: 6 }}><span className="small muted">Soyad</span><input value={soyad} onChange={(e)=>setSoyad(e.target.value)} /></label>
              <label className="stack" style={{ gap: 6 }}><span className="small muted">E-posta</span><input value={eposta} onChange={(e)=>setEposta(e.target.value)} /></label>
              <label className="stack" style={{ gap: 6 }}><span className="small muted">Branş</span><input value={brans} onChange={(e)=>setBrans(e.target.value)} /></label>
              <label className="stack" style={{ gap: 6 }}><span className="small muted">Okul</span><input value={okul} onChange={(e)=>setOkul(e.target.value)} /></label>
            </div>
            <div className="row wrap">
              <button type="button" className="btn btn-primary" onClick={kaydet}>Bilgileri Kaydet</button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
