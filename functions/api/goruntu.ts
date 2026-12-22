import { aktarmaAl, aktarmaVar } from '../_lib/goruntu';
import { hata, json } from '../_lib/ortak';
import type { UyeEnv } from '../_lib/uyelik';

// Yöneticinin aktarma sunucusunu denemesi için 5 dakikalık giriş bilgisi.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!aktarmaVar(env)) return hata('TURN_KEY_ID ve TURN_API_TOKEN kayıtları eksik. Ekledikten sonra sitenin yeniden yayınlanması gerekir.', 409);
  try { return json({ sunucular: await aktarmaAl(env, 300) }); } catch (e) {
    return hata(`Cloudflare anahtarı kabul etmedi (${(e as Error).message}). İki değer yer değiştirmiş ya da eksik yapıştırılmış olabilir.`, 502);
  }
};
