import { DUZENLENEBILIR, type Durum } from '../../../src/uye/ortak';
import { hata, json } from '../../_lib/ortak';
import { reklamdaMi } from '../../_lib/reklam';
import { type Belge, belgeSil, belgeSun, type UyeEnv, type UyeIslev } from '../../_lib/uyelik';

const bul = (env: UyeEnv, id: unknown, uyeId: string) => env.DB.prepare('SELECT * FROM belgeler WHERE id = ? AND uye_id = ?').bind(String(id), uyeId).first<Belge>();

export const onRequestGet: UyeIslev = async ({ env, params, data, request }) => {
  const b = await bul(env, params.id, data.uye!.id);
  return b ? belgeSun(env, b, request) : hata('Belge bulunamadı', 404);
};
export const onRequestDelete: UyeIslev = async ({ env, params, data }) => {
  const uyeId = data.uye!.id, b = await bul(env, params.id, uyeId);
  if (!b) return hata('Belge bulunamadı', 404);
  const bas = await env.DB.prepare('SELECT durum FROM basvurular WHERE uye_id = ?').bind(uyeId).first<{ durum: Durum }>();
  if (b.tur !== 'reklam' && bas && !DUZENLENEBILIR.includes(bas.durum)) return hata('Başvurun incelenirken belge silinemez', 409);
  if (await env.DB.prepare('SELECT 1 FROM profiller WHERE foto = ?').bind(b.id).first()) return hata('Bu fotoğraf yayında. Yenisini yükleyip onaya gönder.', 409);
  if (await reklamdaMi(env, b.id)) return hata('Bu video reklamında kullanılıyor.', 409);
  // Astrolog yayındaki videosunu onay beklemeden kaldırabilir.
  await env.DB.prepare('UPDATE profiller SET video = NULL WHERE video = ?').bind(b.id).run();
  await belgeSil(env, b);
  return json({ tamam: true });
};
