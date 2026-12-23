// Astrologların web sitesi talepleri ve kampanya ayarı. Sunucu: functions/api/site-talepleri.ts
import { tl } from '../data/hizmetler';
import { ALAN_ADI, kampanyaAdi, kampanyaSuruyor, SITE_DURUM, type SiteDurumu, type SiteKampanyasi, sonGun, type SiteTalebi } from '../uye/site-kampanyasi';
import { $, $$, ana, api, bagliDegil, bildir, kacis, kayitsiz, meşgul, yakinZaman } from './ortak';

type Satir = SiteTalebi & { id: string; ad: string; email: string };
type Veri = { bagli: boolean; kampanya: SiteKampanyasi; liste: Satir[] };
const gonder = (g: object) => api('/api/site-talepleri', { method: 'POST', body: JSON.stringify(g) });

export async function siteTalepleriAl() {
  const v = await api<Veri>('/api/site-talepleri'), n = v.liste.filter((t) => t.durum === 'yeni').length, s = $('#site-sayac');
  s.textContent = String(n); s.hidden = !n;
  return v;
}
export async function siteTalepleri() {
  const v = await siteTalepleriAl();
  if (!v.bagli) return bagliDegil('Web sitesi talepleri');
  const k = v.kampanya, suruyor = kampanyaSuruyor(k), tel = (t: string) => t.replace(/[^\d+]/g, '');
  ana().innerHTML = `<div class="ust"><div><h1>Web sitesi talepleri</h1><div class="etk">${suruyor ? `${kampanyaAdi(k)} açık, son gün ${sonGun(k)}. Yalnızca astrologlar görür.` : 'Kampanya şu an astrologlara gösterilmiyor.'}</div></div></div>
    <div class="basvuru-izgara"><div>${v.liste.map((t) => `<div class="kart"><div class="v-bas"><h2>${kacis(t.ad)}</h2><span class="rozet ${t.durum === 'yeni' ? 'taslak' : t.durum === 'teslim' ? 'yayinda' : 'v-hazir'}">${SITE_DURUM[t.durum]}</span></div>
        <dl class="bilgi-liste" style="margin-top:14px"><div><dt>Telefon</dt><dd><a href="tel:${kacis(tel(t.telefon))}">${kacis(t.telefon)}</a></dd></div><div><dt>E-posta</dt><dd>${kacis(t.email)}</dd></div><div><dt>Alan adı</dt><dd>${ALAN_ADI[t.alan_adi]}</dd></div>${t.mesaj ? `<div><dt>İstedikleri</dt><dd>${kacis(t.mesaj)}</dd></div>` : ''}<div><dt>Fiyat</dt><dd>${tl(t.fiyat)}</dd></div><div><dt>Geliş</dt><dd>${yakinZaman(t.olusturma)}</dd></div></dl>
        <label for="s-${kacis(t.id)}">Durum</label><select id="s-${kacis(t.id)}" data-id="${kacis(t.id)}">${Object.entries(SITE_DURUM).map(([d, ad]) => `<option value="${d}" ${d === t.durum ? 'selected' : ''}>${ad}</option>`).join('')}</select><p class="etk" style="margin:6px 0 0">Astrolog bu durumu kendi panelinde görür.</p></div>`).join('') || '<div class="kart etk">Henüz talep yok. Bir astrolog formu doldurunca burada görünür.</div>'}</div>
    <form class="kart" id="s-ayar"><h2>Kampanya</h2><label class="onay"><input type="checkbox" name="acik" ${k.acik ? 'checked' : ''}><span>Astrologlara göster</span></label>
      <label for="s-fiyat">Kampanya fiyatı (TL)</label><input id="s-fiyat" name="fiyat" type="number" min="1" max="1000000" value="${k.fiyat}" required>
      <label for="s-normal">Kampanya bitince (TL)</label><input id="s-normal" name="normalFiyat" type="number" min="1" max="1000000" value="${k.normalFiyat}" required>
      <label for="s-bitis">Son gün</label><input id="s-bitis" name="bitis" type="date" value="${k.bitis}" required><p class="etk">Bu günün sonunda kendiliğinden kapanır. Kampanyanın adı bu aydan gelir. Uzatmak için tarihi ileri al. Gelmiş taleplerin fiyatı değişmez.</p>
      <button class="btn ana">Kaydet</button></form></div>`;
  $$<HTMLSelectElement>('[data-id]', ana()).forEach((s) => s.addEventListener('change', async () => {
    s.disabled = true;
    try { await gonder({ eylem: 'durum', id: s.dataset.id, durum: s.value as SiteDurumu }); bildir('Kaydedildi.'); } catch (e) { bildir((e as Error).message, true); }
    if (!kayitsiz.var) await siteTalepleri(); else { s.disabled = false; siteTalepleriAl().catch(() => {}); }
  }));
  const f = $<HTMLFormElement>('#s-ayar');
  f.addEventListener('input', () => { kayitsiz.var = true; });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    try { await meşgul($<HTMLButtonElement>('button', f), () => gonder({ eylem: 'kampanya', acik: d.has('acik'), fiyat: Number(d.get('fiyat')), normalFiyat: Number(d.get('normalFiyat')), bitis: d.get('bitis') })); kayitsiz.var = false; bildir('Kaydedildi.'); await siteTalepleri(); } catch (h) { bildir((h as Error).message, true); }
  });
}
