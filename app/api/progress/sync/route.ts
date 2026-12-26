import { NextResponse } from "next/server";
import { depoKaydet, depoOku, logOracleSql } from "@/lib/oracleServerDb";

interface OgrenciIlerleme {
  sorular?: Record<string, { dogru?: number; yanlis?: number; bos?: number; enSon?: number }>;
  gunluk?: Record<string, { cozulen?: number; dogru?: number; yanlis?: number }>;
  rozetler?: string[];
}

export async function POST(req: Request) {
  try {
    const istek = await req.json();
    const kid = istek.kullaniciId || istek.eposta || "yerel-ogrenci";
    const db = depoOku();

    const kullanici = db.egaKullanicilar.find(
      (k) =>
        k.kullaniciId === kid ||
        (istek.eposta &&
          k.eposta.toLowerCase() === String(istek.eposta).toLowerCase())
    );
    if (kullanici) {
      kullanici.ad = istek.ad || kullanici.ad;
      kullanici.soyad = istek.soyad ?? kullanici.soyad;
      if (istek.eposta) kullanici.eposta = istek.eposta;
      kullanici.fotoClob = istek.foto ?? kullanici.fotoClob;
      kullanici.hedefPuan = Math.min(500, Math.max(100, istek.hedefPuan || 450));
      kullanici.hedefGunlukSoru = Math.min(
        500,
        Math.max(1, istek.hedefGunlukSoru || 40)
      );
      kullanici.aktifGun = istek.aktifGun ?? kullanici.aktifGun;
      kullanici.seriUzunluk = istek.uzunluk || 0;
      kullanici.enUzunSeri = istek.enUzun || 0;

      // Öğretmen panelindeki öğrenci takibi için çözülen sorular, günlük
      // aktivite ve rozetler de veritabanına işlenir.
      const ilerleme: OgrenciIlerleme = istek;
      const sid = kullanici.kullaniciId;

      if (ilerleme.sorular && typeof ilerleme.sorular === "object") {
        const satirlar = Object.entries(ilerleme.sorular)
          .slice(0, 20000)
          .map(([soruId, s]) => ({
            kullaniciId: sid,
            soruId: String(soruId).slice(0, 160),
            dogruAdet: Math.max(0, Math.round(Number(s?.dogru) || 0)),
            yanlisAdet: Math.max(0, Math.round(Number(s?.yanlis) || 0)),
            bosAdet: Math.max(0, Math.round(Number(s?.bos) || 0)),
            sonCozumUnix: Math.max(0, Number(s?.enSon) || 0),
          }));
        db.egaCozulenSorular = db.egaCozulenSorular
          .filter((x) => x.kullaniciId !== sid)
          .concat(satirlar);
      }

      if (ilerleme.gunluk && typeof ilerleme.gunluk === "object") {
        const satirlar = Object.entries(ilerleme.gunluk)
          .slice(0, 2000)
          .map(([tarih, g]) => ({
            kullaniciId: sid,
            tarihStr: String(tarih).slice(0, 10),
            cozulenSoru: Math.max(0, Math.round(Number(g?.cozulen) || 0)),
            dogruSayisi: Math.max(0, Math.round(Number(g?.dogru) || 0)),
            yanlisSayisi: Math.max(0, Math.round(Number(g?.yanlis) || 0)),
          }));
        db.egaGunlukAktivite = db.egaGunlukAktivite
          .filter((x) => x.kullaniciId !== sid)
          .concat(satirlar);
      }

      if (Array.isArray(ilerleme.rozetler)) {
        const mevcut = new Set(
          db.egaKullaniciRozetleri
            .filter((x) => x.kullaniciId === sid)
            .map((x) => x.rozetKodu)
        );
        const simdi = new Date().toISOString();
        ilerleme.rozetler.forEach((kod) => {
          if (typeof kod === "string" && !mevcut.has(kod)) {
            db.egaKullaniciRozetleri.push({
              kullaniciId: sid,
              rozetKodu: kod.slice(0, 60),
              kazanilmaTarihi: simdi,
            });
          }
        });
      }
    }

    logOracleSql(
      "CALL PKG_EGA_LGS.SP_PROFIL_GUNCELLE(:p_kid, :p_ad, :p_soyad, :p_eposta, :p_foto, :p_hpuan, :p_hgunluk, :p_agun, :p_seri, :p_enseri);",
      { p_kid: kid, p_ad: istek.ad, p_hpuan: istek.hedefPuan }
    );
    logOracleSql(
      "MERGE INTO EGA_COZULEN_SORULAR / EGA_GUNLUK_AKTIVITE / EGA_KULLANICI_ROZETLERI USING :p_kullanici_id;",
      { p_kullanici_id: kullanici?.kullaniciId || kid }
    );

    depoKaydet(db);
    return NextResponse.json({
      ok: true,
      mesaj: "Oracle SQL senkronizasyonu tamamlandı.",
    });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Senkronizasyon hatası." },
      { status: 500 }
    );
  }
}
