import Link from "next/link";
import RastgeleButon from "@/components/RastgeleButon";
import { DERS_BILGI } from "@/lib/dersler";
import { DERS_KONU_KATALOGU, konuTestleriniOlustur } from "@/lib/konuKartlari";
import { BANK, filtrele, konular } from "@/lib/questions";
import { DERS_ADI } from "@/lib/types";

export const metadata = { title: "Dersler · EGA" };

export default function DerslerSayfasi() {
  return (
    <>
      <section style={{ padding: "46px 0 26px" }}>
        <h1 className="h-sec" style={{ margin: "0 0 12px" }}>
          Dersler
        </h1>
        <p className="lead">
          LGS&apos;deki altı dersin tamamı. Bir dersi seçerek konulara ve her
          konu için hazırlanan 20&apos;şer soruluk testlere ulaşabilirsin.
        </p>
      </section>

      <div className="grid g-3">
        {DERS_BILGI.map((d) => {
          const sayi = BANK.filter((s) => s.ders === d.ders).length;
          const dersKonulari = konular(d.ders);
          const konuSayisi = dersKonulari.length;
          const katalog = DERS_KONU_KATALOGU[d.ders] || [];
          const toplamTest = dersKonulari.reduce((acc, k) => {
            const sList = filtrele({ ders: d.ders, konu: k });
            return acc + konuTestleriniOlustur(d.ders, k, sList, 20).length;
          }, 0);

          return (
            <Link
              key={d.slug}
              href={`/dersler/${d.slug}/`}
              className="ders-card"
            >
              <div className="d-ico">{d.ikon}</div>
              <h3>{DERS_ADI[d.ders]}</h3>
              <p>{d.aciklama}</p>
              <div className="d-stat" style={{ marginBottom: 10 }}>
                <span className="pill">{konuSayisi} konu</span>
                <span className="pill green">{toplamTest} test</span>
                <span className="pill red">{sayi} soru</span>
                <span className="pill blue">{d.oturum}</span>
              </div>
              <div className="ders-konu-onizleme">
                {katalog.slice(0, 3).map((km) => (
                  <span key={km.ad} className="ders-konu-etiket">
                    {km.ikon} {km.ad}
                  </span>
                ))}
                {katalog.length > 3 && (
                  <span className="ders-konu-etiket daha">
                    +{katalog.length - 3} konu
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>

      <div className="panel panel-pad" style={{ marginTop: 26 }}>
        <p
          className="small muted"
          style={{
            margin: "0 0 16px",
            maxWidth: "62ch",
            lineHeight: 1.75,
          }}
        >
          Hangi ders olduğunu bilmiyor musun? Havuzun tamamından rastgele soru
          üret.
        </p>
        <RastgeleButon className="btn btn-primary">
          Rastgele soru üret
        </RastgeleButon>
      </div>
    </>
  );
}
