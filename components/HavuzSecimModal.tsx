"use client";

import { HAVUZ } from "@/lib/soruHavuzu";

interface HavuzSecimModalProps {
  sec: string[];
  onToggle: (id: string) => void;
  onEkle: () => void;
  onKapat: () => void;
}

/** Soru havuzundan seçim modalı: havuz sorularını işaretleyip ekle. */
export default function HavuzSecimModal({ sec, onToggle, onEkle, onKapat }: HavuzSecimModalProps) {
  return (
    <div className="panel panel-pad" style={{ marginBottom: 22 }}>
      <b>
        Soru seçimi · {sec.length} seçili
      </b>
      <div style={{ maxHeight: 220, overflowY: "auto", marginTop: 8 }}>
        {HAVUZ.map((h) => (
          <label key={h.id} style={{ display: "block", padding: "4px 0" }}>
            <input
              type="checkbox"
              checked={sec.includes(h.id)}
              onChange={() => onToggle(h.id)}
            />{" "}
            <span>
              {h.ders} — {h.konu}
            </span>
            <small className="muted"> {h.metin.slice(0, 50)}</small>
          </label>
        ))}
      </div>
      <div className="row wrap" style={{ gap: 10, marginTop: 8 }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={onEkle}>
          ✔ Seçilenleri ekle ({sec.length})
        </button>
        <button type="button" className="btn btn-sm" onClick={onKapat}>
          Kapat
        </button>
      </div>
    </div>
  );
}
