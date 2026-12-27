/** Uygulama genelinde açılan modalları yöneten olay otobüsü.
 *  Nav bileşeni bu olayı dinler; oturum açılmadan içerik butonlarına basıldığında
 *  üyelik modalı açılır, oturum varken rastgele soru / deneme üretme modalları açılır. */

export type ModalTur = "rastgele" | "uret" | "uyelik";

export interface ModalDetay {
  tur: ModalTur;
  uyari?: string;
  hedef?: string;
}

export const MODAL_OLAY = "ega-modal";

export function modalAc(tur: ModalTur, uyari?: string, hedef?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ModalDetay>(MODAL_OLAY, { detail: { tur, uyari, hedef } })
  );
}
