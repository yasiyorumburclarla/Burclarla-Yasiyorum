import { para } from '../../../src/uye/randevu';
import { hata, json } from '../../_lib/ortak';
import { type Reklam, reklamTazele } from '../../_lib/reklam';
import { bagliMi, epostaGonder, govde, kayitYaz, simdi, type UyeEnv } from '../../_lib/uyelik';

// POST { eylem: 'onayla' | 'reddet' | 'kaldir', surum, mesaj?, yuzde? }
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, params, data, waitUntil }) => {
  if (!bagliMi(env)) return hata('Veritabanı bağlı değil', 503);
  await reklamTazele(env);
  const r = await env.DB.prepare('SELECT * FROM reklamlar WHERE id = ?').bind(String(params.id)).first<Reklam>();
  if (!r) return hata('Reklam bulunamadı', 404);
  const g = await govde(request), mesaj = String(g.mesaj ?? '').trim().slice(0, 1000), t = simdi(), DB = env.DB;
  if (g.surum !== r.surum) return hata('Reklam bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  let is: D1PreparedStatement, eylem: string, haber: string;
  if (g.eylem === 'onayla') {
    if (r.durum !== 'incelemede') return hata('Yalnızca bekleyen reklam onaylanabilir', 409);
    is = DB.prepare(`UPDATE reklamlar SET durum = 'yayinda', baslangic = ?, bitis = ?, mesaj = '', surum = surum + 1 WHERE id = ? AND surum = ?`).bind(t, t + r.gun * 86400, r.id, r.surum);
    eylem = 'Reklam yayınlandı'; haber = `Videon ana sayfada yayına girdi. ${r.gun} gün boyunca görünecek.`;
  } else if (g.eylem === 'reddet' || g.eylem === 'kaldir') {
    const ret = g.eylem === 'reddet', yuzde = ret ? 100 : Number(g.yuzde);
    if (r.durum !== (ret ? 'incelemede' : 'yayinda')) return hata('Bu işlem reklamın şu anki durumunda yapılamaz', 409);
    if (!mesaj) return hata('Astroloğa nedenini yaz');
    if (!Number.isInteger(yuzde) || yuzde < 0 || yuzde > 100) return hata('İade oranı 0 ile 100 arasında olmalı');
    const iade = Math.round((r.tutar * yuzde) / 100);
    is = DB.prepare(`UPDATE reklamlar SET durum = ?, iade = ?, mesaj = ?, surum = surum + 1 WHERE id = ? AND surum = ?`).bind(ret ? 'reddedildi' : 'kaldirildi', iade, mesaj, r.id, r.surum);
    eylem = `${ret ? 'Reklam reddedildi' : 'Reklam yayından kaldırıldı'}, iade ${para(iade)}`; haber = `${ret ? 'Videon yayına alınmadı.' : 'Videon ana sayfadan kaldırıldı.'} İade tutarı ${para(iade)}.\n${mesaj}`;
  } else return hata('Bilinmeyen işlem');
  if (!(await is.run()).meta.changes) return hata('Reklam bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  await kayitYaz(env, String(data.kullanici || 'yönetici'), eylem, r.id).run();
  waitUntil((async () => {
    const u = await DB.prepare('SELECT email FROM uyeler WHERE id = ?').bind(r.uye_id).first<{ email: string }>();
    if (u) await epostaGonder(env, u.email, 'Video reklamınla ilgili karar', haber + (r.deneme ? '\nBu bir denemedir, ücret alınmadı.' : ''), { ad: 'Reklamımı aç', adres: `${new URL(request.url).origin}/hesabim/#reklam` });
  })());
  return json({ tamam: true });
};
