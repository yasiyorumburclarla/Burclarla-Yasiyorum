// Telefon bildirimleri: yazma, önizleme, onay ve gönderim. Sunucu: functions/api/duyurular.ts
import { BURCLAR } from '../data/burclar';
import { BASLIK_EN_UZUN, BILDIRIM_TURLERI, DUYURU_TURLERI, type DuyuruTuru, METIN_EN_UZUN } from '../uygulama/bildirim-turleri';
import { $, $$, ana, api, bagliDegil, bildir, kacis, kayitsiz, yakinZaman } from './ortak';

type Satir = { id: string; tur: DuyuruTuru; burc: string; baslik: string; metin: string; adres: string; durum: 'gidiyor' | 'bitti' | 'durduruldu'; hedef: number; giden: number; olusturma: number };
type Veri = { bagli: boolean; sayi: { cihaz: number; randevu: number } & Record<DuyuruTuru, number>; burclar: Record<string, Record<DuyuruTuru, number>>; liste: Satir[] };
const burcAdi = (b: string) => BURCLAR.find((x) => x.slug === b)?.ad || '';
const SAYFALAR = [['/burcum/', 'Burcum (kişinin kendi yorumu)'], ['/astrologlar/', 'Astrologlar'], ['/blog/', 'Blog'], ['/', 'Ana sayfa']];
const gonderHaberi = (govde: object) => api<{ devam?: boolean }>('/api/duyurular', { method: 'POST', body: JSON.stringify(govde) });
let suruyor = false;

export async function duyuruSayfasi() {
  const v = await api<Veri>('/api/duyurular');
  if (!v.bagli) return bagliDegil('Telefon bildirimleri');
  const sec = (d: string, ad: string) => `<option value="${d}">${ad}</option>`;
  const kutu = (ad: string, n: number) => `<div class="kart"><div class="etk">${ad}</div><div class="sayi">${n.toLocaleString('tr-TR')}</div></div>`;
  ana().innerHTML = `<div class="ust"><div><h1>Telefon bildirimleri</h1><div class="etk">Yalnızca o türe izin veren telefonlara gider. Randevu ve mesaj bildirimleri kendiliğinden gönderilir.</div></div></div>
    <div class="kartlar">${kutu('Bildirim alan telefon', v.sayi.cihaz)}${kutu('Haftalık yorum', v.sayi.haftalik)}${kutu('Duyuru ve tanıtım', v.sayi.tanitim)}${kutu('Randevu', v.sayi.randevu)}</div>
    <div class="liste-detay"><form class="kart" id="d-form"><h2>Yeni bildirim</h2>
      <div class="satir2"><div><label for="d-tur">Tür</label><select id="d-tur" name="tur">${DUYURU_TURLERI.map((t) => sec(t, BILDIRIM_TURLERI[t].ad)).join('')}</select></div>
        <div><label for="d-burc">Kime</label><select id="d-burc" name="burc">${sec('', 'Herkese')}${BURCLAR.map((b) => sec(b.slug, `Yalnızca ${b.ad}`)).join('')}</select></div></div>
      <label for="d-baslik">Başlık</label><input id="d-baslik" name="baslik" maxlength="${BASLIK_EN_UZUN}" required value="Haftalık yorumun hazır">
      <label for="d-metin">Metin</label><textarea id="d-metin" name="metin" maxlength="${METIN_EN_UZUN}" required>Bu hafta aşkta ve işte seni neler bekliyor? Dokun, oku.</textarea><p class="etk" id="d-kalan"></p>
      <label for="d-adres">Dokununca açılacak sayfa</label><input id="d-adres" name="adres" list="d-sayfalar" maxlength="200" required value="/burcum/"><datalist id="d-sayfalar">${SAYFALAR.map(([a, ad]) => `<option value="${a}">${ad}</option>`).join('')}</datalist>
      <button class="btn ana" style="margin-top:20px">Devam et</button></form>
    <div class="kart"><h2>Telefonda böyle görünecek</h2><div class="d-telefon"><div class="d-bildirim"><img src="/uygulama/simge-192.png" width="38" height="38" alt=""><div><b id="d-o-baslik"></b><p id="d-o-metin"></p></div><span class="etk">şimdi</span></div></div><p id="d-alici" style="margin-top:16px"></p>
      <button type="button" class="btn ikinci" id="d-dene">Bu cihazda dene</button></div></div>
    <dialog id="d-onay" aria-labelledby="d-onay-b"><h2 id="d-onay-b"></h2><p id="d-onay-m"></p><p>Gönderilen bildirim geri alınamaz.</p><div class="dugmeler"><button class="btn ikinci" id="d-vazgec">Vazgeç</button><button class="btn ana" id="d-gonder"></button></div></dialog>
    ${v.liste.length ? `<h2 style="margin-top:28px">Gönderilenler</h2><div class="kart tablo-kap"><table><thead><tr><th>Bildirim</th><th>Kime</th><th>Zaman</th><th class="sayisal">Ulaşan</th><th>Durum</th></tr></thead><tbody>${v.liste.map((d) => `<tr><td><b>${kacis(d.baslik)}</b><br><span class="etk">${kacis(d.metin)}</span></td><td>${d.burc ? burcAdi(d.burc) : 'Herkes'}<br><span class="etk">${BILDIRIM_TURLERI[d.tur].ad}</span></td><td>${yakinZaman(d.olusturma)}</td><td class="sayisal">${d.giden} / ${d.hedef}</td><td>${d.durum === 'gidiyor' ? `<button class="btn tehlike" data-durdur="${d.id}">Durdur</button>` : `<span class="rozet ${d.durum === 'bitti' ? 'yayinda' : 'taslak'}">${d.durum === 'bitti' ? 'Gönderildi' : 'Durduruldu'}</span>`}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  const f = $<HTMLFormElement>('#d-form'), onay = $<HTMLDialogElement>('#d-onay');
  const oku = () => { const d = Object.fromEntries(new FormData(f)) as Record<string, string>; return { ...d, tur: d.tur as DuyuruTuru, burc: d.burc, baslik: d.baslik.trim(), metin: d.metin.trim(), adres: d.adres.trim() }; };
  const alici = () => { const d = oku(); return (d.burc ? v.burclar[d.burc]?.[d.tur] : v.sayi[d.tur]) || 0; };
  const ciz = () => {
    const d = oku(), n = alici();
    $('#d-o-baslik').textContent = d.baslik || 'Başlık'; $('#d-o-metin').textContent = d.metin || 'Metin';
    $('#d-kalan').textContent = `${METIN_EN_UZUN - $<HTMLTextAreaElement>('#d-metin').value.length} karakter kaldı`;
    $('#d-alici').innerHTML = n ? `<b>${n.toLocaleString('tr-TR')} telefona</b> gidecek.` : 'Bu seçime uyan, izin vermiş telefon yok.';
    $<HTMLButtonElement>('button', f).disabled = !n;
  };
  ciz();
  f.addEventListener('input', () => { kayitsiz.var = true; ciz(); });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = oku(), n = alici();
    $('#d-onay-b').textContent = `${n.toLocaleString('tr-TR')} telefona gönderilsin mi?`;
    $('#d-onay-m').innerHTML = `<b>${kacis(d.baslik)}</b><br>${kacis(d.metin)}<br><span class="etk">${d.burc ? `Yalnızca ${burcAdi(d.burc)}` : 'Herkes'}, ${BILDIRIM_TURLERI[d.tur].ad.toLocaleLowerCase('tr')} izni olanlar. Açılacak sayfa: ${kacis(d.adres)}</span>`;
    $('#d-gonder').textContent = 'Evet, gönder'; onay.showModal();
  });
  $('#d-vazgec').addEventListener('click', () => onay.close());
  $('#d-gonder').addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement; b.disabled = true;
    try { await gonderHaberi({ eylem: 'gonder', ...oku(), hedef: alici() }); kayitsiz.var = false; onay.close(); bildir('Gönderim başladı.'); await duyuruSayfasi(); } catch (h) { onay.close(); bildir((h as Error).message, true); b.disabled = false; }
  });
  // Yalnızca bu cihazda gösterir, kimseye gitmez.
  $('#d-dene').addEventListener('click', async () => {
    try {
      if (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted') throw new Error('Bu tarayıcı bildirime izin vermedi.');
      await navigator.serviceWorker.register('/sw.js');
      const d = oku();
      await (await navigator.serviceWorker.ready).showNotification(d.baslik, { body: d.metin, icon: '/uygulama/simge-192.png', badge: '/uygulama/rozet.png', data: { adres: d.adres } });
    } catch (h) { bildir((h as Error).message, true); }
  });
  $$<HTMLButtonElement>('[data-durdur]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await gonderHaberi({ eylem: 'durdur', id: b.dataset.durdur }); bildir('Gönderim durduruldu.'); } catch (h) { bildir((h as Error).message, true); }
    if (location.hash.startsWith('#duyurular')) await duyuruSayfasi();
  }));
  if (v.liste.some((d) => d.durum === 'gidiyor')) ilerlet();
}

// Panel açık olduğu sürece gönderimi parça parça sürdürür.
async function ilerlet() {
  if (suruyor) return;
  suruyor = true;
  try { while ((await gonderHaberi({ eylem: 'ilerlet' })).devam); } catch (h) { bildir((h as Error).message, true); return; } finally { suruyor = false; }
  if (location.hash.startsWith('#duyurular') && !kayitsiz.var) await duyuruSayfasi();
}
