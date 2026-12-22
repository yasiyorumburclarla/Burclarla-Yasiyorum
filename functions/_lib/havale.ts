// Havale/EFT siparişleri. Para doğrudan yöneticinin banka hesabına gelir; site para hareketi yapmaz, yalnızca kaydını tutar.
import { type HavaleAyari, type HavaleBilgi, type HavaleDurumu, ORNEK_HESAP, VARSAYILAN_HAVALE } from '../../src/uye/havale';
import type { UyeEnv } from './uyelik';

export type Havale = { id: string; kod: string; tur: 'randevu' | 'reklam'; hedef: string; uye_id: string; ad: string; tutar: number; durum: HavaleDurumu; bildirim: number | null; onay: number | null; iade_gonderilen: number; deneme: number; olusturma: number };

export async function havaleAyari(env: UyeEnv): Promise<HavaleAyari> {
  const r = await env.DB.prepare(`SELECT deger FROM ayarlar WHERE anahtar = 'havale'`).first<{ deger: string }>();
  return { ...VARSAYILAN_HAVALE, ...(r ? JSON.parse(r.deger) : {}) };
}
// Karıştırılan harf ve rakamlar (0/O, 1/I/L, 5/S, 8/B) kodda yok.
const HARF = 'ACDEFGHJKMNPQRTUVWXYZ234679';
const kodUret = () => `BY${[...crypto.getRandomValues(new Uint8Array(6))].map((x) => HARF[x % HARF.length]).join('')}`;
// Sipariş kaydı yalnızca hedef gerçekten oluştuysa eklenir.
export const havaleEkle = (env: UyeEnv, tur: 'randevu' | 'reklam', hedef: string, uyeId: string, ad: string, tutar: number, deneme: boolean, t: number) =>
  env.DB.prepare('INSERT INTO havaleler (id, kod, tur, hedef, uye_id, ad, tutar, durum, deneme, olusturma) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), kodUret(), tur, hedef, uyeId, ad, tutar, 'bekliyor', deneme ? 1 : 0, t);
export const havaleBul = (env: UyeEnv, hedef: string) => env.DB.prepare('SELECT * FROM havaleler WHERE hedef = ?').bind(hedef).first<Havale>();
export const havaleVazgec = (env: UyeEnv, hedef: string) => env.DB.prepare(`UPDATE havaleler SET durum = 'vazgecti' WHERE hedef = ? AND durum = 'bekliyor' AND bildirim IS NULL`).bind(hedef);

// Üyeye gösterilecek hâli. Hesap bilgisi yalnızca ödemesi beklenen siparişin sahibine gider.
export async function havaleGorunumu(env: UyeEnv, h: Havale | null, odenebilir: boolean): Promise<HavaleBilgi | null> {
  if (!h) return null;
  const a = odenebilir && h.durum === 'bekliyor' && !h.bildirim && !h.deneme ? await havaleAyari(env) : null;
  const hesap = !odenebilir || h.durum !== 'bekliyor' || h.bildirim ? null : a ? { iban: a.iban, ad: a.ad, banka: a.banka } : ORNEK_HESAP;
  return { id: h.id, kod: h.kod, tutar: h.tutar, durum: h.durum, bildirim: h.bildirim, iade_gonderilen: h.iade_gonderilen, deneme: h.deneme, hesap };
}
// Geri gönderilmesi gereken tutar (kuruş). h: havaleler, r: randevular, k: reklamlar
export const IADE_BORCU = `(CASE WHEN h.durum = 'iade' THEN h.tutar WHEN h.durum = 'onaylandi' THEN COALESCE(r.iade, k.iade, 0) ELSE 0 END - h.iade_gonderilen)`;
export const HAVALE_TABLOSU = `havaleler h LEFT JOIN randevular r ON h.tur = 'randevu' AND r.id = h.hedef LEFT JOIN reklamlar k ON h.tur = 'reklam' AND k.id = h.hedef`;
