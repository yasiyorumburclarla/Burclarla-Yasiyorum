// Örnek profiller (statik). Kaynak admin-veri/astrologlar.json; panelden gizlenip gösterilir.
// Gerçek astrologlar veritabanındadır ve vitrine tarayıcıda eklenir (Vitrin.astro, functions/vitrin).
import veri from '../../admin-veri/astrologlar.json';
import type { Hizmet } from '../uye/ortak';
export type Astrolog = { id: string; ad: string; alan: string; kategori: string; etiketler: string[]; ornek: boolean; goster: boolean; hizmetler: Hizmet[] };
export const astrologlar = (veri.liste as Astrolog[]).filter((a) => a.goster);
