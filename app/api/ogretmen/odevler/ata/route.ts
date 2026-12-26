import { NextResponse } from "next/server";
import { ogretmenDogrula, OTURUM_YOK } from "@/lib/ogretmenApiYardimci";
import { odevAta } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) {
    return NextResponse.json(OTURUM_YOK, { status: 401 });
  }
  try {
    const body = await req.json();
    const sonuc = odevAta(oturum.ogretmenId, body);
    return NextResponse.json(sonuc, { status: sonuc.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, mesaj: "Ödev atanamadı." },
      { status: 500 }
    );
  }
}
