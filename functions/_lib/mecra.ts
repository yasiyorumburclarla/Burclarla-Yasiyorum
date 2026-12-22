// Satılık reklam alanları: panelden girilen kayıtların doğrulanması ve görselin saklanması (BELGELER, "mecra:" önekiyle).
import { BURCLAR } from '../../src/data/burclar';
import { MECRA_YER, type MecraYeri } from '../../src/data/mecra';
import { gunBasi, tarihMi } from './rapor';
import { turBul, type UyeEnv } from './uyelik';

export type MecraSatiri = { id: string; marka: string; yazi: string; adres: string; yer: MecraYeri; burc: string; gorsel: string; baslangic: number; bitis: number; ucret: number | null; taslak: number; gosterim: number; tiklama: number };
export const EN_BUYUK = 1_500_000;

// Web adresini denetler; geçersizse null
const adresOku = (s: unknown) => { try { const u = new URL(String(s).trim()); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username && u.href.length <= 500 ? u.href : null; } catch { return null; } };

export async function mecraOku(istek: Request) {
  if (Number(istek.headers.get('content-length')) > EN_BUYUK * 1.5) return 'Görsel çok büyük';
  const g = (await istek.json().catch(() => null)) as Record<string, unknown> | null;
  if (!g || typeof g !== 'object') return 'Eksik bilgi';
  const metin = (a: string, n: number) => String(g[a] ?? '').trim().slice(0, n);
  const marka = metin('marka', 60), yazi = metin('yazi', 140), adres = adresOku(g.adres), yer = metin('yer', 20), burc = yer === 'burc' ? metin('burc', 20) : '';
  if (!marka || !yazi) return 'Marka adını ve kısa yazıyı doldur';
  if (!adres) return 'Bağlantı https:// ile başlayan geçerli bir adres olmalı';
  if (!Object.hasOwn(MECRA_YER, yer)) return 'Reklamın yerini seç';
  if (burc && !BURCLAR.some((b) => b.slug === burc)) return 'Burç bulunamadı';
  if (!tarihMi(g.baslangic) || !tarihMi(g.bitis) || g.bitis < g.baslangic) return 'Tarihleri kontrol et. Bitiş, başlangıçtan önce olamaz.';
  const ucret = g.ucret === '' || g.ucret == null ? null : Math.round(Number(g.ucret) * 100);
  if (ucret !== null && !(ucret >= 0 && ucret <= 1e10)) return 'Ücret geçersiz';
  let dosya: Uint8Array | null = null;
  if (g.gorsel) {
    try { dosya = Uint8Array.from(atob(String(g.gorsel)), (c) => c.charCodeAt(0)); } catch { return 'Görsel okunamadı'; }
    if (dosya.length > EN_BUYUK || !turBul(dosya)?.startsWith('image/')) return 'Görsel JPG, PNG ya da WebP olmalı, en çok 1,5 MB';
  }
  return { marka, yazi, adres, yer: yer as MecraYeri, burc, baslangic: gunBasi(g.baslangic), bitis: gunBasi(g.bitis) + 86400, ucret, taslak: g.taslak ? 1 : 0, dosya };
}
export type MecraGirdisi = Exclude<Awaited<ReturnType<typeof mecraOku>>, string>;

// Aynı yerde aynı günlerde ikinci bir reklam yayına alınamaz.
export const cakisan = (env: UyeEnv, m: MecraGirdisi, id = '') =>
  m.taslak ? null : env.DB.prepare('SELECT marka FROM mecralar WHERE yer = ? AND burc = ? AND taslak = 0 AND baslangic < ? AND bitis > ? AND id <> ? LIMIT 1').bind(m.yer, m.burc, m.bitis, m.baslangic, id).first<{ marka: string }>();
export async function gorselYaz(env: UyeEnv, dosya: Uint8Array) {
  const id = crypto.randomUUID();
  await env.BELGELER.put(`mecra:${id}`, dosya, { metadata: { mime: turBul(dosya) } });
  return id;
}
export const gorselSil = (env: UyeEnv, id: string) => env.BELGELER.delete(`mecra:${id}`);
