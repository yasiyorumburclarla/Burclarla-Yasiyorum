// Üyelik sayfalarının tarayıcı tarafı ortak yardımcıları.
import { epostaDuzelt, type Kurallar } from './ortak';

export type UyeBilgi = { ad: string; email: string; dogrulandi: boolean; rol: 'danisan' | 'astrolog'; dogumTarihi: string | null; dogumSaati: string | null; dogumYeri: string | null };
export type DurumBilgi = { uyelikAcik: boolean; basvuruAcik: boolean; randevuAcik: boolean; reklamAcik: boolean; eposta: boolean; kurallar: Kurallar; uye: UyeBilgi | null };
export class ApiHatasi extends Error { constructor(mesaj: string, public durum: number, public eksikler: string[] = []) { super(mesaj); } }

export async function api<T = any>(yol: string, yontem = 'GET', govde?: unknown): Promise<T> {
  const dosya = govde instanceof Blob;
  const r = await fetch(`/uye/${yol}`, {
    method: yontem, credentials: 'same-origin',
    headers: govde === undefined || dosya ? {} : { 'content-type': 'application/json' },
    body: govde === undefined ? undefined : dosya ? govde : JSON.stringify(govde),
  }).catch(() => { throw new ApiHatasi('Bağlantı kurulamadı. İnternetini kontrol et.', 0); });
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiHatasi(v.hata || 'Bir sorun oldu, tekrar dene.', r.status, v.eksikler);
  return v as T;
}

// Şifre bu cihazdan çıkmaz: 600.000 tur PBKDF2 ile e-postaya bağlı bir anahtara çevrilir, sunucuya yalnız bu gider.
// Mobil uygulama da aynı türetmeyi kullanmalı.
export async function anahtarTuret(email: string, sifre: string) {
  const kod = new TextEncoder();
  const ham = await crypto.subtle.importKey('raw', kod.encode(sifre.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bit = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000, salt: kod.encode(`burclarlayasiyorum:${epostaDuzelt(email)}`) }, ham, 256);
  return [...new Uint8Array(bit)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Form gönderimi: düğmeyi kilitler, hatayı role="alert" alanına yazar.
export function formBagla(form: HTMLFormElement, is: (v: FormData) => Promise<void>) {
  const mesaj = form.querySelector<HTMLElement>('[role=alert]')!, dugme = form.querySelector<HTMLButtonElement>('button:not([type=button])')!;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    mesaj.textContent = ''; dugme.disabled = true;
    try { await is(new FormData(form)); } catch (h) { mesaj.textContent = (h as Error).message; } finally { dugme.disabled = false; }
  });
}
// Yalnızca site içi yönlendirme
export const donus = () => { const d = new URLSearchParams(location.search).get('donus') || ''; return /^\/(hesabim\/(#[a-z]+)?|bildirimler\/|randevu\/\?astrolog=[a-z0-9-]+)$/.test(d) ? d : '/hesabim/'; };
