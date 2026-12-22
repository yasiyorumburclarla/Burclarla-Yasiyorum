import { TEK_DOSYA } from '../../../src/uye/ortak';
import { hata } from '../../_lib/ortak';
import { bagliMi, type Belge, belgeSun, kayitYaz, type UyeEnv } from '../../_lib/uyelik';

// Yönetici belge görüntüler; her açılış işlem kaydına düşer. Taslak başvuruların belgeleri açılmaz.
export const onRequestGet: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ env, params, data, request }) => {
  const b = bagliMi(env) && (await env.DB.prepare(`SELECT d.* FROM belgeler d JOIN basvurular b ON b.uye_id = d.uye_id WHERE d.id = ? AND b.durum <> 'taslak'`).bind(String(params.id)).first<Belge>());
  if (!b) return hata('Belge bulunamadı', 404);
  if (!TEK_DOSYA.includes(b.tur)) await kayitYaz(env, String(data.kullanici || 'yönetici'), 'Belge görüntülendi', b.uye_id).run();
  return belgeSun(env, b, request);
};
