import { yayindakiler } from '../_lib/profil';
import type { UyeEnv } from '../_lib/uyelik';

// GET /vitrin/astrologlar -> yayındaki astrolog kartları
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) =>
  Response.json((await yayindakiler(env)).map(({ hakkinda, video, baglantilar, ...kart }) => kart), { headers: { 'cache-control': 'public, max-age=60' } });
