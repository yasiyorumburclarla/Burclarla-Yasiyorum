import { HIZMET_TURLERI, type Kurallar } from '../../src/uye/ortak';
import { ibanDuzelt, ibanGecerli } from '../../src/uye/havale';
import { aktarmaVar } from '../_lib/goruntu';
import { havaleAyari } from '../_lib/havale';
import { hata, json } from '../_lib/ortak';
import { ayarlariOku, bagliMi, govde, kayitYaz, type UyeEnv } from '../_lib/uyelik';

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env }) =>
  bagliMi(env) ? json({ bagli: true, eposta: Boolean(env.RESEND_API_KEY), aktarma: aktarmaVar(env), ...(await ayarlariOku(env)), havale: await havaleAyari(env) }) : json({ bagli: false });

export const onRequestPut: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, data }) => {
  if (!bagliMi(env)) return hata('Veritabanı bağlı değil', 503);
  const g = await govde(request), k = g.kurallar || {};
  const say = (ad: Exclude<keyof Kurallar, 'sureler' | 'acikHizmetler'>, en: number, cok: number) => { const n = Number(k[ad]); return Number.isInteger(n) && n >= en && n <= cok ? n : null; };
  const yeni = { komisyon: say('komisyon', 0, 90), iptalSaat: say('iptalSaat', 0, 168), gecIptalIade: say('gecIptalIade', 0, 100), itirazGun: say('itirazGun', 1, 30), reklamFiyat: say('reklamFiyat', 1, 1000000), reklamGun: say('reklamGun', 1, 365), reklamEnCok: say('reklamEnCok', 1, 20), fiyatMin: say('fiyatMin', 1, 100000), fiyatMax: say('fiyatMax', 1, 100000) };
  if (Object.values(yeni).includes(null)) return hata('Kurallardaki sayıları kontrol et');
  if (yeni.fiyatMin! > yeni.fiyatMax!) return hata('En düşük fiyat, en yüksek fiyattan büyük olamaz');
  const sureler = [...new Set((Array.isArray(k.sureler) ? k.sureler : []).map(Number))].sort((a: any, b: any) => a - b) as number[];
  if (!sureler.length || sureler.length > 4 || sureler.some((x) => !Number.isInteger(x) || x < 10 || x > 120)) return hata('Süreleri kontrol et (10 ile 120 dakika arası, en fazla 4 seçenek)');
  const acikHizmetler = HIZMET_TURLERI.filter((t) => Array.isArray(k.acikHizmetler) && k.acikHizmetler.includes(t));
  if (!acikHizmetler.length) return hata('En az bir hizmet açık olmalı');
  const v = g.havale || {}, havale = { iban: ibanDuzelt(v.iban), ad: String(v.ad ?? '').trim().slice(0, 100), banka: String(v.banka ?? '').trim().slice(0, 60), deneme: v.deneme !== false, saat: Number(v.saat) };
  if (havale.iban && !ibanGecerli(havale.iban)) return hata('IBAN hatalı. TR ile başlayan 26 karakteri kontrol et.');
  if (!havale.deneme && (!havale.iban || !havale.ad)) return hata('Gerçek havale için IBAN ve alıcı adını yaz');
  if (!Number.isInteger(havale.saat) || havale.saat < 1 || havale.saat > 72) return hata('Ödeme süresi 1 ile 72 saat arasında olmalı');
  const yaz = (a: string, d: string) => env.DB.prepare('INSERT INTO ayarlar VALUES (?1, ?2) ON CONFLICT (anahtar) DO UPDATE SET deger = ?2').bind(a, d);
  await env.DB.batch([
    yaz('uyelik', g.uyelikAcik ? '1' : '0'), yaz('basvuru', g.basvuruAcik ? '1' : '0'), yaz('randevu', g.randevuAcik ? '1' : '0'), yaz('reklam', g.reklamAcik ? '1' : '0'), yaz('havale', JSON.stringify(havale)), yaz('kurallar', JSON.stringify({ ...yeni, sureler, acikHizmetler })),
    kayitYaz(env, String(data.kullanici || 'yönetici'), 'Ayarlar güncellendi', 'ayarlar'),
  ]);
  return json({ tamam: true });
};
