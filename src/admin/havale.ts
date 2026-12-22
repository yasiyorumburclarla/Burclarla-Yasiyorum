// Admin: havale siparişleri. Para banka hesabında kontrol edilir; buradaki düğmeler yalnızca kaydı günceller.
import { HAVALE_DURUM, type HavaleDurumu } from '../uye/havale';
import { para, type RandevuDurumu, zamanYaz } from '../uye/randevu';

export type HavaleSatiri = { id: string; kod: string; tur: 'randevu' | 'reklam'; ad: string; tutar: number; durum: HavaleDurumu; bildirim: number | null; deneme: number; olusturma: number; borc: number; astrolog_ad: string | null; baslangic: number | null; hedef_durum: RandevuDurumu | string };
type Detay = HavaleSatiri & { email: string; ne: string; ayrili: boolean; saatler: number[]; hedef: string };
type Araclar = { ana: () => HTMLElement; api: <T = any>(y: string, s?: RequestInit) => Promise<T>; bildir: (m: string, h?: boolean) => void; kacis: (s: unknown) => string; zaman: (t: number) => string; sayac: () => void };

export const kontrolBekleyen = (l: HavaleSatiri[]) => l.filter((h) => h.durum === 'bekliyor' && h.bildirim);
export const iadeBekleyen = (l: HavaleSatiri[]) => l.filter((h) => h.borc > 0);

export function havaleKutusu(l: HavaleSatiri[], { kacis, zaman }: Araclar) {
  const satir = (h: HavaleSatiri) => `<tr class="tik" data-havale="${kacis(h.id)}" data-ara="${kacis(`${h.kod} ${h.ad}`.toLocaleLowerCase('tr'))}"><td><b>${kacis(h.kod)}</b>${h.deneme ? '<br><span class="etk">deneme</span>' : ''}</td><td>${kacis(h.ad)}</td><td>${h.tur === 'reklam' ? 'Video reklamı' : `${kacis(h.astrolog_ad)}<br><span class="etk">${zamanYaz(h.baslangic!)}</span>`}</td><td>${para(h.borc > 0 ? h.borc : h.tutar)}</td><td>${h.borc > 0 ? 'İade gönderilecek' : h.durum === 'bekliyor' ? (h.bildirim ? `Bildirildi, ${zaman(h.bildirim)}` : 'Bildirilmedi') : HAVALE_DURUM[h.durum]}</td><td style="text-align:right"><a href="#havale/${kacis(h.id)}">Aç</a></td></tr>`;
  const tablo = (b: string, s: HavaleSatiri[], bos: string, ek = '') => `<div class="kart tablo-kap" style="margin-bottom:16px"><h2>${b}</h2>${ek}<table><thead><tr><th>Sipariş kodu</th><th>Üye</th><th>Ne için</th><th>Tutar</th><th>Durum</th><th></th></tr></thead><tbody>${s.map(satir).join('') || `<tr><td class="etk" colspan="6">${bos}</td></tr>`}</tbody></table></div>`;
  const acil = new Set([...kontrolBekleyen(l), ...iadeBekleyen(l)]);
  return tablo('Kontrol bekleyen havaleler', kontrolBekleyen(l), 'Kontrol bekleyen havale yok.') + tablo('Gönderilecek iadeler', iadeBekleyen(l), 'Gönderilecek iade yok.')
    + tablo('Diğer siparişler', l.filter((h) => !acil.has(h)), 'Sipariş yok.', '<label for="h-ara">Banka açıklamasındaki kodla ara</label><input id="h-ara" type="search" style="max-width:320px;margin-bottom:12px">');
}

export async function havaleDetay(id: string, a: Araclar) {
  const { ana, api, bildir, kacis, zaman } = a, h = await api<Detay>(`/api/havale/${encodeURIComponent(id)}`);
  const satir = (ad: string, d: string) => (d ? `<div><dt>${ad}</dt><dd>${d}</dd></div>` : ''), acik = !['onaylandi', 'iade'].includes(h.durum);
  const sec = h.tur === 'randevu' && !h.ayrili;
  ana().innerHTML = `<div class="ust"><div><a href="#odemeler">Ödemeler</a><h1>${kacis(h.kod)}</h1><div class="etk" style="margin-top:8px">${kacis(h.ad)}, ${para(h.tutar)}</div></div></div>
    ${h.deneme ? '<div class="bilgi"><div><b>Deneme siparişi</b><br>Üyeye örnek hesap gösterildi. Hesabında para arama.</div></div>' : ''}
    <div class="basvuru-izgara"><div class="kart"><h2>Sipariş</h2><dl class="bilgi-liste">${satir('Ne için', `${kacis(h.ne)}`)}${satir('Üye', `${kacis(h.ad)} ${kacis(h.email)}`)}${satir('Durum', HAVALE_DURUM[h.durum])}${satir('Oluşturuldu', zaman(h.olusturma))}${satir('Üye “ödedim” dedi', h.bildirim ? zaman(h.bildirim) : 'Hayır')}${satir('Kayıt', h.tur === 'randevu' ? `<a href="#randevu/${kacis(h.hedef)}">Randevuyu aç</a>` : '<a href="#reklamlar">Video reklamlarını aç</a>')}</dl></div>
    <div>${acik ? `<div class="kart"><h2>Banka hesabını kontrol et</h2><p>Açıklamasında <b>${kacis(h.kod)}</b> yazan, tam <b>${para(h.tutar)}</b> tutarında bir havale geldi mi?</p>
      ${h.ayrili ? '' : `<p><b>Ayrılan süre doldu.</b> ${sec ? (h.saatler.length ? 'Para geldiyse danışanla konuşup boş bir saat seç ya da iade et.' : 'Bu astroloğun boş saati yok. Para geldiyse iade et.') : 'Ana sayfada yer varsa onaylayabilir, yoksa iade edebilirsin.'}</p>`}
      ${sec && h.saatler.length ? `<label for="h-saat">Randevu saati</label><select id="h-saat">${h.saatler.map((s) => `<option value="${s}">${zamanYaz(s)}</option>`).join('')}</select>` : ''}
      <div class="islemler">${sec && !h.saatler.length ? '' : `<button class="btn ana" data-eylem="onayla">Para geldi, ${h.tur === 'randevu' ? 'randevuyu onayla' : 'reklamı incelemeye al'}</button>`}<button class="btn ikinci" data-eylem="iade">Para geldi, iade edeceğim</button>${h.durum === 'bekliyor' ? '<button class="btn tehlike" data-eylem="gelmedi">Para gelmedi</button>' : ''}</div></div>` : ''}
      ${h.borc > 0 ? `<div class="kart"><h2>İade gönder</h2><p><b>${para(h.borc)}</b> tutarını bankandan, paranın geldiği hesaba gönder. Sonra burada işaretle.</p><button class="btn ana" data-eylem="iade_gonderildi">İadeyi gönderdim</button></div>` : ''}
      ${!acik && h.borc <= 0 ? '<div class="kart etk">Bu sipariş için yapılacak bir şey yok.</div>' : ''}</div></div>`;
  ana().querySelectorAll<HTMLButtonElement>('[data-eylem]').forEach((d) => d.addEventListener('click', async () => {
    if (!confirm(`${d.textContent}: onaylıyor musun?`)) return;
    d.disabled = true;
    try {
      await api(`/api/havale/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ eylem: d.dataset.eylem, tutar: h.borc, baslangic: Number(ana().querySelector<HTMLSelectElement>('#h-saat')?.value) }) });
      bildir('Kaydedildi.'); await havaleDetay(id, a); a.sayac();
    } catch (e) { bildir((e as Error).message, true); d.disabled = false; }
  }));
}
