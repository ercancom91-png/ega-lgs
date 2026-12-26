import { NextResponse } from "next/server";
import {
  siniflariGetir,
  sinifGuncelle,
  sinifOlustur,
  sinifSil,
} from "@/lib/ogretmenDb";
import {
  OTURUM_YOK,
  ogretmenDogrula,
} from "@/lib/ogretmenApiYardimci";

export const dynamic = "force-dynamic";

function yetkisiz() {
  return NextResponse.json(OTURUM_YOK, { status: 401 });
}

export async function GET(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  return NextResponse.json({
    ok: true,
    siniflar: siniflariGetir(oturum.ogretmenId),
  });
}

export async function POST(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  try {
    const body = await req.json();
    const sonuc = sinifOlustur(oturum.ogretmenId, body);
    return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Sınıf oluşturulamadı." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  try {
    const body = await req.json();
    const sonuc = sinifGuncelle(oturum.ogretmenId, body);
    return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Sınıf güncellenemedi." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  const id = new URL(req.url).searchParams.get("id") || "";
  const sonuc = sinifSil(oturum.ogretmenId, id);
  return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
}
