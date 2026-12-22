import { HAVALE_TABLOSU, IADE_BORCU } from '../_lib/havale';
import { json } from '../_lib/ortak';
import { randevuTazele } from '../_lib/randevu';
import { reklamTazele } from '../_lib/reklam';
import { bagliMi, simdi, type UyeEnv } from '../_lib/uyelik';

// Son 90 günün siparişleri; kontrol bekleyen ve iadesi gönderilmeyenler yaşına bakılmadan gelir.
export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ bagli: false, liste: [] });
  await Promise.all([randevuTazele(env), reklamTazele(env)]);
  const r = await env.DB.prepare(`SELECT h.id, h.kod, h.tur, h.ad, h.tutar, h.durum, h.bildirim, h.deneme, h.olusturma, ${IADE_BORCU} AS borc, r.astrolog_ad, r.baslangic, COALESCE(r.durum, k.durum) AS hedef_durum
    FROM ${HAVALE_TABLOSU} WHERE h.olusturma > ? OR (h.durum = 'bekliyor' AND h.bildirim IS NOT NULL) OR ${IADE_BORCU} > 0 ORDER BY COALESCE(h.bildirim, h.olusturma) DESC LIMIT 500`).bind(simdi() - 90 * 86400).all();
  return json({ bagli: true, liste: r.results });
};
