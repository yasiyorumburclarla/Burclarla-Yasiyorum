// Görüntülü görüşmenin bağlantı ayarları. Görüntü iki tarayıcı arasında doğrudan gider, sunucudan geçmez ve kaydedilmez.
import type { UyeEnv } from './uyelik';

export const SINYAL_EN_UZUN = 30_000;
const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }];

export const aktarmaVar = (env: UyeEnv) => Boolean(env.TURN_KEY_ID && env.TURN_API_TOKEN);

// Kayıtlara etiketi ya da iki değer birlikte yapıştırılmış olabilir; içinden doğru biçimdeki değer alınır.
// Token ID 32 karakterlik onaltılık sayıdır; gizli anahtar "k1" ile başlar, eski anahtarlarda 64 karakterlik onaltılık sayıdır.
function anahtarlar(env: UyeEnv) {
  const metin = `${env.TURN_KEY_ID}\n${env.TURN_API_TOKEN}`;
  return { id: metin.match(/(?<![\w.-])[0-9a-f]{32}(?![\w.-])/i)?.[0], gizli: metin.match(/(?<![\w.-])(k1[\w.-]{60,}|[0-9a-f]{64}(?![\w.-]))/i)?.[0] };
}
// Sorunun hangi kayıtta olduğunu söyler, değerleri yazmaz.
export function anahtarSorunu(env: UyeEnv) {
  const { id, gizli } = anahtarlar(env);
  if (id && gizli) return 'Değerlerin biçimi doğru, ama aynı anahtara ait olmayabilirler ya da anahtar silinmiş olabilir.';
  const ayni = env.TURN_KEY_ID!.trim() === env.TURN_API_TOKEN!.trim() ? ' İki kayda aynı metin yazılmış.' : '';
  return `Kayıtlarda ${[!id && 'Token ID', !gizli && 'API Token'].filter(Boolean).join(' ve ')} bulunamadı.${ayni}`;
}

// Cloudflare aktarma sunucusundan (TURN) süreli giriş bilgisi alır. Yanlış anahtarda hata verir.
export async function aktarmaAl(env: UyeEnv, sure: number): Promise<unknown[]> {
  const { id, gizli } = anahtarlar(env);
  if (!id || !gizli) throw new Error('kayıtlar eksik');
  const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
    method: 'POST', headers: { authorization: `Bearer ${gizli}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ttl: Math.max(300, sure) }), signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`Cloudflare yanıtı: ${r.status}`);
  const { iceServers } = await r.json<{ iceServers: unknown[] }>();
  if (!Array.isArray(iceServers) || !iceServers.length) throw new Error('boş yanıt');
  return iceServers;
}

// Doğrudan bağlanamayanlar aktarma sunucusunu kullanır. Anahtar yoksa ya da yanıt gelmezse yalnızca doğrudan bağlantı denenir.
export async function buzSunuculari(env: UyeEnv, sure: number): Promise<unknown[]> {
  if (!aktarmaVar(env)) return STUN;
  return aktarmaAl(env, sure).catch((e) => { console.error('Aktarma sunucusu alınamadı:', (e as Error).message); return STUN; });
}
