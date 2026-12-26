import { NextResponse } from "next/server";
import { depoKaydet, depoOku, logOracleSql } from "@/lib/oracleServerDb";

export async function POST(req: Request) {
  try {
    const istek = await req.json();
    const db = depoOku();
    const id = istek.id || "DNM-" + Date.now();
    const kid = istek.kullaniciId || "yerel-ogrenci";

    db.egaDenemeSonuclari = db.egaDenemeSonuclari.filter(
      (d) => d.denemeSonucId !== id
    );
    db.egaDenemeSonuclari.unshift({
      denemeSonucId: id,
      kullaniciId: kid,
      denemeAd: istek.ad || "LGS Denemesi",
      denemeTur: istek.tur || "cikmis",
      toplamSoru: istek.toplamSoru || 90,
      dogruSayisi: istek.dogru || 0,
      yanlisSayisi: istek.yanlis || 0,
      bosSayisi: istek.bos || 0,
      netSayisi: istek.net || 0,
      lgsPuani: istek.puan || 0,
      sureSaniye: istek.sure || 0,
      derslerJson: istek.dersler,
      baslangicParam: istek.baslangic || null,
      cozulmeTarihi: istek.tarih || new Date().toISOString(),
    });

    logOracleSql(
      "CALL PKG_EGA_LGS.SP_DENEME_SONUC_KAYDET(:p_id, :p_kid, :p_ad, :p_tur, :p_toplam, :p_dogru, :p_yanlis, :p_bos, :p_net, :p_puan, :p_sure, :p_dersler, :p_baslangic);",
      { p_id: id, p_kid: kid, p_puan: istek.puan }
    );

    depoKaydet(db);
    return NextResponse.json({
      ok: true,
      mesaj: "Deneme sonucu EGA_DENEME_SONUCLARI tablosuna kaydedildi.",
    });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Deneme kaydedilemedi." },
      { status: 500 }
    );
  }
}
