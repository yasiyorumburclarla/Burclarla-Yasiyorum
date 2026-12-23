// Telefona bildirim gönderme (Web Push: RFC 8291 şifreleme, RFC 8292 VAPID kimliği). Ücretsizdir, aracı hizmet yoktur.
// Anahtar çifti ilk kullanımda üretilir ve veritabanında durur; değişirse bütün telefonların yeniden izin vermesi gerekir.
import type { BildirimTuru } from '../../src/uygulama/bildirim-turleri';
import { simdi, type UyeEnv } from './uyelik';

export type Bildirim = { baslik: string; metin: string; adres: string; etiket?: string };
export type Abone = { no: number; adres: string; p256dh: string; auth: string };

const kodla = new TextEncoder();
export const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const b64Oku = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const birlestir = (...p: Uint8Array[]) => { const s = new Uint8Array(p.reduce((t, x) => t + x.length, 0)); let i = 0; for (const x of p) { s.set(x, i); i += x.length; } return s; };

// Sunucu yalnızca tarayıcıların bilinen bildirim adreslerine istek atar.
export const ADRES_KALIBI = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)\/[\x21-\x7e]{1,1000}$/;

type Vapid = { acik: string; gizli: JsonWebKey };
export async function vapidAl(env: UyeEnv): Promise<Vapid> {
  const oku = () => env.DB.prepare(`SELECT deger FROM ayarlar WHERE anahtar = 'vapid'`).first<{ deger: string }>();
  let k = await oku();
  if (!k) {
    const c = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const acik = b64((await crypto.subtle.exportKey('raw', c.publicKey)) as ArrayBuffer), gizli = await crypto.subtle.exportKey('jwk', c.privateKey);
    await env.DB.prepare(`INSERT INTO ayarlar VALUES ('vapid', ?) ON CONFLICT DO NOTHING`).bind(JSON.stringify({ acik, gizli })).run();
    k = await oku(); // aynı anda iki istek geldiyse ilk yazılan geçerlidir
  }
  return JSON.parse(k!.deger);
}
async function kimlik(v: Vapid, hedef: string, anahtar: CryptoKey) {
  const parca = (o: object) => b64(kodla.encode(JSON.stringify(o)));
  const ic = `${parca({ typ: 'JWT', alg: 'ES256' })}.${parca({ aud: hedef, exp: simdi() + 12 * 3600, sub: 'https://burclarlayasiyorum.com' })}`;
  return `vapid t=${ic}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, anahtar, kodla.encode(ic)))}, k=${v.acik}`;
}

export async function sifrele(metin: string, p256dh: string, auth: string) {
  const alici = b64Oku(p256dh), tuz = crypto.getRandomValues(new Uint8Array(16));
  const cift = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const ben = new Uint8Array((await crypto.subtle.exportKey('raw', cift.publicKey)) as ArrayBuffer);
  const karsi = await crypto.subtle.importKey('raw', alici, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ortak = await crypto.subtle.deriveBits({ name: 'ECDH', public: karsi } as any, cift.privateKey, 256);
  const hkdf = async (gizli: ArrayBuffer | Uint8Array, salt: Uint8Array, info: Uint8Array, bayt: number) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', gizli, 'HKDF', false, ['deriveBits']), bayt * 8));
  const ikm = await hkdf(ortak, b64Oku(auth), birlestir(kodla.encode('WebPush: info\0'), alici, ben), 32);
  const cek = await hkdf(ikm, tuz, kodla.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(ikm, tuz, kodla.encode('Content-Encoding: nonce\0'), 12);
  const govde = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), birlestir(kodla.encode(metin), new Uint8Array([2])));
  return birlestir(tuz, new Uint8Array([0, 0, 16, 0, ben.length]), ben, new Uint8Array(govde)); // kayıt boyu 4096
}

// Verilen cihazlara gönderir, artık var olmayan cihazları siler. Kaç cihaza ulaştığını döner.
export async function gonder(env: UyeEnv, aboneler: Abone[], b: Bildirim, omur = 86400) {
  if (!aboneler.length) return 0;
  const v = await vapidAl(env), anahtar = await crypto.subtle.importKey('jwk', v.gizli, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const kimlikler = new Map<string, Promise<string>>(), metin = JSON.stringify(b), olu: number[] = [];
  const sonuc = await Promise.all(aboneler.map(async (a) => {
    try {
      const hedef = new URL(a.adres).origin;
      if (!kimlikler.has(hedef)) kimlikler.set(hedef, kimlik(v, hedef, anahtar));
      const r = await fetch(a.adres, {
        method: 'POST', redirect: 'manual', body: await sifrele(metin, a.p256dh, a.auth),
        headers: { authorization: await kimlikler.get(hedef)!, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(omur), urgency: 'high' },
      });
      await r.body?.cancel();
      if (r.status === 404 || r.status === 410) olu.push(a.no);
      else if (!r.ok) console.error('Bildirim gönderilemedi', hedef, r.status);
      return r.ok;
    } catch (e) { console.error('Bildirim gönderilemedi', String(e)); return false; }
  }));
  if (olu.length) await env.DB.batch(olu.map((no) => env.DB.prepare('DELETE FROM aboneler WHERE no = ?').bind(no)));
  return sonuc.filter(Boolean).length;
}

// Üyenin bu türe izin verdiği telefonlarına gönderir. Bildirim hiçbir zaman asıl işlemi bozmaz.
export async function uyeyeBildir(env: UyeEnv, uyeId: string, tur: BildirimTuru, b: Bildirim, omur?: number) {
  try {
    const l = await env.DB.prepare(`SELECT no, adres, p256dh, auth FROM aboneler WHERE uye_id = ? AND ${tur} = 1 ORDER BY no DESC LIMIT 5`).bind(uyeId).all<Abone>();
    return await gonder(env, l.results, b, omur);
  } catch (e) { console.error('Bildirim gönderilemedi', String(e)); return 0; }
}
