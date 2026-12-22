// Panelin bütün bölümlerinin kullandığı yardımcılar: sunucu istekleri, repo dosyaları, bildirim.
import { RANDEVU_DURUM, type RandevuDurumu, trSaat, trTarih } from '../uye/randevu';

export type Dosya = { ad: string; yol: string; sha: string; boyut: number };
export const $ = <T extends HTMLElement = HTMLElement>(s: string, k: ParentNode = document) => k.querySelector(s) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(s: string, k: ParentNode = document) => [...k.querySelectorAll(s)] as T[];
export const kacis = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export function girisGoster() { $('#giris').hidden = false; $('#panel').hidden = true; }
export async function api<T = any>(yol: string, secenek: RequestInit = {}): Promise<T> {
  const r = await fetch(yol, { credentials: 'same-origin', ...secenek, headers: { 'content-type': 'application/json', ...(secenek.headers || {}) } });
  const veri = await r.json().catch(() => ({}));
  if (r.status === 401 && yol !== '/api/giris') { girisGoster(); throw new Error('Oturum kapandı, tekrar giriş yap.'); }
  if (!r.ok) throw new Error(veri.hata || `Hata (${r.status})`);
  return veri as T;
}
export const listele = (klasor: string) => api<Dosya[]>(`/api/liste?klasor=${encodeURIComponent(klasor)}`);
export const oku = (yol: string) => api<{ icerik: string; sha: string }>(`/api/dosya?yol=${encodeURIComponent(yol)}`);
export const yaz = (yol: string, icerik: string, sha?: string, mesaj?: string) => api<{ sha: string }>('/api/dosya', { method: 'PUT', body: JSON.stringify({ yol, icerik, sha, mesaj }) });
export const yazB64 = (yol: string, base64: string, sha?: string) => api<{ sha: string }>('/api/dosya', { method: 'PUT', body: JSON.stringify({ yol, base64, sha, mesaj: `Panel: görsel yüklendi (${yol.split('/').pop()})` }) });
export const sil = (yol: string, sha: string) => api(`/api/dosya?yol=${encodeURIComponent(yol)}&sha=${encodeURIComponent(sha)}`, { method: 'DELETE' });
export function bildir(metin: string, hata = false) {
  const b = $('#bildirim');
  b.textContent = metin; b.className = hata ? 'hata' : ''; b.hidden = false;
  clearTimeout((b as any)._t); (b as any)._t = setTimeout(() => (b.hidden = true), hata ? 7000 : 3500);
}
export function meşgul<T>(dugme: HTMLButtonElement | null, is: () => Promise<T>) {
  const eski = dugme?.textContent; if (dugme) { dugme.disabled = true; dugme.textContent = 'Kaydediliyor…'; }
  return is().finally(() => { if (dugme) { dugme.disabled = false; dugme.textContent = eski!; } });
}
export const ana = () => $('#icerik');
export const zaman = (sn: number) => new Date(sn * 1000).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
// Kaydedilmemiş değişiklik varken sayfadan çıkmadan önce sorulur.
export const kayitsiz = { var: false };
window.addEventListener('beforeunload', (e) => { if (kayitsiz.var) e.preventDefault(); });

// "Bugün 14.30", "Dün 09.15", "21 Aralık 16.05"
export function yakinZaman(sn: number) {
  const gun = trTarih(sn), bugun = trTarih(Date.now() / 1000), fark = Math.round((Date.parse(gun) - Date.parse(bugun)) / 86400_000), saat = trSaat(sn).replace(':', '.');
  return `${fark === 0 ? 'Bugün' : fark === -1 ? 'Dün' : fark === 1 ? 'Yarın' : gunYaz(sn)} ${saat}`;
}
export const gunYaz = (sn: number) => new Date(sn * 1000).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul', ...(trTarih(sn).slice(0, 4) === trTarih(Date.now() / 1000).slice(0, 4) ? {} : { year: 'numeric' }) });
export const satir = (ad: string, icerik: string) => (icerik ? `<div><dt>${ad}</dt><dd>${icerik}</dd></div>` : '');
export function randevuRozeti(r: { durum: RandevuDurumu; sorun_durum: string }) {
  if (r.sorun_durum === 'acik') return '<span class="rozet gecikti">Sorunlu</span>';
  return `<span class="rozet ${r.durum === 'tamamlandi' ? 'yayinda' : r.durum === 'onaylandi' ? 'v-hazir' : r.durum === 'odeme_bekliyor' ? 'taslak' : 'v-sirada'}">${RANDEVU_DURUM[r.durum]}</span>`;
}
export const bagliDegil = (baslik: string) => { ana().innerHTML = `<div class="ust"><h1>${baslik}</h1></div><div class="kart">Veritabanı henüz bağlanmadı.</div>`; };

// Excel'in Türkçe sürümünün doğrudan açtığı dosya: noktalı virgül ayracı, virgüllü ondalık.
export function excelIndir(ad: string, basliklar: string[], satirlar: (string | number | null)[][]) {
  const hucre = (v: string | number | null) => {
    if (typeof v === 'number') return String(v).replace('.', ',');
    const m = String(v ?? ''), guvenli = /^[=+\-@\t\r]/.test(m) ? `'${m}` : m; // üyelerin yazdığı metin formül olarak çalışmasın
    return `"${guvenli.replace(/"/g, '""')}"`;
  };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [basliklar, ...satirlar].map((s) => s.map(hucre).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `${ad}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
