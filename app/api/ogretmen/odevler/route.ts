import { NextResponse } from "next/server";
import { ogretmenDogrula, OTURUM_YOK } from "@/lib/ogretmenApiYardimci";
import {
  odevDurumGuncelle,
  odevGetir,
  odevKaydet,
  odevleriGetir,
  odevSil,
} from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

function yetkisiz() {
  return NextResponse.json(OTURUM_YOK, { status: 401 });
}

export async function GET(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const odev = odevGetir(oturum.ogretmenId, id);
    if (!odev) {
      return NextResponse.json(
        { ok: false, mesaj: "Ödev bulunamadı." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, odev });
  }
  return NextResponse.json({
    ok: true,
    odevler: odevleriGetir(oturum.ogretmenId),
  });
}

export async function POST(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  try {
    const body = await req.json();
    const sonuc = odevKaydet(oturum.ogretmenId, body);
    return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Ödev kaydedilirken bir hata oluştu." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  try {
    const body = await req.json();
    const sonuc = odevDurumGuncelle(oturum.ogretmenId, body);
    return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Ödev durumu güncellenemedi." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) return yetkisiz();
  const id = new URL(req.url).searchParams.get("id") || "";
  const sonuc = odevSil(oturum.ogretmenId, id);
  return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
}
