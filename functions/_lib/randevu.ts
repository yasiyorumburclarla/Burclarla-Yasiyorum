// Randevu sunucu yardımcıları. Ödeme havale iledir (functions/_lib/havale.ts); deneme açıkken gerçek hesap gösterilmez.
import { BOS_TAKVIM, bosSaatler, KONU_SAKLAMA_GUN, ODA_ERKEN, kesinti, para, puanVerilebilir, type RandevuDurumu, type Takvim, zamanYaz } from '../../src/uye/randevu';
import { HIZMET } from '../../src/data/hizmetler';
import type { HizmetTuru } from '../../src/uye/ortak';
import { uyeyeBildir } from './itme';
import { epostaGonder, simdi, type UyeEnv } from './uyelik';

export type Randevu = {
  id: string; danisan_id: string; astrolog_id: string; danisan_ad: string; astrolog_ad: string; tur: HizmetTuru; sure: number; baslangic: number; bitis: number;
  durum: RandevuDurumu; konu: string; tutma: number; tutar: number; komisyon: number; iptal_saat: number; gec_iade: number; itiraz_gun: number;
  odeme_zaman: number | null; deneme: number; iade: number; aktarim: number | null; aciklama: string;
  sorun: string; sorun_kim: string; sorun_durum: '' | 'acik' | 'kapandi'; surum: number; olusturma: number;
};
// Saati dolu tutan randevular. ?1 = şimdi
export const DOLU = `(durum = 'onaylandi' OR (durum = 'odeme_bekliyor' AND tutma > ?1))`;
// Astroloğa kalan tutar (kuruş); ortak.ts'teki kesinti() ile aynı yuvarlama
export const NET = `(tutar - iade - CAST(ROUND((tutar - iade) * komisyon / 100.0) AS INTEGER))`;
const KAZANC = `odeme_zaman IS NOT NULL AND iade < tutar AND durum IN ('tamamlandi', 'gelmedi_danisan', 'iptal_danisan')`;
// Astroloğa aktarılmaya hazır: sorun bildirme süresi doldu ve açık sorun yok. ?1 = şimdi
export const HAZIR = `${KAZANC} AND aktarim IS NULL AND sorun_durum <> 'acik' AND bitis + itiraz_gun * 86400 <= ?1`;
export const BEKLIYOR = `${KAZANC} AND aktarim IS NULL AND NOT (sorun_durum <> 'acik' AND bitis + itiraz_gun * 86400 <= ?1)`;

// Süresi dolan kayıtları günceller. Zamanlanmış görev olmadığı için listeler okunurken çağrılır.
export async function randevuTazele(env: UyeEnv) {
  const t = simdi();
  await env.DB.batch([
    env.DB.prepare(`UPDATE randevular SET durum = 'suresi_doldu', surum = surum + 1 WHERE durum = 'odeme_bekliyor' AND tutma <= ?`).bind(t),
    env.DB.prepare(`UPDATE randevular SET durum = 'tamamlandi', surum = surum + 1 WHERE durum = 'onaylandi' AND bitis <= ?`).bind(t),
    env.DB.prepare(`UPDATE randevular SET konu = '' WHERE konu <> '' AND bitis < ?`).bind(t - KONU_SAKLAMA_GUN * 86400),
    // Yazışma, sorun bildirme süresi dolunca kalıcı olarak silinir.
    env.DB.prepare(`DELETE FROM mesajlar WHERE randevu_id IN (SELECT m.randevu_id FROM (SELECT DISTINCT randevu_id FROM mesajlar) m JOIN randevular r ON r.id = m.randevu_id WHERE r.bitis + r.itiraz_gun * 86400 < ?)`).bind(t),
    env.DB.prepare(`DELETE FROM sinyaller WHERE randevu_id IN (SELECT s.randevu_id FROM sinyaller s JOIN randevular r ON r.id = s.randevu_id WHERE r.bitis <= ?)`).bind(t),
  ]);
}
export async function takvimAl(env: UyeEnv, uyeId: string): Promise<Takvim | null> {
  const r = await env.DB.prepare('SELECT alim, saatler, kapali FROM takvimler WHERE uye_id = ?').bind(uyeId).first<{ alim: number; saatler: string; kapali: string }>();
  return r && { ...BOS_TAKVIM, alim: Boolean(r.alim), saatler: JSON.parse(r.saatler), kapali: JSON.parse(r.kapali) };
}
export type AstrologAyar = { one_cikan: number; randevu: number; komisyon: number | null };
export const astrologAyari = async (env: UyeEnv, uyeId: string): Promise<AstrologAyar> =>
  (await env.DB.prepare('SELECT one_cikan, randevu, komisyon FROM astrolog_ayar WHERE uye_id = ?').bind(uyeId).first<AstrologAyar>()) || { one_cikan: 0, randevu: 1, komisyon: null };
// Randevuyu taşımak için iki tarafın da boş olduğu saatler
export async function bosSaatOnerisi(env: UyeEnv, r: Randevu) {
  if (r.astrolog_id === 'silindi') return [];
  const [k, a, d] = await Promise.all([takvimAl(env, r.astrolog_id), doluSaatler(env, r.astrolog_id), doluSaatler(env, r.danisan_id)]);
  return k ? bosSaatler(k, r.sure, [...a, ...d], simdi()).flatMap((g) => g.saatler).slice(0, 300) : [];
}
// Yeni saatte başka randevu yok. ?1 = şimdi, ?3 = başlangıç, ?4 = bitiş, ?5 = randevu, ?7 ve ?8 = iki taraf
export const CAKISMA_YOK = `NOT EXISTS (SELECT 1 FROM randevular x WHERE x.id <> ?5 AND ${DOLU} AND x.baslangic < ?4 AND x.bitis > ?3 AND (x.astrolog_id IN (?7, ?8) OR x.danisan_id IN (?7, ?8)))`;
export async function doluSaatler(env: UyeEnv, uyeId: string): Promise<[number, number][]> {
  const r = await env.DB.prepare(`SELECT baslangic, bitis FROM randevular WHERE ${DOLU} AND bitis > ?1 AND (astrolog_id = ?2 OR danisan_id = ?2)`).bind(simdi(), uyeId).all<{ baslangic: number; bitis: number }>();
  return r.results.map((x) => [x.baslangic, x.bitis]);
}

// Görüşme odası: 'acik' iken girilir, 'okunur' iken yalnızca eski yazışma görünür.
export const odaDurumu = (r: Randevu, t: number) =>
  r.durum === 'onaylandi' && t >= r.baslangic - ODA_ERKEN && t < r.bitis ? 'acik' as const
    : ['onaylandi', 'tamamlandi'].includes(r.durum) && t >= r.bitis && t <= r.bitis + r.itiraz_gun * 86400 ? 'okunur' as const : 'kapali' as const;

// Randevunun üyeye gösterilecek hâli. Astrolog ücretin kendi payını, danışan ödediğini görür.
export function uyeGorunumu(r: Randevu, uyeId: string) {
  const benAstrolog = r.astrolog_id === uyeId, t = simdi();
  const { id, tur, sure, baslangic, bitis, durum, konu, tutma, tutar, iade, iptal_saat, gec_iade, deneme, aciklama, sorun_durum } = r;
  return {
    puanlanabilir: !benAstrolog && puanVerilebilir(r, t), id, tur, sure, baslangic, bitis, durum, konu, tutma, tutar, iade, iptal_saat, gec_iade, deneme, aciklama, sorun_durum, benAstrolog, oda: odaDurumu(r, t),
    odendi: Boolean(r.odeme_zaman), kisi: benAstrolog ? r.danisan_ad : r.astrolog_ad,
    sorunBildirilebilir: !sorun_durum && !r.aktarim && t >= baslangic && t <= bitis + r.itiraz_gun * 86400 && ['onaylandi', 'tamamlandi'].includes(durum),
    ...(benAstrolog ? { net: r.odeme_zaman ? tutar - iade - kesinti(tutar, iade, r.komisyon) : 0, komisyon: r.komisyon, aktarim: r.aktarim, odemeGunu: bitis + r.itiraz_gun * 86400 } : {}),
  };
}

export async function randevuHaberi(env: UyeEnv, kok: string, r: Randevu, konu: string, danisanMetni: string, astrologMetni: string, astrologBaslik = konu) {
  const ne = `${zamanYaz(r.baslangic)}, ${HIZMET[r.tur].ad.toLocaleLowerCase('tr')}, ${r.sure} dakika.`;
  // Kilit ekranında görünebileceği için telefon bildiriminde ad yazılmaz.
  await Promise.all([r.danisan_id, r.astrolog_id].map((id) => uyeyeBildir(env, id, 'randevu', { baslik: id === r.astrolog_id ? astrologBaslik : konu, metin: ne, adres: `/hesabim/#randevu/${r.id}`, etiket: `randevu-${r.id}` })));
  if (!env.RESEND_API_KEY) return;
  const u = await env.DB.prepare('SELECT id, email FROM uyeler WHERE id IN (?, ?)').bind(r.danisan_id, r.astrolog_id).all<{ id: string; email: string }>();
  await Promise.all(u.results.map((x) => epostaGonder(env, x.email, konu, `${x.id === r.astrolog_id ? astrologMetni : danisanMetni}\n${ne}${r.deneme ? '\nBu bir denemedir, ücret alınmadı.' : ''}`, { ad: 'Randevuyu aç', adres: `${kok}/hesabim/#randevu/${r.id}` })));
}
export const iadeMetni = (r: Randevu, iade: number) => (r.odeme_zaman ? (iade ? `İade tutarı ${para(iade)}.` : 'Bu iptalde iade yapılmıyor.') : '');
