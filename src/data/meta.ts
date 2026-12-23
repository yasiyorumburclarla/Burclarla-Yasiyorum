// Google sonuçlarında görünen başlık ve açıklama. Uzun metinler sonuçlarda kesilir.
export const BASLIK_SINIRI = 60, ACIKLAMA_SINIRI = 160;
const SITE_ADI = 'Burçlarla Yaşıyorum';

/** Site adını ekler; başlık sınırı aşacaksa yalnızca sayfanın adını bırakır. */
export const metaBaslik = (baslik: string) => {
  const tam = `${baslik} | ${SITE_ADI}`;
  return tam.length > BASLIK_SINIRI ? baslik : tam;
};

/** Açıklamayı en fazla 160 karaktere, kelimeyi bölmeden kısaltır. */
export const metaAciklama = (metin: string) => {
  const duz = metin.replace(/\s+/g, ' ').trim();
  if (duz.length <= ACIKLAMA_SINIRI) return duz;
  const kesik = duz.slice(0, ACIKLAMA_SINIRI - 1), bosluk = kesik.lastIndexOf(' ');
  return `${kesik.slice(0, bosluk > 0 ? bosluk : undefined).replace(/[\s.,;:!?–-]+$/, '')}…`;
};
