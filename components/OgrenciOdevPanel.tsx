"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ogrenciIstek } from "@/lib/ogretmenApi";
import type { OgrenciOdevKaydi } from "@/lib/ogretmenTipleri";

interface Yanit {
  ok: true;
  atamalar: OgrenciOdevKaydi[];
}

export default function OgrenciOdevPanel() {
  const [atamalar, setAtamalar] = useState<OgrenciOdevKaydi[]>([]);

  useEffect(() => {
    let iptal = false;
    void ogrenciIstek<Yanit>("odevler").then((r) => {
      if (iptal) return;
      if (r && r.ok) setAtamalar(r.atamalar || []);
    });
    return () => {
      iptal = true;
    };
  }, []);

  const bekleyen = atamalar.filter((a) => a.durum !== "tamamlandi");
  const tamamlanan = atamalar.filter((a) => a.durum === "tamamlandi");

  if (atamalar.length === 0) {
    return (
      <div className="ogr-odev-bos">
        <p className="muted">Şu an atanmış ödevin yok.</p>
        <p className="small muted" style={{ marginTop: 6 }}>Öğretmenin ödev atadığında burada görünecek.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="ogr-odev-ozet">
        <div className="ogr-odev-ozet-kart"><b>{bekleyen.length}</b><span>Bekleyen</span></div>
        <div className="ogr-odev-ozet-kart"><b>{tamamlanan.length}</b><span>Tamamlanan</span></div>
      </div>

      <div className="stack" style={{ gap: 10, marginTop: 14 }}>
        {atamalar.slice(0, 6).map((a) => (
          <div key={a.atamaId} className="ogr-odev-satir">
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: 14, display: "block" }}>{a.baslik}</b>
              <span className="small muted">
                {a.ders || "Genel"} · {a.soruSayisi} soru
                {a.puan != null ? ` · Puan ${Math.round(a.puan)}` : ""}
              </span>
            </div>
            <span className={`pill ${a.durum === "tamamlandi" ? "green" : "acc"}`}>
              {a.durum === "tamamlandi" ? "Tamamlandı" : "Bekliyor"}
            </span>
          </div>
        ))}
      </div>
      <Link href="/odevler/" className="btn btn-sm" style={{ marginTop: 14 }}>
        Tüm ödevleri gör →
      </Link>
    </div>
  );
}
