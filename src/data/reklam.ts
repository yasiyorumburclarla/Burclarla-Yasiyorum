// Ana sayfadaki "Reklam" kartı. Hem derlemede (örnek) hem tarayıcıda (gerçek reklamlar) aynı HTML üretilir.
import { IKON, svg } from './ikonlar';
export type ReklamVerisi = {
  id: string; ad: string; alan: string; foto: string; video: string; site?: string;
  baglantilar: { instagram?: string; youtube?: string; tiktok?: string }; ornek?: boolean;
};
const k = (m: string) => m.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const AGLAR = [['instagram', 'Instagram', 'resim'], ['youtube', 'YouTube', 'kamera'], ['tiktok', 'TikTok', 'ses'], ['site', 'Web sitesi', 'ev']] as const;
export const reklamHtml = (r: ReklamVerisi) => {
  const adres: Record<string, string | undefined> = { ...r.baglantilar, site: r.site };
  const baglar = AGLAR.map(([id, ad, ikon]) => {
    const ic = `<span class="ikon">${svg(IKON[ikon], 20)}</span>${ad}`;
    // Örnek kişinin gerçek hesabı yok: bağlantı yerine tıklanmayan etiket gösterilir.
    if (r.ornek) return `<li><span>${ic}</span></li>`;
    const url = adres[id];
    return url && /^https?:\/\//i.test(url) ? `<li><a href="${k(url)}" target="_blank" rel="sponsored noopener noreferrer nofollow">${ic}</a></li>` : '';
  }).join('');
  return `<article class="reklam">
  <video controls playsinline preload="none" poster="${k(r.foto)}" width="720" height="1280" aria-label="${k(r.ad)}, tanıtım videosu"><source src="${k(r.video)}" type="video/mp4"></video>
  <div class="reklam-bilgi">
    <div class="reklam-etiket"><span class="rozet">Reklam</span>${r.ornek ? '<span class="rozet altin">Örnek profil</span>' : ''}</div>
    <h3>${r.ornek ? k(r.ad) : `<a href="/astrologlar/${encodeURIComponent(r.id)}/">${k(r.ad)}</a>`}</h3>
    <p>${k(r.alan)}</p>
    <ul>${baglar}</ul>
  </div>
</article>`;
};
// Örnek reklam. Kaldırmak için listeyi boşalt.
export const ORNEK_REKLAMLAR: ReklamVerisi[] = [
  { id: 'ayse', ad: 'Astrolog Ayşe', alan: 'Yıldız haritası, numeroloji ve ilişki uyumu', foto: '/videolar/ornek-ayse.jpg', video: '/videolar/ornek-ayse.mp4', baglantilar: {}, ornek: true },
];
