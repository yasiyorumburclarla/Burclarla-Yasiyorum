// Görüntülü görüşmenin bağlantı ayarları. Görüntü iki tarayıcı arasında doğrudan gider, sunucudan geçmez ve kaydedilmez.
import type { UyeEnv } from './uyelik';

export const SINYAL_EN_UZUN = 30_000;
const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }];

export const aktarmaVar = (env: UyeEnv) => Boolean(env.TURN_KEY_ID && env.TURN_API_TOKEN);

// Cloudflare aktarma sunucusundan (TURN) süreli giriş bilgisi alır. Yanlış anahtarda hata verir.
export async function aktarmaAl(env: UyeEnv, sure: number): Promise<unknown[]> {
  const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID!.trim())}/credentials/generate-ice-servers`, {
    method: 'POST', headers: { authorization: `Bearer ${env.TURN_API_TOKEN!.trim()}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ttl: Math.max(300, sure) }), signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`durum ${r.status}`);
  const { iceServers } = await r.json<{ iceServers: unknown[] }>();
  if (!Array.isArray(iceServers) || !iceServers.length) throw new Error('boş yanıt');
  return iceServers;
}

// Doğrudan bağlanamayanlar aktarma sunucusunu kullanır. Anahtar yoksa ya da yanıt gelmezse yalnızca doğrudan bağlantı denenir.
export async function buzSunuculari(env: UyeEnv, sure: number): Promise<unknown[]> {
  if (!aktarmaVar(env)) return STUN;
  return aktarmaAl(env, sure).catch((e) => { console.error('Aktarma sunucusu alınamadı:', (e as Error).message); return STUN; });
}
