import { BOS_TAKVIM, takvimOku } from '../../src/uye/randevu';
import { hata, json } from '../_lib/ortak';
import { takvimAl } from '../_lib/randevu';
import { govde, type UyeIslev } from '../_lib/uyelik';

// Astroloğun haftalık çalışma saatleri ve kapalı günleri
export const onRequestGet: UyeIslev = async ({ env, data }) => json((await takvimAl(env, data.uye!.id)) || BOS_TAKVIM);

export const onRequestPut: UyeIslev = async ({ request, env, data }) => {
  const id = data.uye!.id;
  if (!(await env.DB.prepare('SELECT 1 FROM profiller WHERE uye_id = ?').bind(id).first())) return hata('Takvim, başvurun onaylanınca açılır', 403);
  const t = takvimOku(await govde(request));
  if (typeof t === 'string') return hata(t);
  await env.DB.prepare('INSERT INTO takvimler VALUES (?1, ?2, ?3, ?4) ON CONFLICT (uye_id) DO UPDATE SET alim = ?2, saatler = ?3, kapali = ?4').bind(id, t.alim ? 1 : 0, JSON.stringify(t.saatler), JSON.stringify(t.kapali)).run();
  return json({ tamam: true });
};
