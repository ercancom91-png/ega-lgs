import { NextResponse } from "next/server";
import { ogretmenCikisYap } from "@/lib/ogretmenDb";
import { bearerToken } from "@/lib/ogretmenApiYardimci";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  ogretmenCikisYap(bearerToken(req));
  return NextResponse.json({ ok: true, mesaj: "Öğretmen oturumu kapatıldı." });
}
