import { iptalIadesi, para, YORUM_EN_UZUN } from '../../../src/uye/randevu';
import { havaleBul, havaleGorunumu, havaleVazgec } from '../../_lib/havale';
import { hata, json } from '../../_lib/ortak';
import { iadeMetni, type Randevu, randevuHaberi, randevuTazele, uyeGorunumu } from '../../_lib/randevu';
import { kisaAd } from '../../_lib/yorum';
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
  const yorum = await env.DB.prepare('SELECT puan, metin, yanit, gizli, gizli_neden, zaman FROM yorumlar WHERE randevu_id = ?').bind(r.id).first(), g = uyeGorunumu(r, id);
  const yanit = r.sorun_durum === 'acik' ? await env.DB.prepare('SELECT metin FROM sorun_yanit WHERE randevu_id = ?').bind(r.id).first<{ metin: string }>() : null;
  const sorun = r.sorun_durum === 'acik' ? { metin: r.sorun, benim: (r.sorun_kim === 'astrolog') === (r.astrolog_id === id), yanit: yanit?.metin || '' } : null;
  return json({ ...g, sorun, puanlanabilir: g.puanlanabilir && !yorum, yorum, havale: r.danisan_id === id ? await havaleGorunumu(env, await havaleBul(env, r.id), ['odeme_bekliyor', 'suresi_doldu'].includes(r.durum)) : null, dogum: d && { tarih: d.dogum_tarihi, saat: d.dogum_saati, yer: d.dogum_yeri } });
};

// POST { eylem: 'iptal' | 'sorun' | 'degerlendir' | 'yanit' | 'sorun_yanit', mesaj?, iade?, puan? }
export const onRequestPost: UyeIslev = async ({ request, env, data, params, waitUntil }) => {
  const uye = data.uye!, g = await govde(request), t = simdi(), kok = new URL(request.url).origin, mesaj = String(g.mesaj ?? '').trim().slice(0, 1000);
  await randevuTazele(env);
  const r = await oku(env, params.id, uye.id);
  if (!r) return hata('Randevu bulunamadı', 404);
  const benAstrolog = r.astrolog_id === uye.id, DEGISTI = () => hata('Randevu bu arada değişti. Sayfayı yenile.', 409);
  // Sürüm koşulu, iki işlemin aynı anda birbirinin üzerine yazmasını engeller.
  const guncelle = (set: string, ...d: unknown[]) => env.DB.prepare(`UPDATE randevular SET ${set}, surum = surum + 1 WHERE id = ? AND surum = ?`).bind(...d, r.id, r.surum).run();

  if (g.eylem === 'iptal') {
    if (!benAstrolog && r.durum === 'odeme_bekliyor') {
      if (!(await havaleVazgec(env, r.id).run()).meta.changes) return hata('Ödemeyi yaptığını bildirdin. Kontrol edilince iptal edebilirsin.', 409);
      return (await guncelle(`durum = 'suresi_doldu'`)).meta.changes ? json({ tamam: true }) : DEGISTI();
    }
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
    waitUntil(yoneticiyeHaber(env, kok, 'Bir randevu için sorun bildirildi', `sorunlar/${r.id}`));
    waitUntil(randevuHaberi(env, kok, r, 'Randevu için sorun bildirildi', benAstrolog ? 'Astrolog bu görüşme için sorun bildirdi. Randevu sayfasından yanıt yazabilirsin.' : 'Bildirimin bize ulaştı.', benAstrolog ? 'Bildirimin bize ulaştı.' : 'Danışan bu görüşme için sorun bildirdi. Randevu sayfasından yanıt yazabilirsin.'));
    return json({ tamam: true });
  }
  if (g.eylem === 'sorun_yanit') {
    if (r.sorun_durum !== 'acik' || (r.sorun_kim === 'astrolog') === benAstrolog) return hata('Yanıtlanacak bir sorun bildirimi yok', 409);
    if (mesaj.length < 10) return hata('Ne olduğunu birkaç kelimeyle anlat');
    const s = await env.DB.prepare('INSERT INTO sorun_yanit VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(r.id, mesaj, t).run();
    if (!s.meta.changes) return hata('Bu bildirimi zaten yanıtladın', 409);
    await kayitYaz(env, benAstrolog ? 'astrolog' : 'danışan', 'Sorun bildirimi yanıtlandı', r.id).run();
    waitUntil(yoneticiyeHaber(env, kok, 'Sorun bildirimine yanıt geldi', `sorunlar/${r.id}`));
    return json({ tamam: true });
  }
  if (g.eylem === 'degerlendir') {
    if (!uyeGorunumu(r, uye.id).puanlanabilir) return hata('Bu görüşme değerlendirilemez', 409);
    if (!Number.isInteger(g.puan) || g.puan < 1 || g.puan > 5) return hata('1 ile 5 arasında puan ver');
    const s = await env.DB.prepare(`INSERT INTO yorumlar (randevu_id, danisan_id, astrolog_id, ad, puan, metin, zaman) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`)
      .bind(r.id, uye.id, r.astrolog_id, kisaAd(r.danisan_ad), g.puan, mesaj.slice(0, YORUM_EN_UZUN), t).run();
    if (!s.meta.changes) return hata('Bu görüşmeyi zaten değerlendirdin', 409);
    await kayitYaz(env, 'danışan', `Görüşme değerlendirildi, ${g.puan} yıldız`, r.id).run();
    return json({ tamam: true });
  }
  if (g.eylem === 'yanit') {
    if (!benAstrolog) return hata('Yalnızca astrolog yanıt yazabilir', 403);
    if (!mesaj) return hata('Yanıtını yaz');
    const s = await env.DB.prepare(`UPDATE yorumlar SET yanit = ?, yanit_zaman = ? WHERE randevu_id = ? AND yanit = ''`).bind(mesaj.slice(0, YORUM_EN_UZUN), t, r.id).run();
    if (!s.meta.changes) return hata('Yanıtlanacak değerlendirme yok ya da zaten yanıtladın', 409);
    await kayitYaz(env, 'astrolog', 'Değerlendirmeye yanıt yazıldı', r.id).run();
    return json({ tamam: true });
  }
  return hata('Bilinmeyen işlem');
};
