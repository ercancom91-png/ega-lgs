import Link from "next/link";

const OZELLIKLER = [
  { ikon: "◉", baslik: "Sınıf ve öğrenci yönetimi", metin: "Sınıflar oluştur, katılım kodu paylaş, öğrencileri tek yerden takip et." },
  { ikon: "▣", baslik: "Ödev ve sınav atama", metin: "Sınıfa veya seçili öğrencilere ödev/sınav ata, teslimleri izle." },
  { ikon: "▦", baslik: "Detaylı analiz", metin: "Öğrenci bazlı başarı, net, eksik konu ve ilerleme grafiklerini gör." },
  { ikon: "◈", baslik: "Aksiyon önerileri", metin: "Düşük performansa göre ödev öner, eksik konuları hedefle." },
];

const ADIMLAR = [
  { no: "1", baslik: "Sınıfını kur", metin: "Sınıf oluştur, katılım kodunu öğrencilerinle paylaş." },
  { no: "2", baslik: "Ödev ver", metin: "Hazır sorulardan veya kendi sorularından ödev/sınav oluştur." },
  { no: "3", baslik: "Takip et", metin: "Sonuçları, eksikleri ve gelişimi canlı olarak izle." },
];

export default function OgretmenTanitimPage() {
  return (
    <div className="tanitim-sayfa" style={{ padding: "28px clamp(16px,4vw,56px) 48px" }}>
      <div className="arka-vektorler" aria-hidden="true">
        <span className="av av-a">∑</span>
        <span className="av av-b">π</span>
        <span className="av av-c">⚛</span>
        <span className="av av-d">△</span>
        <span className="av av-f">✎</span>
      </div>

      <header className="ogt-ust" style={{ position: "relative", marginBottom: 10, background: "transparent", border: 0, padding: 0 }}>
        <div className="ogt-ust-in" style={{ padding: 0, maxWidth: 1200, margin: "0 auto" }}>
          <Link href="/" className="ogt-marka" title="Ana sayfa">
            <span className="ogt-marka-kare">E</span>
            <span className="ogt-marka-yazi">
              <strong>EGA</strong>
              <em>ÖĞRETMEN PANELİ</em>
            </span>
          </Link>
          <div className="row wrap" style={{ marginLeft: "auto" }}>
            <Link href="/" className="btn btn-ghost btn-sm">Ana Sayfa</Link>
            <Link href="/ogretmen/giris/" className="btn btn-primary btn-sm">Giriş Yap</Link>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1200, margin: "0 auto", position: "relative", zIndex: 1 }}>
        <section className="tanitim-hero" style={{ paddingTop: 18 }}>
          <div className="tanitim-hero-ic">
            <h1 className="h-hero" style={{ marginTop: 0 }}>
              Sınıfını yönet.
              <br />
              <span className="red">Gelişimi gör.</span>
            </h1>
            <p className="lead" style={{ marginTop: 20, maxWidth: 700 }}>
              EGA Öğretmen Paneli; ödev atama, öğrenci takibi, performans analizi ve eksik konu önerilerini tek ekranda toplar.
            </p>
            <div className="row wrap" style={{ marginTop: 28 }}>
              <Link href="/ogretmen/giris/" className="btn btn-primary btn-lg">Panele Giriş Yap →</Link>
              <Link href="/ogretmen/giris/?mod=kayit" className="btn btn-ghost btn-lg">Öğretmen Kaydı</Link>
            </div>
          </div>

          <div className="tanitim-hero-kartlar">
            <div className="tanitim-mini-kart"><b>Anlık</b><span>Öğrenci ilerleme takibi</span></div>
            <div className="tanitim-mini-kart"><b>Kolay</b><span>Ödev ve sınav oluşturma</span></div>
            <div className="tanitim-mini-kart"><b>Net</b><span>Eksik konu ve öneriler</span></div>
          </div>
        </section>

        <section className="tanitim-ozellikler">
          <div className="tanitim-bolum-baslik">
            <h2 className="h-sec" style={{ marginTop: 10 }}>Öğretmen panelinde neler var?</h2>
          </div>
          <div className="grid g-4">
            {OZELLIKLER.map((o) => (
              <div key={o.baslik} className="panel panel-pad tanitim-ozellik hover-card" tabIndex={0}>
                <div className="tanitim-ozellik-ikon">{o.ikon}</div>
                <h3>{o.baslik}</h3>
                <p className="small muted hover-card-aciklama" style={{ lineHeight: 1.75 }}>{o.metin}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="tanitim-ozellikler">
          <div className="tanitim-bolum-baslik">
            <h2 className="h-sec" style={{ marginTop: 10 }}>Nasıl çalışır?</h2>
          </div>
          <div className="grid g-3">
            {ADIMLAR.map((a) => (
              <div key={a.no} className="panel panel-pad tanitim-ozellik hover-card" tabIndex={0}>
                <div className="tanitim-ozellik-ikon" style={{ color: "var(--acc)", fontFamily: "var(--font-display)", fontWeight: 800 }}>{a.no}</div>
                <h3>{a.baslik}</h3>
                <p className="small muted hover-card-aciklama" style={{ lineHeight: 1.75 }}>{a.metin}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="panel panel-pad" style={{ marginTop: 34, display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <div>
            <h2 className="h-sec" style={{ fontSize: 30 }}>Sınıfını EGA ile yönet.</h2>
            <p className="small muted" style={{ marginTop: 8 }}>Ücretsiz oluştur, öğrencilerini ekle, ilk ödevini ata.</p>
          </div>
          <Link href="/ogretmen/giris/" className="btn btn-primary btn-lg">Öğretmen Girişi →</Link>
        </section>
      </main>
    </div>
  );
}
