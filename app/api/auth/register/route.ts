import { NextResponse } from "next/server";
import { oracleKullaniciKayitOl } from "@/lib/oracleServerDb";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sonuc = oracleKullaniciKayitOl(body);
    if (!sonuc.ok) {
      return NextResponse.json(
        { ok: false, mesaj: sonuc.mesaj },
        { status: 400 }
      );
    }
    return NextResponse.json({
      ok: true,
      mesaj: sonuc.mesaj,
      kullanici: sonuc.kullanici,
    });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Kayıt işlemi sırasında hata oluştu." },
      { status: 500 }
    );
  }
}
