// Ana sayfadaki "son videolar" bölümünün sunucu tarafı.
// Cloudflare Pages ayarları (Settings > Variables and Secrets / Bindings):
//   INSTAGRAM_TOKEN : Meta uygulama panelinde "Birleşik giriş ile API kurulumu" sayfasında üretilen erişim anahtarı (Secret)
//   INSTAGRAM_KV    : KV namespace bağlantısı (son video listesi burada durur)

import elleEklenenler from '../../admin-veri/instagram-elle.json';

export interface InstagramEnv {
  INSTAGRAM_TOKEN?: string;
  INSTAGRAM_KV?: KVNamespace;
}

export interface Video {
  id: string;
  baslik: string;
  tarih: string;
  link: string;
  kapak: string;
  /** Telifli müzik kullanılan videolarda Instagram bu adresi vermez. */
  video?: string;
}

export interface Liste { zaman: number; kaynak: string; videolar: Video[] }
interface Gonderi {
  id: string; media_type: string; permalink: string; timestamp: string;
  caption?: string; media_url?: string; thumbnail_url?: string;
}

// Birleşik giriş anahtarları yalnızca bu adreste çalışır, graph.instagram.com onları reddeder
const API = 'https://graph.facebook.com/v26.0';
const ADET = 10;
const LISTE_OMRU = 60 * 60 * 1000; // 1 saat

/** Meta'nın bildirdiği hata. kod 190: anahtar geçersiz ya da süresi dolmuş. */
class InstagramHatasi extends Error {
  kod?: number;
  constructor(mesaj: string, kod?: number) { super(mesaj); this.kod = kod; }
}
export type InstagramHata = 'anahtar' | 'baglanti';

async function api<T>(yol: string, parametreler: Record<string, string>): Promise<T> {
  const r = await fetch(`${API}${yol}?${new URLSearchParams(parametreler)}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) {
    const g = (await r.json().catch(() => null)) as { error?: { message?: string; code?: number } } | null;
    throw new InstagramHatasi(`Instagram ${yol} ${r.status}: ${g?.error?.message ?? 'bilinmeyen hata'}`, g?.error?.code);
  }
  return r.json() as Promise<T>;
}

async function parmakIzi(metin: string) {
  const ozet = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(metin));
  return [...new Uint8Array(ozet)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const baslikYap = (aciklama = '') => {
  const satir = aciklama.split('\n').map((s) => s.replace(/#\S+/g, '').trim()).find(Boolean) ?? '';
  const harfler = [...satir];
  return harfler.length > 90 ? `${harfler.slice(0, 89).join('').trimEnd()}…` : satir;
};

export const kuruluMu = (env: InstagramEnv) => Boolean(env.INSTAGRAM_KV && env.INSTAGRAM_TOKEN?.trim());

/** Sitede gösterilecek son videolar. */
export async function videolariAl(env: InstagramEnv): Promise<Video[]> {
  return elleEklenenleriKat((await listeyiAl(env)).liste?.videolar ?? []);
}

const gonderiKodu = (link: string) => new URL(link).pathname.split('/').filter(Boolean).pop()!;

/** Instagram bağlantısı çalışmazken elle eklenenleri listeye katar; bağlantıdan da gelen gönderide bağlantınınki kalır. */
function elleEklenenleriKat(videolar: Video[]): Video[] {
  const gelenler = new Set(videolar.map((v) => gonderiKodu(v.link)));
  const elle = elleEklenenler
    .map((v): Video => ({ ...v, id: gonderiKodu(v.link) }))
    .filter((v) => !gelenler.has(v.id));
  // Instagram tarihi "+0000" ile verir; Date yalnızca "+00:00" biçimini her yerde okur
  const zaman = (v: Video) => Date.parse(v.tarih.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
  return [...videolar, ...elle].sort((a, b) => zaman(b) - zaman(a)).slice(0, ADET);
}

/** Liste saatte bir (zorla: hemen) tazelenir; Instagram'a ulaşılamazsa eldeki son liste ve hata döner. */
export async function listeyiAl(env: InstagramEnv, zorla = false): Promise<{ liste: Liste | null; hata?: InstagramHata }> {
  const kv = env.INSTAGRAM_KV;
  const access_token = env.INSTAGRAM_TOKEN?.trim();
  if (!kv || !access_token) return { liste: null };
  const kaynak = await parmakIzi(access_token);
  const eldeki = await kv.get<Liste>('liste', 'json');
  if (!zorla && eldeki && eldeki.kaynak === kaynak && Date.now() - eldeki.zaman < LISTE_OMRU) return { liste: eldeki };
  try {
    const hesaplar = await api<{ data: { id: string }[] }>('/me/assigned_instagram_accounts', { fields: 'id', access_token });
    const hesap = hesaplar.data[0];
    if (!hesap) throw new Error('Anahtara bağlı Instagram hesabı yok');
    // Fotoğraf gönderileri elendikten sonra 10 video kalsın diye fazlası istenir
    const { data } = await api<{ data: Gonderi[] }>(`/${hesap.id}/media`, {
      fields: 'id,media_type,permalink,timestamp,caption,media_url,thumbnail_url', limit: '50', access_token,
    });
    const videolar = data
      .filter((g) => g.media_type === 'VIDEO' && g.thumbnail_url)
      .slice(0, ADET)
      .map((g): Video => ({
        id: g.id, baslik: baslikYap(g.caption), tarih: g.timestamp, link: g.permalink, kapak: g.thumbnail_url!, video: g.media_url,
      }));
    const liste: Liste = { zaman: Date.now(), kaynak, videolar };
    await kv.put('liste', JSON.stringify(liste));
    return { liste };
  } catch (e) {
    console.error('Instagram videoları alınamadı', e);
    return { liste: eldeki, hata: e instanceof InstagramHatasi && e.kod === 190 ? 'anahtar' : 'baglanti' };
  }
}
