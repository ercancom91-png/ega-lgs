import { NextResponse } from "next/server";
import {
  ogretmenDogrula,
  OTURUM_YOK,
} from "@/lib/ogretmenApiYardimci";
import { sinifaOgrenciEkle, siniftanOgrenciCikar } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

function yetkisiz() {
  return NextResponse.json(OTURUM_YOK, { status: 401 });
}

export async function POST(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  try {
    const body = await req.json();
    const sonuc = sinifaOgrenciEkle(oturum.ogretmenId, body);
    return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Öğrenci eklenemedi." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  try {
    const body = await req.json();
    const sonuc = siniftanOgrenciCikar(oturum.ogretmenId, body);
    return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Öğrenci çıkarılamadı." },
      { status: 500 }
    );
  }
}
