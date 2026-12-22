// Üye panelinin ortak arayüz yardımcıları.
import { ApiHatasi } from './istemci';
export const $ = <T extends HTMLElement = HTMLElement>(s: string, k: ParentNode = document) => k.querySelector(s) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(s: string, k: ParentNode = document) => [...k.querySelectorAll(s)] as T[];
export const kacis = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const ana = () => $('#icerik');
export const tarih = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
export const form = { degisti: false }; // Kaydedilmemiş değişiklik var mı?
export function bildir(metin: string, hata = false) {
  const b = $('#bildirim');
  b.textContent = metin; b.className = hata ? 'hata' : ''; b.hidden = false;
  clearTimeout((b as any)._t); (b as any)._t = setTimeout(() => (b.hidden = true), hata ? 7000 : 3500);
}
export const hataBildir = (e: unknown) => {
  if (e instanceof ApiHatasi && e.durum === 401) { form.degisti = false; location.assign(`/giris/?donus=/hesabim/${encodeURIComponent(location.hash.split('/')[0])}`); return; }
  bildir((e as Error).message, true);
};
