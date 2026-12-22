import { dogumOku } from '../../src/uye/ortak';
import { HAVALE_TABLOSU, IADE_BORCU } from '../_lib/havale';
import { DOLU, HAZIR, BEKLIYOR } from '../_lib/randevu';
import { hata, json } from '../_lib/ortak';
import { belgeleriAl, cerez, COK_DENEME, cokDeneme, govde, kayitYaz, sifreDogru, simdi, type UyeIslev } from '../_lib/uyelik';

// Üyenin sistemdeki tüm verisi (KVKK başvurusu gerektirmeden indirilebilir)
export const onRequestGet: UyeIslev = async ({ env, data }) => {
  const { tuz, sifre, ...uye } = data.uye!;
  const b = await env.DB.prepare('SELECT durum, alanlar, mesaj, gonderme, guncelleme FROM basvurular WHERE uye_id = ?').bind(uye.id).first<any>();
  const profil = await env.DB.prepare('SELECT * FROM profiller WHERE uye_id = ?').bind(uye.id).first();
  const randevular = await env.DB.prepare(`SELECT CASE WHEN astrolog_id = ?1 THEN 'astrolog' ELSE 'danışan' END AS rol, tur, sure, baslangic, durum, tutar, iade, deneme, olusturma,
    CASE WHEN danisan_id = ?1 THEN konu ELSE '' END AS konu, CASE WHEN (sorun_kim = 'astrolog') = (astrolog_id = ?1) THEN sorun ELSE '' END AS sorun FROM randevular WHERE danisan_id = ?1 OR astrolog_id = ?1 ORDER BY baslangic`).bind(uye.id).all();
  const mesajlar = await env.DB.prepare(`SELECT m.randevu_id, m.metin, m.zaman FROM mesajlar m JOIN randevular r ON r.id = m.randevu_id WHERE (r.danisan_id = ?1 AND m.kim = 'danisan') OR (r.astrolog_id = ?1 AND m.kim = 'astrolog') ORDER BY m.id`).bind(uye.id).all();
  const yorumlar = await env.DB.prepare('SELECT puan, metin, zaman FROM yorumlar WHERE danisan_id = ?').bind(uye.id).all();
  const havaleler = await env.DB.prepare('SELECT kod, tur, tutar, durum, bildirim, onay, iade_gonderilen, deneme, olusturma FROM havaleler WHERE uye_id = ?').bind(uye.id).all();
  const iban = await env.DB.prepare('SELECT iban, ad FROM ibanlar WHERE uye_id = ?').bind(uye.id).first();
  const reklamlar = await env.DB.prepare('SELECT site, baglantilar, durum, tutar, iade, gun, baslangic, bitis, mesaj, olusturma FROM reklamlar WHERE uye_id = ?').bind(uye.id).all();
  return json({ uye, basvuru: b && { ...b, alanlar: JSON.parse(b.alanlar) }, profil, belgeler: await belgeleriAl(env, uye.id), randevular: randevular.results, mesajlarim: mesajlar.results, reklamlar: reklamlar.results, degerlendirmelerim: yorumlar.results, havaleler: havaleler.results, iban }, 200, { 'content-disposition': 'attachment; filename="burclarla-yasiyorum-verilerim.json"' });
};

export const onRequestPut: UyeIslev = async ({ request, env, data }) => {
  const g = await govde(request);
  const ad = String(g.ad ?? '').trim().slice(0, 60);
  if (!ad) return hata('Adını yaz');
  // Astrolog doğum bilgisi girmeyebilir; danışan için hepsi zorunludur.
  const bos = data.uye!.rol === 'astrolog' && !g.dogumTarihi && !g.dogumSaati && !g.dogumYeri;
  const dogum = bos ? null : dogumOku(g);
  if (typeof dogum === 'string') return hata(dogum);
  await env.DB.prepare('UPDATE uyeler SET ad = ?, dogum_tarihi = ?, dogum_saati = ?, dogum_yeri = ? WHERE id = ?').bind(ad, dogum?.tarih ?? null, dogum?.saat ?? null, dogum?.yer ?? null, data.uye!.id).run();
  return json({ tamam: true });
};

// Hesabı, başvuruyu, profili ve belgeleri kalıcı olarak siler.
export const onRequestDelete: UyeIslev = async ({ request, env, data }) => {
  const id = data.uye!.id;
  if (await cokDeneme(env, `sifre:${id}`, 8, 900)) return COK_DENEME();
  if (!(await sifreDogru(data.uye, (await govde(request)).anahtar))) return hata('Şifren hatalı', 403);
  const acik = await env.DB.prepare(`SELECT SUM(${DOLU} AND bitis > ?1) AS randevu, SUM(sorun_durum = 'acik') AS sorun, SUM(astrolog_id = ?2 AND ((${HAZIR}) OR (${BEKLIYOR}))) AS odeme FROM randevular WHERE danisan_id = ?2 OR astrolog_id = ?2`).bind(simdi(), id).first<{ randevu: number; sorun: number; odeme: number }>();
  if (acik?.randevu) return hata('Yaklaşan randevun var. Önce onu iptal et ya da bitmesini bekle.', 409);
  if (acik?.sorun || acik?.odeme) return hata('Kapanmamış bir ödemen ya da sorun bildirimin var. Sonuçlanınca hesabını silebilirsin.', 409);
  const odeme = await env.DB.prepare(`SELECT 1 FROM ${HAVALE_TABLOSU} WHERE h.uye_id = ? AND ((h.durum = 'bekliyor' AND h.bildirim IS NOT NULL) OR ${IADE_BORCU} > 0)`).bind(id).first();
  if (odeme) return hata('Kontrol edilen bir havalen ya da gönderilmeyi bekleyen iaden var. Sonuçlanınca hesabını silebilirsin.', 409);
  await Promise.all((await belgeleriAl(env, id)).map((b) => env.BELGELER.delete(b.id)));
  await env.DB.batch([
    ...['belgeler', 'profiller', 'basvurular', 'takvimler', 'oturumlar', 'jetonlar', 'ibanlar'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE uye_id = ?`).bind(id)),
    env.DB.prepare(`DELETE FROM sinyaller WHERE randevu_id IN (SELECT id FROM randevular WHERE danisan_id = ?1 OR astrolog_id = ?1)`).bind(id),
    env.DB.prepare(`DELETE FROM mesajlar WHERE randevu_id IN (SELECT id FROM randevular WHERE danisan_id = ?1 OR astrolog_id = ?1)`).bind(id),
    env.DB.prepare('DELETE FROM yorumlar WHERE danisan_id = ?1 OR astrolog_id = ?1').bind(id),
    env.DB.prepare(`UPDATE reklamlar SET durum = CASE WHEN durum IN ('odeme_bekliyor', 'incelemede', 'yayinda') THEN 'kaldirildi' ELSE durum END, uye_id = 'silindi', ad = 'Silinmiş astrolog', site = '', baglantilar = '{}', surum = surum + 1 WHERE uye_id = ?`).bind(id),
    env.DB.prepare(`UPDATE havaleler SET uye_id = 'silindi', ad = 'Silinmiş üye' WHERE uye_id = ?`).bind(id),
    // Ödeme kaydı kalır, kişiyle bağı kesilir.
    env.DB.prepare(`UPDATE randevular SET danisan_id = 'silindi', danisan_ad = 'Silinmiş üye', konu = '', sorun = '' WHERE danisan_id = ?`).bind(id),
    env.DB.prepare(`UPDATE randevular SET astrolog_id = 'silindi', astrolog_ad = 'Silinmiş astrolog', sorun = '' WHERE astrolog_id = ?`).bind(id),
    env.DB.prepare('DELETE FROM uyeler WHERE id = ?').bind(id),
    kayitYaz(env, 'üye', 'Hesap silindi', id),
  ]);
  return json({ tamam: true }, 200, { 'set-cookie': cerez('', 0) });
};
