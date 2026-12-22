// Görüşme odası: randevu saatinde açılan yazışma, görüntülü randevuda görüntü, kalan süre ve karşı tarafın durumu.
import { $, ana, bildir, form as durumu, hataBildir, kacis } from './arayuz';
import { goruntuKur, type Sinyal } from './goruntu';
import { api, ApiHatasi } from './istemci';
import type { HizmetTuru } from './ortak';
import { MESAJ_EN_UZUN, trSaat, zamanYaz } from './randevu';

type Mesaj = { id: number; ben: boolean; metin: string; zaman: number };
type Oda = { oda: 'acik' | 'okunur'; simdi: number; ben: 'danisan' | 'astrolog'; tur: HizmetTuru; baslangic: number; bitis: number; kisi: string; karsi: 'gelmedi' | 'burada' | 'ayrildi'; mesajlar: Mesaj[]; sinyal: Sinyal | null; oturum: string | null };
const KARSI = { gelmedi: 'henüz gelmedi', burada: 'burada', ayrildi: 'odadan ayrıldı' };

export async function odaSayfasi(id: string) {
  const yol = `oda/${encodeURIComponent(id)}`;
  let o = await api<Oda>(yol), son = 0, sinyalNo = 0, zamanlayici = 0, gosterilen = '';
  const geri = `<a href="#randevu/${kacis(id)}">Randevuya dön</a>`;
  ana().innerHTML = `<div class="ust"><div>${geri}<h1>${kacis(o.kisi)}</h1><div class="etk" id="karsi" role="status" style="margin-top:8px"></div></div><div class="sayac-kutu" id="sayac"></div></div>
    ${o.tur === 'goruntulu' && o.oda === 'acik' ? '<section class="kart goruntu" id="goruntu" aria-label="Görüntülü görüşme"></section>' : ''}
    <div class="kart sohbet"><div id="mesajlar" role="log" aria-label="Mesajlar" tabindex="0"></div>
      <form id="yaz" ${o.oda === 'acik' ? '' : 'hidden'}><textarea name="metin" aria-label="Mesajın" maxlength="${MESAJ_EN_UZUN}" rows="1" placeholder="Mesajını yaz"></textarea><button class="btn ana">Gönder</button></form></div>
    <a class="btn ana" id="oda-bitti" style="margin:16px 0 4px" href="#randevu/${kacis(id)}" hidden>Görüşmenin sayfasına dön</a>
    <p class="etk">Yazışmayı yalnızca ikiniz görürsünüz. Sorun bildirme süresi dolunca kalıcı olarak silinir.</p>`;
  const kutu = $('#mesajlar'), f = $<HTMLFormElement>('#yaz'), alan = $<HTMLTextAreaElement>('textarea', f), dugme = $<HTMLButtonElement>('button', f), sayac = $('#sayac');
  const fark = o.simdi - Date.now() / 1000; // Cihaz saati yanlışsa sunucununki geçerli.
  const simdi = () => Math.floor(Date.now() / 1000 + fark);
  const g = $('#goruntu') && goruntuKur($('#goruntu'), { yol: `oda/sinyal/${encodeURIComponent(id)}`, astrolog: o.ben === 'astrolog', kisi: o.kisi, basladi: () => simdi() >= o.baslangic, yokla: () => planla(300) });
  const ekle = (l: Mesaj[]) => {
    const dipte = kutu.scrollHeight - kutu.scrollTop - kutu.clientHeight < 80;
    for (const m of l) {
      if (kutu.querySelector(`[data-id="${m.id}"]`)) continue;
      kutu.querySelector('.bos')?.remove();
      const s = [...kutu.children].reverse().find((x) => Number((x as HTMLElement).dataset.id) < m.id);
      const html = `<div class="mesaj-satir ${m.ben ? 'ben' : ''}" data-id="${m.id}"><p>${kacis(m.metin)}</p><time>${trSaat(m.zaman)}</time></div>`;
      if (s) s.insertAdjacentHTML('afterend', html); else kutu.insertAdjacentHTML('afterbegin', html);
    }
    if (l.length && (dipte || l.some((m) => m.ben))) kutu.scrollTop = kutu.scrollHeight;
  };
  const al = (y: Oda) => { o = y; ekle(y.mesajlar); son = Math.max(son, ...y.mesajlar.map((m) => m.id)); if (y.sinyal) sinyalNo = y.sinyal.no; if (y.oda === 'acik') g?.sinyal(y.sinyal, y.oturum); $('#karsi').textContent = y.oda === 'acik' ? `${y.kisi} ${KARSI[y.karsi]}` : `${zamanYaz(y.baslangic)}, görüşme bitti`; };
  const say = () => {
    const t = simdi(), basladi = t >= o.baslangic, acik = t < o.bitis, s = Math.max(0, basladi ? o.bitis - t : o.baslangic - t);
    alan.disabled = dugme.disabled = !basladi || !acik;
    sayac.hidden = !acik;
    sayac.innerHTML = `<span class="etk">${basladi ? 'Kalan süre' : 'Başlamasına'}</span><b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>`;
    sayac.classList.toggle('az', basladi && s <= 300);
    const asama = !acik ? 'bitti' : !basladi ? 'bekle' : s <= 300 ? 'az' : 'acik';
    if (asama !== gosterilen) {
      if (asama === 'az' && gosterilen) bildir('Görüşmenin bitmesine 5 dakika kaldı.');
      if (basladi && acik) g?.basla();
      if (asama === 'bitti') { g?.dur(); f.hidden = true; $('#oda-bitti').hidden = false; if (gosterilen) { durumu.degisti = false; bildir('Süre doldu, görüşme kapandı.'); } }
      if (!kutu.querySelector('[data-id]')) kutu.innerHTML = `<p class="bos etk">${{ bekle: 'Randevu saati gelince yazabilirsin.', acik: 'Henüz mesaj yok. İlk mesajı sen yazabilirsin.', az: 'Henüz mesaj yok.', bitti: 'Bu görüşmede mesaj yok.' }[asama]}</p>`;
      gosterilen = asama;
    }
  };
  al(o); say();
  if (o.oda !== 'acik') return;
  const saat = window.setInterval(() => { if (kutu.isConnected) say(); else { clearInterval(saat); g?.dur(); } }, 1000);
  let hataSayisi = 0;
  const yokla = async () => {
    if (!kutu.isConnected) return;
    try {
      const y = await api<Oda>(`${yol}?sonra=${son}&sinyal=${sinyalNo}`);
      if (!kutu.isConnected) return;
      hataSayisi = 0; al(y);
      if (y.oda !== 'acik') return;
    } catch (e) {
      if (!kutu.isConnected) return;
      if (e instanceof ApiHatasi && [401, 404, 409].includes(e.durum)) { durumu.degisti = false; g?.dur(); hataBildir(e); if (e.durum !== 401) location.hash = `randevu/${id}`; return; }
      if (++hataSayisi === 2) $('#karsi').textContent = 'Bağlantı koptu, yeniden deneniyor…';
    }
    planla(g?.acele() && !hataSayisi ? 1200 : document.hidden && !g?.icerde() ? 10_000 : Math.min(3000 * (hataSayisi + 1), 15_000));
  };
  const planla = (ms: number) => { clearTimeout(zamanlayici); zamanlayici = window.setTimeout(yokla, ms); };
  const gorunur = () => { if (!kutu.isConnected) return document.removeEventListener('visibilitychange', gorunur); if (!document.hidden && simdi() < o.bitis) planla(0); };
  document.addEventListener('visibilitychange', gorunur);
  planla(3000);
  const boy = () => { alan.style.height = 'auto'; alan.style.height = `${Math.min(alan.scrollHeight + 3, 160)}px`; };
  alan.addEventListener('input', boy);
  // Bilgisayarda Enter gönderir, Shift+Enter satır açar; telefonda Enter satır açar.
  alan.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); f.requestSubmit(); } });
  let gidiyor = false;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const metin = alan.value.trim(); if (!metin || gidiyor) return;
    gidiyor = true; alan.value = ''; boy(); durumu.degisti = false;
    try { ekle([await api<Mesaj>(yol, 'POST', { metin })]); } catch (x) { if (!alan.value) alan.value = metin; boy(); hataBildir(x); } finally { gidiyor = false; }
  });
}
