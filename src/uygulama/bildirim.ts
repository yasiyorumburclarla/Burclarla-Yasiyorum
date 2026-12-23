// Bildirim izni ve tercihleri (tarayıcı tarafı). Sunucu: functions/bildirim/abone.ts
import type { BildirimTuru, Tercih } from './bildirim-turleri';
import { TUR_ADLARI } from './bildirim-turleri';
import { cihaz, kayit, uygulamada } from './ortak';

export type Destek = 'var' | 'engelli' | 'yukle' | 'yok';
// iPhone bildirimlere yalnızca ana ekrana eklenen uygulamada izin verir.
export const destek = (): Destek => {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return Notification.permission === 'denied' ? 'engelli' : 'var';
  return cihaz() === 'iphone' && !uygulamada() ? 'yukle' : 'yok';
};
export const DESTEK_METNI: Record<Exclude<Destek, 'var'>, string> = {
  yukle: 'iPhone bildirimlere yalnızca yüklenmiş uygulamada izin veriyor. Önce uygulamayı yükle, sonra ana ekrandan açıp buraya dön.',
  engelli: 'Bildirimler bu telefonda engellenmiş. Telefonunun ayarlarından Burçlarla Yaşıyorum için bildirimlere izin ver, sonra bu sayfayı yenile.',
  yok: 'Bu tarayıcı bildirimleri desteklemiyor. Android’de Chrome, iPhone’da yüklenmiş uygulama ile aç.',
};

export const BOS_TERCIH = (): Tercih => ({ randevu: false, mesaj: false, haftalik: false, tanitim: false, burc: kayit.al('burcum') || '' });

async function istek<T>(govde?: object): Promise<T> {
  const r = await fetch('/bildirim/abone', { method: govde ? 'POST' : 'GET', credentials: 'same-origin', headers: govde ? { 'content-type': 'application/json' } : {}, body: govde && JSON.stringify(govde) }).catch(() => { throw new Error('Bağlantı kurulamadı. İnternetini kontrol et.'); });
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(v.hata || 'Bir sorun oldu, tekrar dene.');
  return v as T;
}
export const sunucuDurumu = () => istek<{ anahtar: string; uye: boolean }>();
const abonelik = async () => (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription() ?? null;
const kimlik = (a: PushSubscription) => { const { endpoint, keys } = a.toJSON(); return { adres: endpoint, p256dh: keys?.p256dh, auth: keys?.auth }; };

// Bu telefonun kayıtlı tercihi; izin yoksa null. Giriş yapılmışsa telefon üyeye bağlanır.
export async function tercihOku(): Promise<Tercih | null> {
  if (destek() !== 'var' || Notification.permission !== 'granted') return null;
  const a = await abonelik();
  return a ? (await istek<{ tercih: Tercih | null }>({ ...kimlik(a), eylem: 'oku' })).tercih : null;
}

// Tercihi kaydeder; gerekiyorsa önce telefonun izin penceresini açar. Dokunma anında çağrılmalı, anahtar önceden alınmış olmalı.
export async function tercihYaz(t: Tercih, anahtar: string) {
  if (!TUR_ADLARI.some((x: BildirimTuru) => t[x])) return kapat();
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Telefon bildirimlere izin vermedi. Fikrini değiştirirsen yeniden dokun ya da telefonunun ayarlarından izin ver.');
  const kayitli = await navigator.serviceWorker.ready;
  const secenek = { userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(anahtar.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) };
  const a = await kayitli.pushManager.subscribe(secenek).catch(async () => {
    await (await kayitli.pushManager.getSubscription())?.unsubscribe(); // sunucu anahtarı değişmişse eski izin yenilenir
    return kayitli.pushManager.subscribe(secenek).catch(() => { throw new Error('Telefonun bildirim hizmetine ulaşılamadı. Biraz sonra tekrar dene.'); });
  });
  await istek({ ...kimlik(a), eylem: 'yaz', tercih: t });
}
export async function kapat() {
  const a = await abonelik();
  if (!a) return;
  await istek({ ...kimlik(a), eylem: 'sil' });
  await a.unsubscribe();
}
export async function dene() {
  const a = await abonelik();
  if (!a) throw new Error('Önce bir bildirim türünü aç.');
  await istek({ ...kimlik(a), eylem: 'dene' });
}
