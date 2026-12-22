// Panel raporlarının ortak sorguları. Tutarlar kuruş, saatler Türkiye saati (UTC+3).
import { trTarih } from '../../src/uye/randevu';
import { NET } from './randevu';
import type { UyeEnv } from './uyelik';

export const gunBasi = (tarih: string) => Date.parse(`${tarih}T00:00:00+03:00`) / 1000;
export const tarihMi = (s: unknown): s is string => /^20\d\d-[01]\d-[0-3]\d$/.test(String(s)) && Number.isFinite(gunBasi(String(s))) && trTarih(gunBasi(String(s))) === s;
export const ayBasi = (tarih: string) => `${tarih.slice(0, 7)}-01`;
export const ayEkle = (tarih: string, n: number) => {
  const [y, a, g] = tarih.split('-').map(Number), son = new Date(Date.UTC(y, a - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, a - 1 + n, Math.min(g, son))).toISOString().slice(0, 10);
};
export const ertesiGun = (tarih: string) => trTarih(gunBasi(tarih) + 86400);

// Gelire giren randevular: ödemesi yapılmış ve sonuçlanmış olanlar. Görüşme gününe göre sayılır.
export const SONUCLANDI = `odeme_zaman IS NOT NULL AND durum NOT IN ('onaylandi', 'odeme_bekliyor', 'suresi_doldu')`;
export const TOPLAMLAR = `COALESCE(SUM(durum = 'tamamlandi'), 0) AS gorusme, COALESCE(SUM(tutar - iade), 0) AS odeme, COALESCE(SUM(tutar - iade - ${NET}), 0) AS komisyon, COALESCE(SUM(iade), 0) AS iade, COALESCE(SUM(tutar), 0) AS brut, COALESCE(SUM(deneme), 0) AS deneme`;
export type Toplam = { gorusme: number; odeme: number; komisyon: number; iade: number; brut: number; deneme: number };
export type Donem = Toplam & { reklam: number; reklamAdet: number };

// bas dahil, bit hariç (saniye)
export async function donem(env: UyeEnv, bas: number, bit: number): Promise<Donem> {
  const [r, k] = await env.DB.batch<any>([
    env.DB.prepare(`SELECT ${TOPLAMLAR} FROM randevular WHERE ${SONUCLANDI} AND baslangic >= ? AND baslangic < ?`).bind(bas, bit),
    env.DB.prepare('SELECT COALESCE(SUM(tutar - iade), 0) AS reklam, COALESCE(SUM(iade < tutar), 0) AS reklamAdet FROM reklamlar WHERE odeme_zaman >= ? AND odeme_zaman < ?').bind(bas, bit),
  ]);
  return { ...r.results[0], ...k.results[0] };
}

// Arama için Türkçe harfleri sadeleştirir; SQL ve JS aynı sonucu verir.
const HARF: [string, string][] = [['İ', 'i'], ['ı', 'i'], ['Ş', 's'], ['ş', 's'], ['Ğ', 'g'], ['ğ', 'g'], ['Ü', 'u'], ['ü', 'u'], ['Ö', 'o'], ['ö', 'o'], ['Ç', 'c'], ['ç', 'c']];
export const sadeSql = (alan: string) => `LOWER(${HARF.reduce((s, [a, b]) => `REPLACE(${s}, '${a}', '${b}')`, alan)})`;
export const sade = (s: unknown) => HARF.reduce((x, [a, b]) => x.replaceAll(a, b), String(s ?? '').trim().slice(0, 80)).toLowerCase();
