import { NextResponse } from "next/server";
import { oracleDogrulamaKoduGonder } from "@/lib/oracleServerDb";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sonuc = oracleDogrulamaKoduGonder(body);
    if (!sonuc.ok) {
      return NextResponse.json(
        { ok: false, mesaj: sonuc.mesaj },
        { status: 400 }
      );
    }
    return NextResponse.json({
      ok: true,
      mesaj: sonuc.mesaj,
      kod: sonuc.kod,
      smtpGonderildi: sonuc.smtpGonderildi,
    });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Doğrulama kodu gönderilirken hata oluştu." },
      { status: 500 }
    );
  }
}
