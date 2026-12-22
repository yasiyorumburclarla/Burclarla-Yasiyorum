// Ana sayfadaki "son videolar" bölümünün sunucu tarafı.
// Cloudflare Pages ayarları (Settings > Variables and Secrets / Bindings):
//   INSTAGRAM_TOKEN : Meta uygulama panelinde "Birleşik giriş ile API kurulumu" sayfasında üretilen erişim anahtarı (Secret)
//   INSTAGRAM_KV    : KV namespace bağlantısı (son video listesi burada durur)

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
interface Gonderi {
  id: string; media_type: string; permalink: string; timestamp: string;
  caption?: string; media_url?: string; thumbnail_url?: string;
}

// Birleşik giriş anahtarları yalnızca bu adreste çalışır, graph.instagram.com onları reddeder
const API = 'https://graph.facebook.com/v26.0';
const ADET = 10;
const LISTE_OMRU = 60 * 60 * 1000; // 1 saat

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

const baslikYap = (aciklama = '') => {
  const satir = aciklama.split('\n').map((s) => s.replace(/#\S+/g, '').trim()).find(Boolean) ?? '';
  const harfler = [...satir];
  return harfler.length > 90 ? `${harfler.slice(0, 89).join('').trimEnd()}…` : satir;
};

/** Son videolar. Liste saatte bir tazelenir; Instagram'a ulaşılamazsa eldeki son liste döner. */
export async function videolariAl(env: InstagramEnv): Promise<Video[]> {
  const kv = env.INSTAGRAM_KV;
  const access_token = env.INSTAGRAM_TOKEN?.trim();
  if (!kv || !access_token) return [];
  const kaynak = await parmakIzi(access_token);
  const eldeki = await kv.get<Liste>('liste', 'json');
  if (eldeki && eldeki.kaynak === kaynak && Date.now() - eldeki.zaman < LISTE_OMRU) return eldeki.videolar;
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
    await kv.put('liste', JSON.stringify({ zaman: Date.now(), kaynak, videolar } satisfies Liste));
    return videolar;
  } catch (e) {
    console.error('Instagram videoları alınamadı', e);
    return eldeki?.videolar ?? [];
  }
}
