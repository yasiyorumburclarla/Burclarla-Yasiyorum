import { buzSunuculari, SINYAL_EN_UZUN } from '../../../_lib/goruntu';
import { hata, json } from '../../../_lib/ortak';
import { odaDurumu, type Randevu } from '../../../_lib/randevu';
import { COK_DENEME, cokDeneme, govde, simdi, type UyeIslev } from '../../../_lib/uyelik';

const KIMLIK = /^[0-9a-f-]{36}$/, TURLER = ['hazir', 'teklif', 'cevap', 'ayrildi'];

// POST { oturum, tip, hedef?, sdp? } Görüntülü görüşmeyi kurmak için iki tarayıcının birbirine bıraktığı not.
// Her tarafın yalnızca son notu saklanır; karşı taraf bunu oda yoklamasında alır. Görüşme bitince silinir.
export const onRequestPost: UyeIslev = async ({ request, env, data, params }) => {
  const uye = data.uye!, t = simdi();
  const r = await env.DB.prepare('SELECT * FROM randevular WHERE id = ?1 AND (danisan_id = ?2 OR astrolog_id = ?2)').bind(String(params.id), uye.id).first<Randevu>();
  if (!r) return hata('Randevu bulunamadı', 404);
  if (r.tur !== 'goruntulu') return hata('Bu randevu yazışmalı', 409);
  if (odaDurumu(r, t) !== 'acik' || t < r.baslangic) return hata('Görüntülü görüşme randevu saatinde başlar', 409);
  const g = await govde(request), tip = String(g.tip), oturum = String(g.oturum), hedef = String(g.hedef ?? ''), sdp = String(g.sdp ?? '');
  if (!TURLER.includes(tip) || !KIMLIK.test(oturum) || (hedef && !KIMLIK.test(hedef)) || sdp.length > SINYAL_EN_UZUN) return hata('Bağlantı bilgisi hatalı');
  if (await cokDeneme(env, `sinyal:${uye.id}`, 60, 60)) return COK_DENEME();
  const ben = r.astrolog_id === uye.id ? 'astrolog' : 'danisan';
  // Kapanan eski sekmenin "ayrıldı" notu, yeni sekmenin notunu ezmesin.
  await env.DB.prepare(`INSERT INTO sinyaller VALUES (?1, ?2, ?3, ?4, 1)
    ON CONFLICT (randevu_id, kim) DO UPDATE SET oturum = ?3, metin = ?4, surum = surum + 1 WHERE ?5 <> 'ayrildi' OR oturum = ?3`)
    .bind(r.id, ben, oturum, JSON.stringify({ oturum, tip, hedef, sdp }), tip).run();
  return json(tip === 'hazir' ? { sunucular: await buzSunuculari(env, r.bitis - t) } : { tamam: true });
};
