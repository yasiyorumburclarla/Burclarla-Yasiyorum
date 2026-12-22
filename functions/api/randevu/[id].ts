import { para, type RandevuDurumu, zamanYaz } from '../../../src/uye/randevu';
import { hata, json } from '../../_lib/ortak';
import { bosSaatOnerisi, CAKISMA_YOK, iadeMetni, type Randevu, randevuHaberi, randevuTazele } from '../../_lib/randevu';
import { bagliMi, govde, kayitYaz, simdi, type UyeEnv } from '../../_lib/uyelik';

const oku = async (env: UyeEnv, id: unknown) => {
  if (!bagliMi(env)) return null;
  await randevuTazele(env);
  return env.DB.prepare('SELECT * FROM randevular WHERE id = ?').bind(String(id)).first<Randevu>();
};

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, params }) => {
  const r = await oku(env, params.id);
  if (!r) return hata('Randevu bulunamadı', 404);
  const { konu, danisan_id, astrolog_id, ...x } = r;
  const tasinir = r.sorun_durum === 'acik' && !r.aktarim && !r.iade && r.bitis <= simdi();
  const [u, kayitlar, katilim, yanit, saatler] = await Promise.all([
    env.DB.prepare('SELECT id, email FROM uyeler WHERE id IN (?, ?)').bind(danisan_id, astrolog_id).all<{ id: string; email: string }>(),
    env.DB.prepare('SELECT zaman, kim, eylem FROM kayitlar WHERE hedef = ? ORDER BY id DESC LIMIT 30').bind(r.id).all(),
    env.DB.prepare('SELECT kim, giris, son FROM katilimlar WHERE randevu_id = ?').bind(r.id).all(),
    env.DB.prepare('SELECT metin, zaman FROM sorun_yanit WHERE randevu_id = ?').bind(r.id).first(),
    tasinir ? bosSaatOnerisi(env, r) : [],
  ]);
  const email = (id: string) => u.results.find((y) => y.id === id)?.email || '';
  return json({ ...x, danisan_email: email(danisan_id), astrolog_email: email(astrolog_id), kayitlar: kayitlar.results, katilim: katilim.results, sorun_yanit: yanit, tasinir, saatler });
};

const GECMIS: RandevuDurumu[] = ['onaylandi', 'tamamlandi'];
// POST { eylem: 'iptal' | 'danisan_gelmedi' | 'astrolog_gelmedi' | 'iade' | 'sorun_kapat' | 'yeni_saat', surum, mesaj, yuzde?, baslangic? }
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, params, data, waitUntil }) => {
  const r = await oku(env, params.id);
  if (!r) return hata('Randevu bulunamadı', 404);
  const g = await govde(request), mesaj = String(g.mesaj ?? '').trim().slice(0, 1000), t = simdi();
  if (g.surum !== r.surum) return hata('Randevu bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  if (!mesaj) return hata('Açıklama yaz. Danışan ve astrolog görür.');
  // Yapılamayan görüşme, aynı ücretle yeni bir saate taşınır. Sorun kaydı geçmişte kalır, yeni saatte tekrar bildirilebilir.
  if (g.eylem === 'yeni_saat') {
    const bas = Number(g.baslangic);
    if (r.sorun_durum !== 'acik' || r.aktarim || r.iade || r.bitis > t) return hata('Bu randevu yeni bir saate taşınamaz', 409);
    if (!(await bosSaatOnerisi(env, r)).includes(bas)) return hata('Bu saat artık boş değil. Başka bir saat seç.', 409);
    const kosul = 'EXISTS (SELECT 1 FROM randevular WHERE id = ?1 AND surum = ?2)';
    const [s] = await env.DB.batch([
      env.DB.prepare(`UPDATE randevular SET durum = 'onaylandi', baslangic = ?3, bitis = ?4, aciklama = ?2, sorun = '', sorun_kim = '', sorun_durum = '', surum = surum + 1 WHERE id = ?5 AND surum = ?6 AND ${CAKISMA_YOK} AND ?1 > 0`)
        .bind(t, mesaj, bas, bas + r.sure * 60, r.id, r.surum, r.astrolog_id, r.danisan_id),
      env.DB.prepare(`DELETE FROM katilimlar WHERE randevu_id = ?1 AND ${kosul}`).bind(r.id, r.surum + 1),
      env.DB.prepare(`DELETE FROM sorun_yanit WHERE randevu_id = ?1 AND ${kosul}`).bind(r.id, r.surum + 1),
    ]);
    if (!s.meta.changes) return hata('Bu saat bu arada doldu ya da randevu değişti. Sayfayı yenile.', 409);
    await kayitYaz(env, String(data.kullanici || 'yönetici'), `Sorun üzerine yeni saat verildi: ${zamanYaz(bas)}`, r.id).run();
    waitUntil(randevuHaberi(env, new URL(request.url).origin, { ...r, baslangic: bas }, 'Randevunun saati değişti', mesaj, mesaj));
    return json({ tamam: true });
  }
  let durum: RandevuDurumu = r.durum, iade = r.iade, eylem = '';
  if (g.eylem === 'iptal') {
    if (r.durum !== 'onaylandi') return hata('Yalnızca yaklaşan randevu iptal edilebilir', 409);
    durum = 'iptal_yonetim'; iade = r.tutar; eylem = 'Randevu yönetimce iptal edildi';
  } else if (g.eylem === 'danisan_gelmedi' || g.eylem === 'astrolog_gelmedi') {
    if (!GECMIS.includes(r.durum) || r.baslangic > t) return hata('Bu işlem randevu saati geçince yapılabilir', 409);
    if (g.eylem === 'danisan_gelmedi') { if (r.iade) return hata('İade yapılmış randevuda danışan gelmedi denemez', 409); durum = 'gelmedi_danisan'; eylem = 'Danışan gelmedi olarak işaretlendi'; } else { durum = 'gelmedi_astrolog'; iade = r.tutar; eylem = 'Astrolog gelmedi olarak işaretlendi'; }
  } else if (g.eylem === 'iade') {
    const y = Number(g.yuzde);
    if (!r.odeme_zaman || !Number.isInteger(y) || y < 1 || y > 100) return hata('İade oranı 1 ile 100 arasında olmalı');
    if (r.durum === 'onaylandi') return hata('Yaklaşan randevuda iade için randevuyu iptal et', 409);
    iade = Math.round((r.tutar * y) / 100);
    if (iade <= r.iade) return hata(`Zaten ${para(r.iade)} iade edildi. Daha yüksek bir oran seç.`, 409);
    eylem = 'İade yapıldı';
  } else if (g.eylem === 'sorun_kapat') {
    if (r.sorun_durum !== 'acik') return hata('Açık bir sorun yok', 409);
    eylem = 'Sorun kapatıldı';
  } else return hata('Bilinmeyen işlem');
  if (iade !== r.iade || durum !== r.durum) {
    if (r.aktarim) return hata('Bu randevunun ücreti astroloğa aktarıldı, artık değiştirilemez', 409);
  }
  const s = await env.DB.prepare(`UPDATE randevular SET durum = ?, iade = ?, aciklama = ?, sorun_durum = CASE WHEN sorun_durum = 'acik' THEN 'kapandi' ELSE sorun_durum END, surum = surum + 1 WHERE id = ? AND surum = ?`).bind(durum, iade, mesaj, r.id, r.surum).run();
  if (!s.meta.changes) return hata('Randevu bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  await kayitYaz(env, String(data.kullanici || 'yönetici'), eylem + (iade !== r.iade ? `, toplam iade ${para(iade)}` : ''), r.id).run();
  waitUntil(randevuHaberi(env, new URL(request.url).origin, r, 'Randevunla ilgili karar', `${mesaj} ${iade ? iadeMetni(r, iade) : ''}`, mesaj));
  return json({ tamam: true });
};
