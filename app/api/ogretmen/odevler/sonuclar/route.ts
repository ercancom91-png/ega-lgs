import { NextResponse } from "next/server";
import { ogretmenDogrula, OTURUM_YOK } from "@/lib/ogretmenApiYardimci";
import { odevSonuclari } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) {
    return NextResponse.json(OTURUM_YOK, { status: 401 });
  }
  const odevId = new URL(req.url).searchParams.get("odevId") || "";
  const sonuclar = odevSonuclari(oturum.ogretmenId, odevId);
  if (sonuclar === null) {
    return NextResponse.json(
      { ok: false, mesaj: "Ödev bulunamadı." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true, sonuclar });
}
