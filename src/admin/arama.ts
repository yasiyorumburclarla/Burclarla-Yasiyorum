// Panelin üstündeki arama: üye adı, e-posta veya havale sipariş kodu.
import { para } from '../uye/randevu';
import { $, $$, api, kacis } from './ortak';

type Sonuc = { uyeler: { id: string; ad: string; email: string; rol: string; vitrin: string | null; basvuru: string | null }[]; siparisler: { id: string; kod: string; ad: string; tutar: number }[] };

export function aramaBagla() {
  const kutu = $('#arama'), girdi = $<HTMLInputElement>('#ara-girdi'), sonuc = $('#ara-sonuc');
  let sira = 0, bekle = 0;
  const kapat = () => { sonuc.hidden = true; };
  const ara = async () => {
    const q = girdi.value.trim(), bu = ++sira;
    if (q.length < 2) return kapat();
    try {
      const v = await api<Sonuc>(`/api/ara?q=${encodeURIComponent(q)}`);
      if (bu !== sira) return;
      const adres = (u: Sonuc['uyeler'][number]) => (u.vitrin ? `astrolog/${u.id}` : u.rol === 'astrolog' && u.basvuru ? `basvuru/${u.basvuru}` : `danisanlar/${u.id}`);
      const satir = (a: string, b: string, c: string, d: string) => `<a href="#${kacis(a)}"><span><b>${kacis(b)}</b><br><span class="etk">${kacis(c)}</span></span><span class="etk">${d}</span></a>`;
      sonuc.innerHTML = v.uyeler.map((u) => satir(adres(u), u.vitrin || u.ad, u.email, u.rol === 'astrolog' ? 'Astrolog' : 'Danışan')).join('')
        + v.siparisler.map((h) => satir(`havale/${h.id}`, h.kod, `${h.ad}, ${para(h.tutar)}`, 'Havale')).join('') || '<p class="etk">Sonuç yok.</p>';
    } catch (e) { if (bu === sira) sonuc.innerHTML = `<p class="etk">${kacis((e as Error).message)}</p>`; }
    if (bu === sira) sonuc.hidden = false;
  };
  girdi.addEventListener('input', () => { clearTimeout(bekle); bekle = window.setTimeout(ara, 250); });
  girdi.addEventListener('focus', () => { if (girdi.value.trim().length > 1) ara(); });
  kutu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return kapat();
    if (e.key === 'Enter' && e.target === girdi) { $('a', sonuc)?.click(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const l = [girdi, ...$$('a', sonuc)], i = l.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1);
    e.preventDefault(); l[(i + l.length) % l.length].focus();
  });
  sonuc.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) { kapat(); girdi.value = ''; sira++; } });
  document.addEventListener('click', (e) => { if (!kutu.contains(e.target as Node)) kapat(); });
}
