// Beş dakikada bir zamanlayıcı çağırır (isci/hatirlatma): randevu hatırlatmaları ve yarım kalan duyurular.
// Herkese açık olması sorun değildir: yalnızca zamanı gelmiş işi yapar ve her hatırlatma bir kez gider.
import { HIZMET } from '../../src/data/hizmetler';
import { ODA_ERKEN, trSaat } from '../../src/uye/randevu';
import { duyuruIlerlet } from '../_lib/duyuru';
import { uyeyeBildir } from '../_lib/itme';
import { json } from '../_lib/ortak';
import type { Randevu } from '../_lib/randevu';
import { bagliMi, semaHazirla, simdi, type UyeEnv } from '../_lib/uyelik';

export const onRequestPost: PagesFunction<UyeEnv> = async ({ env }) => {
  if (!bagliMi(env)) return json({ devam: false });
  await semaHazirla(env.DB);
  const t = simdi();
  const l = await env.DB.prepare(`SELECT r.*, CASE WHEN r.baslangic - ?1 <= ${ODA_ERKEN} THEN 'oda' ELSE 'saat' END AS an FROM randevular r
    WHERE r.durum = 'onaylandi' AND r.bitis > ?1 AND r.baslangic > ?1 AND r.baslangic <= ?1 + 3600
      AND EXISTS (SELECT 1 FROM aboneler a WHERE a.uye_id IN (r.danisan_id, r.astrolog_id) AND a.randevu = 1)
      AND NOT EXISTS (SELECT 1 FROM hatirlatmalar h WHERE h.randevu_id = r.id AND h.baslangic = r.baslangic AND h.an = CASE WHEN r.baslangic - ?1 <= ${ODA_ERKEN} THEN 'oda' ELSE 'saat' END)
    ORDER BY r.baslangic LIMIT 4`).bind(t).all<Randevu & { an: 'oda' | 'saat' }>();
  for (const r of l.results) {
    const benim = await env.DB.prepare('INSERT INTO hatirlatmalar VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(r.id, r.baslangic, r.an).run();
    if (!benim.meta.changes) continue;
    // Kilit ekranında görünebileceği için karşı tarafın adı yazılmaz.
    const ne = `${HIZMET[r.tur].ad}, ${r.sure} dakika.`, saat = trSaat(r.baslangic).replace(':', '.');
    const b = r.an === 'oda' ? { baslik: 'Görüşme odan açıldı', metin: `Görüşmen saat ${saat} için ayarlı. ${ne}`, adres: `/hesabim/#oda/${r.id}` } : { baslik: `Randevun saat ${saat}`, metin: `${ne} Oda 10 dakika önce açılır.`, adres: `/hesabim/#randevu/${r.id}` };
    await Promise.all([r.danisan_id, r.astrolog_id].map((u) => uyeyeBildir(env, u, 'randevu', { ...b, etiket: `randevu-${r.id}` }, r.baslangic - t)));
  }
  if (l.results.length) return json({ devam: true }); // işlem sınırı dolmasın diye duyurular sonraki çağrıya kalır
  await env.DB.prepare('DELETE FROM hatirlatmalar WHERE baslangic < ?').bind(t - 86400).run();
  return json({ devam: await duyuruIlerlet(env) });
};
