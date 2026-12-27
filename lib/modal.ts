/** Uygulama genelinde açılan modalları yöneten olay otobüsü.
 *  Nav bileşeni bu olayı dinler; rastgele soru ve deneme üretme modalları
 *  oturum açılmadan da doğrudan açılır. */

export type ModalTur = "rastgele" | "uret";

export interface ModalDetay {
  tur: ModalTur;
  uyari?: string;
}

export const MODAL_OLAY = "ega-modal";

export function modalAc(tur: ModalTur, uyari?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ModalDetay>(MODAL_OLAY, { detail: { tur, uyari } })
  );
}
