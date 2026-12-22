// Vitrindeki astrologlar. Kaynak admin-veri/astrologlar.json; panelden gizlenip gösterilir.
import veri from '../../admin-veri/astrologlar.json';
export type HizmetTuru = 'goruntulu' | 'sesli' | 'yazili';
export type Astrolog = {
  id: string; ad: string; alan: string; kategori: string; etiketler: string[]; ornek: boolean; goster: boolean;
  hizmetler: { tur: HizmetTuru; fiyat: number }[];
};
export const HIZMET: Record<HizmetTuru, { ad: string; kisa: string; sure: string; ikon: 'kamera' | 'ses' | 'yazi' }> = {
  goruntulu: { ad: 'Görüntülü görüşme', kisa: 'görüntülü', sure: '30 dakika', ikon: 'kamera' },
  sesli: { ad: 'Sesli görüşme', kisa: 'sesli', sure: '30 dakika', ikon: 'ses' },
  yazili: { ad: 'Yazılı harita yorumu', kisa: 'yazılı', sure: '3 gün içinde teslim', ikon: 'yazi' },
};
export const astrologlar = (veri.liste as Astrolog[]).filter((a) => a.goster);
export const enDusuk = (a: Astrolog) => Math.min(...a.hizmetler.map((h) => h.fiyat));
export const hizmetOzeti = (a: Astrolog) => {
  const m = a.hizmetler.map((h) => HIZMET[h.tur].kisa).join(', ');
  return m.charAt(0).toLocaleUpperCase('tr') + m.slice(1);
};
