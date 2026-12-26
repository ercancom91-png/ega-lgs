import { NextResponse } from "next/server";
import { depoOku } from "@/lib/oracleServerDb";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = depoOku();
  return NextResponse.json({
    ok: true,
    tabloIstatistikleri: {
      EGA_KULLANICILAR: db.egaKullanicilar.length,
      EGA_OTURUMLAR: db.egaOturumlar.length,
      EGA_COZULEN_SORULAR: db.egaCozulenSorular.length,
      EGA_GUNLUK_AKTIVITE: db.egaGunlukAktivite.length,
      EGA_DENEME_SONUCLARI: db.egaDenemeSonuclari.length,
      EGA_KULLANICI_ROZETLERI: db.egaKullaniciRozetleri.length,
      EGA_DOGRULAMA_KODLARI: db.egaDogrulamaKodlari.length,
      EGA_OGRETMENLER: db.egaOgretmenler.length,
      EGA_OGRETMEN_OTURUMLAR: db.egaOgretmenOturumlar.length,
      EGA_SINIFLAR: db.egaSiniflar.length,
      EGA_SINIF_OGRENCILER: db.egaSinifOgrenciler.length,
      EGA_ODEVLER: db.egaOdevler.length,
      EGA_ODEV_ATAMALARI: db.egaOdevAtamalari.length,
    },
  });
}
