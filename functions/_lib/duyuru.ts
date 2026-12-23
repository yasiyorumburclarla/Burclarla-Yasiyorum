// Yöneticinin yazdığı duyurular. Ücretsiz planda tek istekte az sayıda cihaza gönderilebildiği için parça parça ilerler:
// panel açıkken panel, kapalıyken beş dakikalık zamanlayıcı (isci/hatirlatma) sıradaki parçayı gönderir.
import type { DuyuruTuru } from '../../src/uygulama/bildirim-turleri';
import { type Abone, gonder } from './itme';
import type { UyeEnv } from './uyelik';

export type Duyuru = { id: string; tur: DuyuruTuru; burc: string; baslik: string; metin: string; adres: string; durum: 'gidiyor' | 'bitti' | 'durduruldu'; son: number; bitis_no: number; hedef: number; giden: number; olusturma: number };
const PARCA = 15;
export const HEDEF = (tur: DuyuruTuru) => `${tur === 'haftalik' ? 'haftalik' : 'tanitim'} = 1 AND (?1 = '' OR burc = ?1)`;

// Sıradaki parçayı gönderir. Gönderilecek bir şey kalmadıysa false döner.
export async function duyuruIlerlet(env: UyeEnv): Promise<boolean> {
  const d = await env.DB.prepare(`SELECT * FROM duyurular WHERE durum = 'gidiyor' ORDER BY olusturma LIMIT 1`).first<Duyuru>();
  if (!d) return false;
  const l = (await env.DB.prepare(`SELECT no, adres, p256dh, auth FROM aboneler WHERE ${HEDEF(d.tur)} AND no > ?2 AND no <= ?3 ORDER BY no LIMIT ${PARCA}`).bind(d.burc, d.son, d.bitis_no).all<Abone>()).results;
  // Önce sıra ayrılır, sonra gönderilir: panel ile zamanlayıcı aynı anda çalışsa da kimseye iki kez gitmez.
  const s = await env.DB.prepare(`UPDATE duyurular SET son = ?1, durum = ?2 WHERE id = ?3 AND son = ?4 AND durum = 'gidiyor'`).bind(l.at(-1)?.no ?? d.son, l.length < PARCA ? 'bitti' : 'gidiyor', d.id, d.son).run();
  if (!s.meta.changes) return true;
  const n = await gonder(env, l, { baslik: d.baslik, metin: d.metin, adres: d.adres, etiket: `duyuru-${d.id}` });
  if (n) await env.DB.prepare('UPDATE duyurular SET giden = giden + ? WHERE id = ?').bind(n, d.id).run();
  return true;
}
