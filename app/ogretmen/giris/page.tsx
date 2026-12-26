"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ogretmenGirisIstek,
  ogretmenKayitIstek,
  ogretmenOturumAl,
} from "@/lib/ogretmenApi";

const BRANSLAR = [
  "Sınıf Öğretmeni",
  "Türkçe",
  "Matematik",
  "Fen Bilimleri",
  "T.C. İnkılap Tarihi ve Atatürkçülük",
  "İngilizce",
  "Din Kültürü ve Ahlak Bilgisi",
  "Rehberlik",
  "Diğer",
];

export default function OgretmenGirisSayfasi() {
  const router = useRouter();
  const [mod, setMod] = useState<"giris" | "kayit">("giris");
  const [hazir, setHazir] = useState(false);

  const [eposta, setEposta] = useState("");
  const [parola, setParola] = useState("");

  const [ad, setAd] = useState("");
  const [soyad, setSoyad] = useState("");
  const [brans, setBrans] = useState(BRANSLAR[0]);
  const [okul, setOkul] = useState("");
  const [kayitEposta, setKayitEposta] = useState("");
  const [kayitParola, setKayitParola] = useState("");
  const [parolaTekrar, setParolaTekrar] = useState("");

  const [yukleniyor, setYukleniyor] = useState(false);
  const [mesaj, setMesaj] = useState<{ tur: "ok" | "hata"; yazi: string } | null>(
    null
  );

  useEffect(() => {
    if (ogretmenOturumAl()) {
      router.replace("/ogretmen/");
      return;
    }
    setHazir(true);
    const p = new URLSearchParams(window.location.search);
    if (p.get("mod") === "kayit") setMod("kayit");
  }, [router]);

  const modDegistir = (yeni: "giris" | "kayit") => {
    setMod(yeni);
    setMesaj(null);
  };

  const girisYap = async (e: React.FormEvent) => {
    e.preventDefault();
    setMesaj(null);
    if (!eposta.trim() || !parola.trim()) {
      setMesaj({ tur: "hata", yazi: "Kullanıcı adı (veya e-posta) ve parola alanlarını doldurun." });
      return;
    }
    setYukleniyor(true);
    const yanit = await ogretmenGirisIstek(eposta, parola);
    setYukleniyor(false);
    if (!yanit.ok) {
      setMesaj({ tur: "hata", yazi: yanit.mesaj || "Giriş yapılamadı." });
      return;
    }
    setMesaj({ tur: "ok", yazi: yanit.mesaj || "Giriş başarılı." });
    router.push("/ogretmen/");
  };

  const kayitOl = async (e: React.FormEvent) => {
    e.preventDefault();
    setMesaj(null);
    if (ad.trim().length < 2) {
      setMesaj({ tur: "hata", yazi: "Lütfen adınızı girin." });
      return;
    }
    if (soyad.trim().length < 2) {
      setMesaj({ tur: "hata", yazi: "Lütfen soyadınızı girin." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(kayitEposta.trim())) {
      setMesaj({ tur: "hata", yazi: "Lütfen geçerli bir e-posta adresi girin." });
      return;
    }
    if (kayitParola.trim().length < 6) {
      setMesaj({ tur: "hata", yazi: "Parola en az 6 karakter olmalıdır." });
      return;
    }
    if (kayitParola !== parolaTekrar) {
      setMesaj({ tur: "hata", yazi: "Girdiğiniz parolalar birbiriyle eşleşmiyor." });
      return;
    }
    setYukleniyor(true);
    const yanit = await ogretmenKayitIstek({
      ad: ad.trim(),
      soyad: soyad.trim(),
      eposta: kayitEposta.trim(),
      parola: kayitParola.trim(),
      brans,
      okul: okul.trim(),
    });
    setYukleniyor(false);
    if (!yanit.ok) {
      setMesaj({ tur: "hata", yazi: yanit.mesaj || "Kayıt oluşturulamadı." });
      return;
    }
    setMesaj({ tur: "ok", yazi: yanit.mesaj || "Kayıt başarılı." });
    router.push("/ogretmen/");
  };

  if (!hazir) {
    return (
      <div className="ogt-yukleniyor">
        <span className="ogt-yukleniyor-kare">E</span>
        <p>Yükleniyor…</p>
      </div>
    );
  }

  return (
    <div className="ogt-giris-sayfa">
      <header className="ogt-giris-ust">
        <Link href="/" className="ogt-marka" title="Ana sayfa">
          <span className="ogt-marka-kare">E</span>
          <span className="ogt-marka-yazi">
            <strong>EGA</strong>
            <em>ÖĞRETMEN PANELİ</em>
          </span>
        </Link>
        <Link href="/giris/" className="ogt-site-link">
          ← Öğrenci girişine dön
        </Link>
      </header>

      <div className="ogt-giris-grid">
        <section className="ogt-giris-tanitim">
          <span className="eyebrow">EGA · EĞİTİMCİLER İÇİN</span>
          <h1 className="ogt-giris-baslik">
            Sınıfını yönet.
            <br />
            Ödevini <span className="acc">oluştur.</span>
            <br />
            Öğrencini <span className="out">takip et.</span>
          </h1>
          <p className="lead">
            EGA Öğretmen Paneli; sınıf ve grup oluşturma, öğrenci takibi, ödev /
            etkinlik / deneme sınavı hazırlama ve zengin soru editörünü tek
            ekranda toplar.
          </p>

          <div className="ogt-ozellik-liste">
            <div className="ogt-ozellik">
              <span className="ogt-ozellik-ikon">👥</span>
              <div>
                <b>Öğrenci Takibi</b>
                <p>
                  Sınıflarındaki her öğrencinin çözdüğü soru, doğru–yanlış, net,
                  deneme puanı ve ödev tamamlama durumunu tek tabloda gör.
                </p>
              </div>
            </div>
            <div className="ogt-ozellik">
              <span className="ogt-ozellik-ikon">🏫</span>
              <div>
                <b>Sınıflar & Gruplar</b>
                <p>
                  Katılım koduyla anında grup kur; öğrenciler kodu girerek sınıfa
                  katılsın ya da e-posta ile ekle.
                </p>
              </div>
            </div>
            <div className="ogt-ozellik">
              <span className="ogt-ozellik-ikon">✍️</span>
              <div>
                <b>Zengin Soru Oluşturucu</b>
                <p>
                  Çoktan seçmeli, doğru–yanlış, boşluk doldurma, eşleştirme ve
                  kısa cevap; yazı tipi, madde listesi, tablo ve görsel desteğiyle.
                </p>
              </div>
            </div>
          </div>

          <div className="ogt-giris-not">
            <b>Önemli:</b> Öğretmen hesapları öğrenci hesaplarından tamamen
            ayrıdır. Öğretmen hesabıyla öğrenci girişi yapılamaz; öğrenci hesabı
            da öğretmen girişinde kullanılamaz.
          </div>
        </section>

        <section className="panel panel-pad ogt-giris-kart">
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mod === "giris" ? "on" : ""}`}
              onClick={() => modDegistir("giris")}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              className={`auth-tab ${mod === "kayit" ? "on" : ""}`}
              onClick={() => modDegistir("kayit")}
            >
              Kayıt Ol
            </button>
          </div>

          {mesaj && (
            <div className={`auth-mesaj ${mesaj.tur}`} role="alert">
              {mesaj.yazi}
            </div>
          )}

          {mod === "giris" ? (
            <form onSubmit={girisYap} className="ogt-form" noValidate>
              <div className="form-alan">
                <label htmlFor="ogt-giris-eposta">Kullanıcı Adı veya E-posta</label>
                <input
                  id="ogt-giris-eposta"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="ogretmen.adi veya ogretmen@okul.com"
                  value={eposta}
                  onChange={(e) => setEposta(e.target.value)}
                />
              </div>
              <div className="form-alan">
                <label htmlFor="ogt-giris-parola">Parola</label>
                <input
                  id="ogt-giris-parola"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={parola}
                  onChange={(e) => setParola(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary btn-lg ogt-form-buton"
                disabled={yukleniyor}
              >
                {yukleniyor ? "Giriş yapılıyor…" : "Öğretmen Girişi Yap →"}
              </button>
              <p className="small muted ogt-form-alt">
                Hesabın yok mu?{" "}
                <button
                  type="button"
                  className="ogt-link-btn"
                  onClick={() => modDegistir("kayit")}
                >
                  Öğretmen kaydı oluştur
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={kayitOl} className="ogt-form" noValidate>
              <div className="ogt-form-iki">
                <div className="form-alan">
                  <label htmlFor="ogt-kayit-ad">Ad</label>
                  <input
                    id="ogt-kayit-ad"
                    type="text"
                    autoComplete="given-name"
                    placeholder="Ayşe"
                    value={ad}
                    onChange={(e) => setAd(e.target.value)}
                  />
                </div>
                <div className="form-alan">
                  <label htmlFor="ogt-kayit-soyad">Soyad</label>
                  <input
                    id="ogt-kayit-soyad"
                    type="text"
                    autoComplete="family-name"
                    placeholder="Yılmaz"
                    value={soyad}
                    onChange={(e) => setSoyad(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-alan">
                <label htmlFor="ogt-kayit-eposta">E-posta</label>
                <input
                  id="ogt-kayit-eposta"
                  type="email"
                  autoComplete="email"
                  placeholder="ayse.yilmaz@okul.com"
                  value={kayitEposta}
                  onChange={(e) => setKayitEposta(e.target.value)}
                />
              </div>
              <div className="ogt-form-iki">
                <div className="form-alan">
                  <label htmlFor="ogt-kayit-brans">Branş</label>
                  <select
                    id="ogt-kayit-brans"
                    value={brans}
                    onChange={(e) => setBrans(e.target.value)}
                  >
                    {BRANSLAR.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-alan">
                  <label htmlFor="ogt-kayit-okul">Okul (isteğe bağlı)</label>
                  <input
                    id="ogt-kayit-okul"
                    type="text"
                    placeholder="Atatürk Ortaokulu"
                    value={okul}
                    onChange={(e) => setOkul(e.target.value)}
                  />
                </div>
              </div>
              <div className="ogt-form-iki">
                <div className="form-alan">
                  <label htmlFor="ogt-kayit-parola">Parola</label>
                  <input
                    id="ogt-kayit-parola"
                    type="password"
                    autoComplete="new-password"
                    placeholder="En az 6 karakter"
                    value={kayitParola}
                    onChange={(e) => setKayitParola(e.target.value)}
                  />
                </div>
                <div className="form-alan">
                  <label htmlFor="ogt-kayit-parola2">Parola (tekrar)</label>
                  <input
                    id="ogt-kayit-parola2"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Parolayı tekrar yaz"
                    value={parolaTekrar}
                    onChange={(e) => setParolaTekrar(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="btn btn-primary btn-lg ogt-form-buton"
                disabled={yukleniyor}
              >
                {yukleniyor ? "Hesap oluşturuluyor…" : "Öğretmen Hesabı Oluştur →"}
              </button>
              <p className="small muted ogt-form-alt">
                Zaten hesabın var mı?{" "}
                <button
                  type="button"
                  className="ogt-link-btn"
                  onClick={() => modDegistir("giris")}
                >
                  Giriş yap
                </button>
              </p>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
