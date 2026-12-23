// Üyelik sunucu yardımcıları.
// Cloudflare bağlantıları: DB (D1), BELGELER (KV, özel dosyalar). İsteğe bağlı Secret: RESEND_API_KEY (e-posta gönderimi).
import { EPOSTA_KALIBI, type Kurallar, VARSAYILAN_KURALLAR } from '../../src/uye/ortak';
import { ayarlar as panelAyarlari, type Env, esitMi, hata } from './ortak';
import { semaHazirla } from './sema';

export interface UyeEnv extends Env { DB: D1Database; BELGELER: KVNamespace; RESEND_API_KEY?: string; EPOSTA_GONDEREN?: string; TURN_KEY_ID?: string; TURN_API_TOKEN?: string }
export type Uye = {
  id: string; email: string; ad: string; tuz: string; sifre: string; dogrulandi: number; rol: 'danisan' | 'astrolog';
  dogum_tarihi: string | null; dogum_saati: string | null; dogum_yeri: string | null; metin_surumu: string; olusturma: number;
};
export type UyeVeri = { uye: Uye | null; oturum: string | null };
export type UyeIslev = PagesFunction<UyeEnv, any, UyeVeri & Record<string, unknown>>;

export const simdi = () => Math.floor(Date.now() / 1000);
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const rastgele = (bayt = 32) => hex(crypto.getRandomValues(new Uint8Array(bayt)));
export const ozet = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export const bagliMi = (env: UyeEnv) => Boolean(env.DB && env.BELGELER);

// Pahalı şifre türetmesi (600.000 tur PBKDF2) tarayıcıda yapılır, çünkü ücretsiz planda işlem süresi 10 ms.
// Sunucuya gelen 64 haneli anahtar burada rastgele tuzla bir kez daha özetlenir; veritabanındaki değerle giriş yapılamaz.
export const ANAHTAR = /^[0-9a-f]{64}$/;
export const sifreOzeti = (tuz: string, anahtar: string) => ozet(`${tuz}:${anahtar}`);
export const sifreDogru = async (uye: Uye | null, anahtar: unknown) => {
  const deger = await sifreOzeti(uye?.tuz || 'yok', String(anahtar));
  return Boolean(uye) && esitMi(deger, uye!.sifre);
};

export const COOKIE = 'byu_oturum';
export const SURE = 60 * 60 * 24 * 30;
export const cerez = (deger: string, sure = SURE) => `${COOKIE}=${deger}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${sure}`;
export async function oturumAc(env: UyeEnv, uyeId: string) {
  const jeton = rastgele();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM oturumlar WHERE bitis < ?').bind(simdi()),
    env.DB.prepare('INSERT INTO oturumlar VALUES (?, ?, ?)').bind(await ozet(jeton), uyeId, simdi() + SURE),
  ]);
  return cerez(jeton);
}
export async function oturumOku(env: UyeEnv, istek: Request): Promise<UyeVeri> {
  const m = (istek.headers.get('cookie') || '').match(/(?:^|;\s*)byu_oturum=([0-9a-f]{64})/);
  if (!m) return { uye: null, oturum: null };
  const oturum = await ozet(m[1]);
  const uye = await env.DB.prepare('SELECT u.* FROM oturumlar o JOIN uyeler u ON u.id = o.uye_id WHERE o.ozet = ? AND o.bitis > ? AND u.id NOT IN (SELECT uye_id FROM dondurulan)').bind(oturum, simdi()).first<Uye>();
  return { uye, oturum: uye ? oturum : null };
}

// Belirli sürede en fazla `sinir` deneme. Sınır aşılınca true döner.
export async function cokDeneme(env: UyeEnv, ad: string, sinir: number, sure: number) {
  const t = simdi();
  const r = await env.DB.prepare(`INSERT INTO denemeler VALUES (?1, 1, ?2) ON CONFLICT (anahtar) DO UPDATE SET
    sayi = CASE WHEN bitis < ?3 THEN 1 ELSE sayi + 1 END, bitis = CASE WHEN bitis < ?3 THEN ?2 ELSE bitis END RETURNING sayi`)
    .bind(await ozet(ad), t + sure, t).first<{ sayi: number }>();
  if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM denemeler WHERE bitis < ?').bind(t).run();
  return r!.sayi > sinir;
}
export const ipAnahtari = (istek: Request) => istek.headers.get('cf-connecting-ip') || 'yerel';
export const COK_DENEME = () => hata('Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.', 429);

export type Ayarlar = { uyelikAcik: boolean; basvuruAcik: boolean; randevuAcik: boolean; reklamAcik: boolean; kurallar: Kurallar };
export async function ayarlariOku(env: UyeEnv): Promise<Ayarlar> {
  const r = await env.DB.prepare(`SELECT anahtar, deger FROM ayarlar WHERE anahtar IN ('uyelik', 'basvuru', 'randevu', 'reklam', 'kurallar')`).all<{ anahtar: string; deger: string }>();
  const a = Object.fromEntries(r.results.map((x) => [x.anahtar, x.deger]));
  const uyelikAcik = a.uyelik === '1';
  const k = a.kurallar ? JSON.parse(a.kurallar) : {};
  const kurallar: Kurallar = { ...VARSAYILAN_KURALLAR, ...k };
  return { uyelikAcik, basvuruAcik: uyelikAcik && a.basvuru === '1', randevuAcik: a.randevu === '1', reklamAcik: a.reklam === '1', kurallar };
}
export const kayitYaz = (env: UyeEnv, kim: string, eylem: string, hedef: string) =>
  env.DB.prepare('INSERT INTO kayitlar (zaman, kim, eylem, hedef) VALUES (?, ?, ?, ?)').bind(simdi(), kim, eylem, hedef);

export async function govde<T = any>(istek: Request): Promise<T> {
  const metin = await istek.text();
  if (metin.length > 40_000) return {} as T;
  try { const v = JSON.parse(metin); return v && typeof v === 'object' ? v : ({} as T); } catch { return {} as T; }
}

// ---------- e-posta ----------
const kacis = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
type Dugme = { ad: string; adres: string };
export const epostaGonder = async (env: UyeEnv, kime: string, konu: string, metin: string, dugme?: Dugme) =>
  Boolean(env.RESEND_API_KEY) && EPOSTA_KALIBI.test(kime) && !(await epostaDene(env, kime, konu, metin, dugme));
// Gönderir; sorun varsa nedenini, yoksa boş metin döndürür.
export async function epostaDene(env: UyeEnv, kime: string, konu: string, metin: string, dugme?: Dugme): Promise<string> {
  // Anahtar etiketiyle birlikte yapıştırılmış olabilir.
  const anahtar = env.RESEND_API_KEY?.match(/re_\w+/)?.[0];
  if (!anahtar) return 'RESEND_API_KEY kaydında "re_" ile başlayan anahtar bulunamadı.';
  const html = `<div style="font:16px/1.6 sans-serif;color:#33214f;max-width:520px;margin:auto;padding:24px"><p style="font-weight:700;font-size:18px">Burçlarla Yaşıyorum</p>${metin.split('\n').map((p) => `<p>${kacis(p)}</p>`).join('')}${dugme ? `<p><a href="${kacis(dugme.adres)}" style="display:inline-block;background:#7650c4;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700">${kacis(dugme.ad)}</a></p>` : ''}</div>`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${anahtar}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.EPOSTA_GONDEREN || 'Burçlarla Yaşıyorum <bildirim@burclarlayasiyorum.com>', to: [kime], reply_to: panelAyarlari(env).email, subject: konu, html,
        text: metin + (dugme ? `\n\n${dugme.ad}: ${dugme.adres}` : ''),
      }),
    });
    if (r.ok) return '';
    console.error('E-posta gönderilemedi', r.status);
    return r.status === 401 ? 'Resend anahtarı geçersiz.' : r.status === 403 ? 'Resend gönderime izin vermedi. Alan adı henüz doğrulanmamış olabilir.' : r.status === 429 ? 'Resend gönderim sınırı doldu.' : `Resend yanıtı: ${r.status}`;
  } catch (e) { console.error('E-posta gönderilemedi', String(e)); return 'Resend’e bağlanılamadı.'; }
}
export const yoneticiyeHaber = (env: UyeEnv, kok: string, konu: string, bolum = 'basvurular') =>
  epostaGonder(env, panelAyarlari(env).email, konu, `${konu}.\nAyrıntılar yönetim panelinde.`, { ad: 'Paneli aç', adres: `${kok}/admin/#${bolum}` });

export async function jetonUret(env: UyeEnv, uyeId: string, tur: 'dogrula' | 'sifre', sure: number) {
  const jeton = rastgele();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM jetonlar WHERE (uye_id = ? AND tur = ?) OR bitis < ?').bind(uyeId, tur, simdi()),
    env.DB.prepare('INSERT INTO jetonlar VALUES (?, ?, ?, ?)').bind(await ozet(jeton), uyeId, tur, simdi() + sure),
  ]);
  return jeton;
}
// Jeton tek kullanımlıktır; okununca silinir.
export async function jetonKullan(env: UyeEnv, jeton: unknown, tur: 'dogrula' | 'sifre') {
  const r = await env.DB.prepare('DELETE FROM jetonlar WHERE ozet = ? AND tur = ? AND bitis > ? RETURNING uye_id').bind(await ozet(String(jeton)), tur, simdi()).first<{ uye_id: string }>();
  return r?.uye_id || null;
}
export async function dogrulamaGonder(env: UyeEnv, uye: { id: string; email: string }, kok: string) {
  if (!env.RESEND_API_KEY) return false;
  const j = await jetonUret(env, uye.id, 'dogrula', 60 * 60 * 24 * 2);
  return epostaGonder(env, uye.email, 'E-posta adresini doğrula', 'Hesabını kullanmaya devam etmek için e-posta adresini doğrula. Bağlantı iki gün geçerlidir.\nBu hesabı sen açmadıysan bu iletiyi yok sayabilirsin.', { ad: 'E-postamı doğrula', adres: `${kok}/hesabim/#dogrula/${j}` });
}

// ---------- özel belgeler ----------
export type Belge = { id: string; uye_id: string; tur: string; ad: string; mime: string; boyut: number; olusturma: number };
export const belgeleriAl = async (env: UyeEnv, uyeId: string) =>
  (await env.DB.prepare('SELECT * FROM belgeler WHERE uye_id = ? ORDER BY olusturma').bind(uyeId).all<Belge>()).results;
export async function belgeSil(env: UyeEnv, b: { id: string }) {
  await env.BELGELER.delete(b.id);
  await env.DB.prepare('DELETE FROM belgeler WHERE id = ?').bind(b.id).run();
}
export async function belgeSun(env: UyeEnv, b: Belge, istek: Request, herkeseAcik = false) {
  const basliklar: Record<string, string> = {
    'content-type': b.mime, 'x-content-type-options': 'nosniff',
    'cache-control': herkeseAcik ? 'public, max-age=300' : 'private, no-store',
    'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(b.ad)}`,
  };
  if (b.mime.startsWith('image/')) basliklar['content-security-policy'] = "default-src 'none'; sandbox";
  if (!b.mime.startsWith('video/')) {
    const icerik = await env.BELGELER.get(b.id, { type: 'stream', cacheTtl: 60 });
    return icerik ? new Response(icerik, { headers: basliklar }) : hata('Belge bulunamadı', 404);
  }
  // Safari, parça parça (Range) sunulmayan videoyu oynatmaz.
  const icerik = await env.BELGELER.get(b.id, { type: 'arrayBuffer', cacheTtl: 3600 });
  if (!icerik) return hata('Belge bulunamadı', 404);
  const son = icerik.byteLength - 1, m = (istek.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/);
  basliklar['accept-ranges'] = 'bytes';
  if (!m || (!m[1] && !m[2])) return new Response(icerik, { headers: basliklar });
  const bas = m[1] ? Number(m[1]) : Math.max(0, son + 1 - Number(m[2])), bit = m[1] && m[2] ? Math.min(Number(m[2]), son) : son;
  if (bas > bit) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${son + 1}` } });
  return new Response(new Uint8Array(icerik, bas, bit - bas + 1), { status: 206, headers: { ...basliklar, 'content-range': `bytes ${bas}-${bit}/${son + 1}` } });
}
// Dosya türünü uzantıya değil içeriğin ilk baytlarına bakarak belirler.
export function turBul(b: Uint8Array): string | null {
  const bas = (...d: number[]) => d.every((x, i) => b[i] === x);
  if (bas(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (bas(0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (bas(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  if (bas(0x25, 0x50, 0x44, 0x46)) return 'application/pdf';
  // MP4 ("ftyp"); iPhone'un "qt  " türü her tarayıcıda oynamadığı için alınmaz.
  const kod = String.fromCharCode(...b.slice(4, 12));
  if (kod.startsWith('ftyp') && kod !== 'ftypqt  ') return 'video/mp4';
  return null;
}

export { semaHazirla };
