import { iptalIadesi, para } from '../../../src/uye/randevu';
import { hata, json } from '../../_lib/ortak';
import { iadeMetni, type Randevu, randevuHaberi, randevuTazele, uyeGorunumu } from '../../_lib/randevu';
import { govde, kayitYaz, simdi, type Uye, type UyeEnv, type UyeIslev, yoneticiyeHaber } from '../../_lib/uyelik';

const oku = (env: UyeEnv, id: unknown, uyeId: string) =>
  env.DB.prepare(`SELECT * FROM randevular WHERE id = ?1 AND (danisan_id = ?2 OR (astrolog_id = ?2 AND durum NOT IN ('odeme_bekliyor', 'suresi_doldu')))`).bind(String(id), uyeId).first<Randevu>();

export const onRequestGet: UyeIslev = async ({ env, data, params }) => {
  const id = data.uye!.id;
  await randevuTazele(env);
  const r = await oku(env, params.id, id);
  if (!r) return hata('Randevu bulunamadı', 404);
  // Doğum bilgilerini yalnızca randevunun astroloğu, ödeme sonrasından sorun bildirme süresinin sonuna kadar görür.
  const gorur = r.astrolog_id === id && ['onaylandi', 'tamamlandi'].includes(r.durum) && simdi() <= r.bitis + r.itiraz_gun * 86400;
  const d = gorur ? await env.DB.prepare('SELECT dogum_tarihi, dogum_saati, dogum_yeri FROM uyeler WHERE id = ?').bind(r.danisan_id).first<Uye>() : null;
  return json({ ...uyeGorunumu(r, id), dogum: d && { tarih: d.dogum_tarihi, saat: d.dogum_saati, yer: d.dogum_yeri } });
};

// POST { eylem: 'ode' | 'iptal' | 'sorun', mesaj?, iade? }
export const onRequestPost: UyeIslev = async ({ request, env, data, params, waitUntil }) => {
  const uye = data.uye!, g = await govde(request), t = simdi(), kok = new URL(request.url).origin, mesaj = String(g.mesaj ?? '').trim().slice(0, 1000);
  await randevuTazele(env);
  const r = await oku(env, params.id, uye.id);
  if (!r) return hata('Randevu bulunamadı', 404);
  const benAstrolog = r.astrolog_id === uye.id, DEGISTI = () => hata('Randevu bu arada değişti. Sayfayı yenile.', 409);
  // Sürüm koşulu, iki işlemin aynı anda birbirinin üzerine yazmasını engeller.
  const guncelle = (set: string, ...d: unknown[]) => env.DB.prepare(`UPDATE randevular SET ${set}, surum = surum + 1 WHERE id = ? AND surum = ?`).bind(...d, r.id, r.surum).run();

  if (g.eylem === 'ode') {
    if (benAstrolog || r.durum !== 'odeme_bekliyor') return hata(r.durum === 'suresi_doldu' ? 'Ayrılan süre doldu. Saati yeniden seç.' : 'Bu randevu için ödeme beklenmiyor', 409);
    // Gerçek ödeme bağlanınca: burada sağlayıcının ödeme sonucu sunucudan doğrulanmalı ve deneme = 0 yazılmalı.
    if (!(await guncelle(`durum = 'onaylandi', odeme_zaman = ?, deneme = 1`, t)).meta.changes) return DEGISTI();
    await kayitYaz(env, 'danışan', 'Deneme ödemesi yapıldı', r.id).run();
    waitUntil(randevuHaberi(env, kok, r, 'Randevun onaylandı', `${r.astrolog_ad} ile randevun onaylandı.`, `${r.danisan_ad} senden randevu aldı. Doğum bilgileri randevu sayfasında.`));
    return json({ tamam: true });
  }
  if (g.eylem === 'iptal') {
    if (!benAstrolog && r.durum === 'odeme_bekliyor') return (await guncelle(`durum = 'suresi_doldu'`)).meta.changes ? json({ tamam: true }) : DEGISTI();
    if (r.durum !== 'onaylandi' || r.baslangic <= t) return hata('Bu randevu artık iptal edilemez', 409);
    if (benAstrolog && !mesaj) return hata('Danışana iptal nedenini yaz');
    const iade = benAstrolog ? r.tutar : iptalIadesi(r, t);
    // Danışan ekranda gördüğü tutarı onaylar; bu arada ücretsiz iptal süresi geçtiyse yeniden sorulur.
    if (!benAstrolog && g.iade !== iade) return hata(`İade tutarı değişti: ${para(iade)}. Sayfayı yenileyip tekrar dene.`, 409);
    if (!(await guncelle('durum = ?, iade = ?, aciklama = ?', benAstrolog ? 'iptal_astrolog' : 'iptal_danisan', iade, mesaj)).meta.changes) return DEGISTI();
    await kayitYaz(env, benAstrolog ? 'astrolog' : 'danışan', `Randevu iptal edildi, iade ${para(iade)}`, r.id).run();
    waitUntil(randevuHaberi(env, kok, r, 'Randevu iptal edildi', `${benAstrolog ? `${r.astrolog_ad} randevuyu iptal etti.` : 'Randevunu iptal ettin.'} ${iadeMetni(r, iade)}`, benAstrolog ? 'Randevuyu iptal ettin.' : `${r.danisan_ad} randevuyu iptal etti.`));
    return json({ tamam: true });
  }
  if (g.eylem === 'sorun') {
    if (!uyeGorunumu(r, uye.id).sorunBildirilebilir) return hata('Bu randevu için sorun bildirilemez', 409);
    if (mesaj.length < 10) return hata('Ne olduğunu birkaç kelimeyle anlat');
    if (!(await guncelle(`sorun = ?, sorun_kim = ?, sorun_durum = 'acik'`, mesaj, benAstrolog ? 'astrolog' : 'danisan')).meta.changes) return DEGISTI();
    await kayitYaz(env, benAstrolog ? 'astrolog' : 'danışan', 'Sorun bildirildi', r.id).run();
    waitUntil(yoneticiyeHaber(env, kok, 'Bir randevu için sorun bildirildi', `randevu/${r.id}`));
    return json({ tamam: true });
  }
  return hata('Bilinmeyen işlem');
};
