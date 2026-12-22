// Görüntülü görüşmenin bağlantı ayarları. Görüntü iki tarayıcı arasında doğrudan gider, sunucudan geçmez ve kaydedilmez.
import type { UyeEnv } from './uyelik';

export const SINYAL_EN_UZUN = 30_000;
const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }];

// Doğrudan bağlanamayanlar için Cloudflare aktarma sunucusu (TURN). Anahtar yoksa ya da yanıt gelmezse yalnızca doğrudan bağlantı denenir.
export async function buzSunuculari(env: UyeEnv, sure: number): Promise<unknown[]> {
  if (!env.TURN_KEY_ID || !env.TURN_API_TOKEN) return STUN;
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`, {
      method: 'POST', headers: { authorization: `Bearer ${env.TURN_API_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ttl: Math.max(300, sure) }), signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw new Error(`durum ${r.status}`);
    const { iceServers } = await r.json<{ iceServers: unknown[] }>();
    return Array.isArray(iceServers) && iceServers.length ? iceServers : STUN;
  } catch (e) {
    console.error('Aktarma sunucusu alınamadı:', (e as Error).message);
    return STUN;
  }
}
