import { NextResponse } from "next/server";
import { ogretmenDogrula, OTURUM_YOK } from "@/lib/ogretmenApiYardimci";
import { ogrenciDetayGetir, ogrencileriGetir } from "@/lib/ogretmenDb";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const oturum = ogretmenDogrula(req);
  if (!oturum) {
    return NextResponse.json(OTURUM_YOK, { status: 401 });
  }
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (id) {
    const detay = ogrenciDetayGetir(oturum.ogretmenId, id);
    if (!detay) {
      return NextResponse.json(
        { ok: false, mesaj: "Öğrenci bulunamadı veya sınıflarınızda değil." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, ...detay });
  }
  const sinifId = url.searchParams.get("sinifId") || undefined;
  const q = url.searchParams.get("q") || undefined;
  return NextResponse.json({
    ok: true,
    ogrenciler: ogrencileriGetir(oturum.ogretmenId, { sinifId, q }),
  });
}
