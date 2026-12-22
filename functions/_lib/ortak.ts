// Admin paneli sunucu tarafı ortak yardımcıları.
// Gerekli Cloudflare ortam değişkenleri (Settings > Variables and Secrets):
//   ADMIN_PASSWORD   : panele giriş şifresi (Secret) – ZORUNLU
//   GITHUB_TOKEN     : sadece bu repoya "Contents: Read and write" izni olan GitHub anahtarı (Secret) – ZORUNLU
//   ADMIN_EMAIL      : panele giriş e-postası (varsayılan: VARSAYILAN.email)
//   SESSION_SECRET   : oturum imzası (varsayılan: şifre + token'dan türetilir; şifre değişince oturumlar kapanır)
//   GITHUB_REPO      : varsayılan VARSAYILAN.repo
//   GITHUB_BRANCH    : varsayılan main

export interface Env {
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;
  SESSION_SECRET: string;
  GITHUB_TOKEN: string;
  GITHUB_REPO: string;
  GITHUB_BRANCH?: string;
}

export const VARSAYILAN = { email: 'yasiyorumburclarla@gmail.com', repo: 'yasiyorumburclarla/Burclarla-Yasiyorum' };
export const ayarlar = (env: Env) => ({
  email: (env.ADMIN_EMAIL || VARSAYILAN.email).trim().toLowerCase(),
  repo: env.GITHUB_REPO || VARSAYILAN.repo,
  dal: env.GITHUB_BRANCH || 'main',
  gizli: env.SESSION_SECRET || (env.ADMIN_PASSWORD && env.GITHUB_TOKEN ? `${env.ADMIN_PASSWORD}::${env.GITHUB_TOKEN}` : ''),
});

export const json = (veri: unknown, durum = 200, basliklar: Record<string, string> = {}) =>
  new Response(JSON.stringify(veri), {
    status: durum,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...basliklar },
  });

// Cloudflare 502 ve 504 yanıtlarının içeriğini kendi hata sayfasıyla değiştirir; açıklama kaybolmasın diye 424 döner.
export const hata = (mesaj: string, durum = 400) => json({ hata: mesaj }, durum === 502 || durum === 504 ? 424 : durum);

const kodla = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function imza(gizli: string, veri: string) {
  const anahtar = await crypto.subtle.importKey('raw', kodla.encode(gizli), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', anahtar, kodla.encode(veri)));
}

export const OTURUM_COOKIE = 'byp_oturum';
const OTURUM_SURE = 60 * 60 * 24 * 14; // 14 gün

export async function oturumOlustur(env: Env, email: string) {
  const yuk = b64url(kodla.encode(JSON.stringify({ e: email, x: Math.floor(Date.now() / 1000) + OTURUM_SURE })));
  return `${yuk}.${await imza(ayarlar(env).gizli, yuk)}`;
}

export async function oturumDogrula(env: Env, istek: Request): Promise<{ e: string } | null> {
  const cerez = istek.headers.get('cookie') || '';
  const m = cerez.match(new RegExp(`${OTURUM_COOKIE}=([^;]+)`));
  const gizli = ayarlar(env).gizli;
  if (!m || !gizli) return null;
  const [yuk, sig] = m[1].split('.');
  if (!yuk || !sig) return null;
  if (!esitMi(await imza(gizli, yuk), sig)) return null;
  try {
    const veri = JSON.parse(atob(yuk.replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof veri.x !== 'number' || veri.x < Date.now() / 1000) return null;
    return veri;
  } catch { return null; }
}

export function esitMi(a: string, b: string) {
  if (a.length !== b.length) return false;
  let f = 0;
  for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return f === 0;
}

export const cerezYaz = (deger: string, sure = OTURUM_SURE) =>
  `${OTURUM_COOKIE}=${deger}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${sure}`;

// --- GitHub ---
export async function gh(env: Env, yol: string, secenek: RequestInit = {}) {
  const r = await fetch(`https://api.github.com/repos/${ayarlar(env).repo}${yol}`, {
    ...secenek,
    headers: {
      authorization: `Bearer ${(env.GITHUB_TOKEN || "").trim()}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'burclarlayasiyorum-admin',
      'x-github-api-version': '2022-11-28',
      ...(secenek.headers || {}),
    },
  });
  return r;
}

// GitHub'ın reddettiği isteği yöneticinin anlayacağı dile çevirir.
export function ghHatasi(r: Response) {
  const sinir = r.status === 429 || r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after');
  if (sinir) return hata('GitHub kısa sürede çok fazla istek aldı. Birkaç dakika sonra tekrar dene.', 503);
  if (r.status === 401) return hata('Panelin GitHub anahtarı geçersiz ya da süresi dolmuş. GitHub’da anahtarı yenileyip Cloudflare’e yaz.', 502);
  if (r.status === 403) return hata('Panelin GitHub anahtarının buna izni yok. GitHub’da anahtarın Contents iznini “Read and write” yap.', 502);
  return hata(`GitHub şu an yanıt vermiyor (${r.status}). Biraz sonra tekrar dene.`, 502);
}

// Panelin dokunabileceği klasörler. Yeni bölüm eklerken buraya ekle.
export const IZINLI_YOLLAR = [
  /^src\/content\/haftalik\/[a-z0-9-]+\.md$/,
  /^src\/content\/blog\/[a-z0-9-]+\.md$/,
  /^public\/images\/[a-z0-9._-]+\.(png|jpe?g|webp|gif)$/,
  /^admin-veri\/[a-z0-9-]+\.json$/,
];
export const IZINLI_KLASORLER = ['src/content/haftalik', 'src/content/blog', 'public/images', 'admin-veri'];
export const yolIzinliMi = (yol: string) => IZINLI_YOLLAR.some((r) => r.test(yol));

export const utf8ToB64 = (s: string) => {
  const bytes = kodla.encode(s);
  let ikili = '';
  for (let i = 0; i < bytes.length; i += 0x8000) ikili += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(ikili);
};
export const b64ToUtf8 = (b: string) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
