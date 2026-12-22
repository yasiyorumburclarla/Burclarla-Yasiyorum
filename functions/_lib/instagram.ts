// Ana sayfadaki "son videolar" bölümünün sunucu tarafı.
// Cloudflare Pages ayarları (Settings > Variables and Secrets / Bindings):
//   INSTAGRAM_TOKEN : Meta uygulama panelinde üretilen Instagram erişim anahtarı (Secret)
//   INSTAGRAM_KV    : KV namespace bağlantısı (yenilenen anahtar ve son video listesi burada durur)
// Anahtar 60 gün geçerlidir; site ziyaret edildikçe haftada bir kendiliğinden yenilenir.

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

interface Liste { zaman: number; kaynak: string; videolar: Video[] }
interface Anahtar { kaynak: string; deger: string; yenilendi: number }
interface Gonderi {
  id: string; media_type: string; permalink: string; timestamp: string;
  caption?: string; media_url?: string; thumbnail_url?: string;
}

const API = 'https://graph.instagram.com';
const ADET = 10;
const LISTE_OMRU = 60 * 60 * 1000; // 1 saat
const YENILEME_ARALIGI = 7 * 24 * 60 * 60 * 1000; // 7 gün

async function api<T>(yol: string, parametreler: Record<string, string>): Promise<T> {
  const r = await fetch(`${API}${yol}?${new URLSearchParams(parametreler)}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) {
    const g = (await r.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(`Instagram ${yol} ${r.status}: ${g?.error?.message ?? 'bilinmeyen hata'}`);
  }
  return r.json() as Promise<T>;
}

async function parmakIzi(metin: string) {
  const ozet = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(metin));
  return [...new Uint8Array(ozet)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Geçerli anahtarı verir. Cloudflare'e yeni anahtar girilirse eskisi bırakılır. */
async function anahtarAl(kv: KVNamespace, ilkAnahtar: string, kaynak: string): Promise<string> {
  const kayit = await kv.get<Anahtar>('anahtar', 'json');
  if (!kayit || kayit.kaynak !== kaynak) {
    await kv.put('anahtar', JSON.stringify({ kaynak, deger: ilkAnahtar, yenilendi: Date.now() } satisfies Anahtar));
    return ilkAnahtar;
  }
  if (Date.now() - kayit.yenilendi < YENILEME_ARALIGI) return kayit.deger;
  try {
    const { access_token } = await api<{ access_token: string }>('/refresh_access_token', {
      grant_type: 'ig_refresh_token', access_token: kayit.deger,
    });
    await kv.put('anahtar', JSON.stringify({ kaynak, deger: access_token, yenilendi: Date.now() } satisfies Anahtar));
    return access_token;
  } catch (e) {
    console.error('Instagram anahtarı yenilenemedi', e);
    return kayit.deger; // süresi dolana kadar eskisi çalışır, bir sonraki güncellemede yine denenir
  }
}

const baslikYap = (aciklama = '') => {
  const satir = aciklama.split('\n').map((s) => s.replace(/#\S+/g, '').trim()).find(Boolean) ?? '';
  const harfler = [...satir];
  return harfler.length > 90 ? `${harfler.slice(0, 89).join('').trimEnd()}…` : satir;
};

/** Son videolar. Liste saatte bir tazelenir; Instagram'a ulaşılamazsa eldeki son liste döner. */
export async function videolariAl(env: InstagramEnv): Promise<Video[]> {
  const kv = env.INSTAGRAM_KV;
  const ilkAnahtar = env.INSTAGRAM_TOKEN?.trim();
  if (!kv || !ilkAnahtar) return [];
  const kaynak = await parmakIzi(ilkAnahtar);
  const eldeki = await kv.get<Liste>('liste', 'json');
  if (eldeki && eldeki.kaynak === kaynak && Date.now() - eldeki.zaman < LISTE_OMRU) return eldeki.videolar;
  try {
    const access_token = await anahtarAl(kv, ilkAnahtar, kaynak);
    // Fotoğraf gönderileri elendikten sonra 10 video kalsın diye fazlası istenir
    const { data } = await api<{ data: Gonderi[] }>('/me/media', {
      fields: 'id,media_type,permalink,timestamp,caption,media_url,thumbnail_url', limit: '50', access_token,
    });
    const videolar = data
      .filter((g) => g.media_type === 'VIDEO' && g.thumbnail_url)
      .slice(0, ADET)
      .map((g): Video => ({
        id: g.id, baslik: baslikYap(g.caption), tarih: g.timestamp, link: g.permalink, kapak: g.thumbnail_url!, video: g.media_url,
      }));
    await kv.put('liste', JSON.stringify({ zaman: Date.now(), kaynak, videolar } satisfies Liste));
    return videolar;
  } catch (e) {
    console.error('Instagram videoları alınamadı', e);
    return eldeki?.videolar ?? [];
  }
}
