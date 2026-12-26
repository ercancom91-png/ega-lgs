import { NextResponse } from "next/server";
import { ogretmenKayitOl } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sonuc = ogretmenKayitOl(body);
    if (!sonuc.ok) {
      return NextResponse.json({ ok: false, mesaj: sonuc.mesaj }, { status: 400 });
    }
    return NextResponse.json(sonuc);
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Öğretmen kaydı sırasında bir hata oluştu." },
      { status: 500 }
    );
  }
}
