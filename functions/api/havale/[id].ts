import { HIZMET } from '../../../src/data/hizmetler';
import { bosSaatler, para, zamanYaz } from '../../../src/uye/randevu';
import { type Havale, HAVALE_TABLOSU, IADE_BORCU } from '../../_lib/havale';
import { hata, json } from '../../_lib/ortak';
import { DOLU, doluSaatler, type Randevu, randevuHaberi, randevuTazele, takvimAl } from '../../_lib/randevu';
import { type Reklam, reklamTazele, YER_TUTAN } from '../../_lib/reklam';
import { ayarlariOku, bagliMi, epostaGonder, govde, kayitYaz, simdi, type UyeEnv } from '../../_lib/uyelik';

type Satir = Havale & { borc: number };
const oku = async (env: UyeEnv, id: unknown) => {
  if (!bagliMi(env)) return null;
  await Promise.all([randevuTazele(env), reklamTazele(env)]);
  return env.DB.prepare(`SELECT h.*, ${IADE_BORCU} AS borc FROM ${HAVALE_TABLOSU} WHERE h.id = ?`).bind(String(id)).first<Satir>();
};
const randevuOku = (env: UyeEnv, id: string) => env.DB.prepare('SELECT * FROM randevular WHERE id = ?').bind(id).first<Randevu>();
const reklamOku = (env: UyeEnv, id: string) => env.DB.prepare('SELECT * FROM reklamlar WHERE id = ?').bind(id).first<Reklam>();

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, params }) => {
  const h = await oku(env, params.id);
  if (!h) return hata('Sipariş bulunamadı', 404);
  const { uye_id, ...x } = h, t = simdi(), u = await env.DB.prepare('SELECT email FROM uyeler WHERE id = ?').bind(uye_id).first<{ email: string }>();
  let ne = '', ayrili = false, saatler: number[] = [];
  if (h.tur === 'randevu') {
    const r = await randevuOku(env, h.hedef);
    if (r) {
      ne = `${r.astrolog_ad}, ${zamanYaz(r.baslangic)}, ${HIZMET[r.tur].ad.toLocaleLowerCase('tr')}, ${r.sure} dakika`;
      ayrili = r.durum === 'odeme_bekliyor';
      // Ayrılan süre dolduysa yeni saat önerilebilir.
      if (r.durum === 'suresi_doldu' && r.astrolog_id !== 'silindi') {
        const k = await takvimAl(env, r.astrolog_id), dolu = [...await doluSaatler(env, r.astrolog_id), ...await doluSaatler(env, r.danisan_id)];
        if (k) saatler = bosSaatler(k, r.sure, dolu, t).flatMap((g) => g.saatler).slice(0, 300);
        if (saatler.includes(r.baslangic)) saatler = [r.baslangic, ...saatler.filter((s) => s !== r.baslangic)];
      }
    }
  } else {
    const r = await reklamOku(env, h.hedef);
    if (r) { ne = `Video reklamı, ${r.gun} gün`; ayrili = r.durum === 'odeme_bekliyor'; }
  }
  return json({ ...x, email: u?.email || '', ne, ayrili, saatler });
};

// POST { eylem: 'onayla' | 'gelmedi' | 'iade' | 'iade_gonderildi', baslangic?, tutar?, mesaj? }
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, params, data, waitUntil }) => {
  const h = await oku(env, params.id);
  if (!h) return hata('Sipariş bulunamadı', 404);
  const g = await govde(request), t = simdi(), DB = env.DB, kok = new URL(request.url).origin, kim = String(data.kullanici || 'yönetici');
  const DEGISTI = () => hata('Sipariş bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  const haber = (konu: string, metin: string) => waitUntil((async () => {
    const u = await DB.prepare('SELECT email FROM uyeler WHERE id = ?').bind(h.uye_id).first<{ email: string }>();
    if (u) await epostaGonder(env, u.email, konu, metin, { ad: 'Hesabımı aç', adres: `${kok}/hesabim/${h.tur === 'randevu' ? `#randevu/${h.hedef}` : '#reklam'}` });
  })());

  if (g.eylem === 'iade_gonderildi') {
    if (h.borc <= 0 || g.tutar !== h.borc) return hata('İade tutarı değişti. Sayfayı yenileyip tekrar bak.', 409);
    const s = await DB.prepare('UPDATE havaleler SET iade_gonderilen = iade_gonderilen + ? WHERE id = ? AND iade_gonderilen = ?').bind(h.borc, h.id, h.iade_gonderilen).run();
    if (!s.meta.changes) return DEGISTI();
    await kayitYaz(env, kim, `İade gönderildi olarak işaretlendi, ${para(h.borc)}`, h.hedef).run();
    haber('İaden gönderildi', `${h.kod} kodlu siparişin için ${para(h.borc)} iade, paranın geldiği hesaba gönderildi.`);
    return json({ tamam: true });
  }
  if (h.durum === 'onaylandi' || h.durum === 'iade') return hata('Bu sipariş zaten sonuçlandı', 409);

  if (g.eylem === 'gelmedi') {
    const [s] = await DB.batch([
      DB.prepare(`UPDATE havaleler SET durum = 'gelmedi' WHERE id = ? AND durum = 'bekliyor'`).bind(h.id),
      DB.prepare(`UPDATE ${h.tur === 'randevu' ? 'randevular' : 'reklamlar'} SET durum = 'suresi_doldu', surum = surum + 1 WHERE id = ? AND durum = 'odeme_bekliyor'`).bind(h.hedef),
      kayitYaz(env, kim, `Havale hesapta bulunamadı, ${h.kod}`, h.hedef),
    ]);
    if (!s.meta.changes) return DEGISTI();
    haber('Havalen bulunamadı', `${h.kod} kodlu siparişin için ödeme hesabımızda görünmüyor. Gönderdiysen dekontunla bize yaz.`);
    return json({ tamam: true });
  }
  if (g.eylem === 'iade') {
    const [s] = await DB.batch([
      DB.prepare(`UPDATE havaleler SET durum = 'iade', onay = ? WHERE id = ? AND durum = ?`).bind(t, h.id, h.durum),
      DB.prepare(`UPDATE ${h.tur === 'randevu' ? 'randevular' : 'reklamlar'} SET durum = 'suresi_doldu', surum = surum + 1 WHERE id = ? AND durum = 'odeme_bekliyor'`).bind(h.hedef),
      kayitYaz(env, kim, `Para geldi, iade edilecek: ${para(h.tutar)}`, h.hedef),
    ]);
    if (!s.meta.changes) return DEGISTI();
    haber('Ödemen iade edilecek', `${h.kod} kodlu siparişin tamamlanamadı. ${para(h.tutar)} paranın geldiği hesaba iade edilecek.`);
    return json({ tamam: true });
  }
  if (g.eylem !== 'onayla') return hata('Bilinmeyen işlem');

  // Sipariş ancak randevu ya da reklam gerçekten kesinleşirse onaylı sayılır (aynı işlem kümesinde).
  const onayla = (tablo: string) => DB.prepare(`UPDATE havaleler SET durum = 'onaylandi', onay = ?1 WHERE id = ?2 AND durum = ?3 AND EXISTS (SELECT 1 FROM ${tablo} WHERE id = ?4 AND odeme_zaman = ?1 AND durum IN ('onaylandi', 'incelemede'))`).bind(t, h.id, h.durum, h.hedef);
  if (h.tur === 'randevu') {
    const r = await randevuOku(env, h.hedef);
    if (!r) return hata('Randevu bulunamadı', 404);
    let bas = r.baslangic;
    if (r.durum !== 'odeme_bekliyor') {
      const k = r.durum === 'suresi_doldu' ? await takvimAl(env, r.astrolog_id) : null;
      bas = Number(g.baslangic);
      if (!k || !bosSaatler(k, r.sure, await doluSaatler(env, r.astrolog_id), t).some((x) => x.saatler.includes(bas))) return hata('Ayrılan süre doldu. Boş bir saat seç ya da iade et.', 409);
    }
    const [s] = await DB.batch([
      DB.prepare(`UPDATE randevular SET durum = 'onaylandi', odeme_zaman = ?1, deneme = ?2, baslangic = ?3, bitis = ?4, surum = surum + 1 WHERE id = ?5 AND surum = ?6
        AND NOT EXISTS (SELECT 1 FROM randevular x WHERE x.id <> ?5 AND ${DOLU} AND x.baslangic < ?4 AND x.bitis > ?3 AND (x.astrolog_id IN (?7, ?8) OR x.danisan_id IN (?7, ?8)))`)
        .bind(t, h.deneme, bas, bas + r.sure * 60, r.id, r.surum, r.astrolog_id, r.danisan_id),
      onayla('randevular'),
      kayitYaz(env, kim, `Havale onay işlemi, ${h.kod}`, h.hedef),
    ]);
    if (!s.meta.changes) return hata('Bu saat bu arada doldu ya da randevu değişti. Sayfayı yenile.', 409);
    const yeni = { ...r, baslangic: bas, deneme: h.deneme };
    waitUntil(randevuHaberi(env, kok, yeni, 'Randevun onaylandı', `Ödemen alındı, ${r.astrolog_ad} ile randevun onaylandı.`, `${r.danisan_ad} senden randevu aldı. Doğum bilgileri randevu sayfasında.`));
    return json({ tamam: true });
  }
  const r = await reklamOku(env, h.hedef), { kurallar } = await ayarlariOku(env);
  if (!r) return hata('Reklam bulunamadı', 404);
  if (!['odeme_bekliyor', 'suresi_doldu'].includes(r.durum) || !(await DB.prepare('SELECT 1 FROM belgeler WHERE id = ?').bind(r.video).first())) return hata('Bu reklam artık yayınlanamaz. Ödemeyi iade et.', 409);
  const [s] = await DB.batch([
    DB.prepare(`UPDATE reklamlar SET durum = 'incelemede', odeme_zaman = ?1, deneme = ?2, surum = surum + 1 WHERE id = ?3 AND surum = ?4
      AND (durum = 'odeme_bekliyor' OR ((SELECT COUNT(*) FROM reklamlar WHERE ${YER_TUTAN}) < ?5 AND NOT EXISTS (SELECT 1 FROM reklamlar WHERE uye_id = ?6 AND ${YER_TUTAN})))`)
      .bind(t, h.deneme, r.id, r.surum, kurallar.reklamEnCok, r.uye_id),
    onayla('reklamlar'),
    kayitYaz(env, kim, `Havale onay işlemi, ${h.kod}`, h.hedef),
  ]);
  if (!s.meta.changes) return hata('Ana sayfada boş yer yok ya da reklam değişti. Yer açılınca onayla ya da iade et.', 409);
  haber('Ödemen alındı', 'Video reklamının ödemesi onaylandı. Videonu inceliyoruz.');
  return json({ tamam: true });
};
