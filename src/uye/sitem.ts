// Üye panelinde astrologlara web sitesi kampanyası: ilk girişte açılan pencere, genel bakış kartı ve talep sayfası.
import { tl } from '../data/hizmetler';
import { IKON, svg } from '../data/ikonlar';
import { $, $$, ana, bildir, form as durumu, kacis } from './arayuz';
import { api, formBagla } from './istemci';
import { ALAN_ADI, HEDIYE_VIDEO_SANIYE, kampanyaAdi, PAKET, type SiteDurumu, type SiteKampanyasi, type SiteTalebi, sonGun } from './site-kampanyasi';

type Veri = { kampanya: Pick<SiteKampanyasi, 'fiyat' | 'normalFiyat' | 'bitis'> | null; talep: SiteTalebi | null; telefon: string };
let veri: Veri = { kampanya: null, talep: null, telefon: '' };
const GORULDU = 'site-kampanyasi-goruldu';
const DURUM_METNI: Record<SiteDurumu, string> = {
  yeni: 'Talebin bize ulaştı. Ayrıntıları konuşmak için seni arayacağız.', gorusuldu: 'Seninle görüştük. Sıradaki adımı birlikte belirliyoruz.',
  yapiliyor: 'Web siten hazırlanıyor.', teslim: 'Web siten teslim edildi. Hayırlı olsun.', vazgecti: 'Bu talep kapatıldı.',
};

// Danışanda ve kampanya dışında menü bağlantısı hiç görünmez.
export async function siteKampanyasiAl() {
  veri = await api<Veri>('site-talebi').catch(() => veri);
  $('#site-link').hidden = !veri.kampanya && !veri.talep;
}

const tanitim = (k: NonNullable<Veri['kampanya']>, baslik: string) => `<div class="kampanya"><p class="kampanya-ad">${kampanyaAdi(k)}</p>${baslik}
  <p>Sana özel kurumsal web siteni biz hazırlayalım, anahtar teslim al.</p>
  <p class="kampanya-fiyat">${tl(k.fiyat)}</p><p>Kampanya bitince ${tl(k.normalFiyat)}.</p>
  <ul class="kampanya-paket">${PAKET.map((x) => `<li>${svg(IKON.tik, 20)}<span>${x}</span></li>`).join('')}</ul>
  <p class="kampanya-hediye">${svg(IKON.kamera, 22)}<span><b>${HEDIYE_VIDEO_SANIYE} saniyelik tanıtım videosu hediye</b></span></p>
  <p class="etk">Son başvuru: ${sonGun(k)}</p></div>`;
const talepFormu = (on: string, dugme: string, ek = '') => {
  const t = veri.talep;
  return `<form id="${on}-form"><label for="${on}-tel">Telefonun</label><input id="${on}-tel" name="telefon" type="tel" maxlength="20" autocomplete="tel" placeholder="05xx xxx xx xx" value="${kacis(t?.telefon || veri.telefon)}" required>
    <fieldset style="margin-top:16px"><legend>Şu an bir alan adın var mı? (ör. adinsoyadin.com)</legend><div class="cipler">${Object.entries(ALAN_ADI).map(([d, ad]) => `<label><input type="radio" name="alanAdi" value="${d}" ${(t?.alan_adi || 'yok') === d ? 'checked' : ''}><span>${ad}</span></label>`).join('')}</div></fieldset>
    <label for="${on}-not">Sitende neler olsun? (isteğe bağlı)</label><textarea id="${on}-not" name="mesaj" maxlength="1000">${kacis(t?.mesaj)}</textarea>
    <p class="not">Şimdi ödeme yapmıyorsun. Seni arar, ayrıntıları konuşuruz.</p>
    <div class="hata-metni" role="alert"></div><div class="dugmeler" style="margin-top:16px"><button class="btn ana">${dugme}</button>${ek}</div></form>`;
};
const formuBagla = (on: string, bitince: () => void) => formBagla($<HTMLFormElement>(`#${on}-form`), async (v) => {
  veri.talep = (await api<{ talep: SiteTalebi }>('site-talebi', 'POST', Object.fromEntries(v))).talep;
  durumu.degisti = false; bitince(); bildir('Talebin bize ulaştı. Seni arayacağız.');
});

export function siteSayfasi() {
  const { kampanya: k, talep: t } = veri, bas = '<div class="ust"><h1>Web sitem</h1></div>';
  if (!k && !t) { ana().innerHTML = `${bas}<div class="kart"><p>Şu an açık bir web sitesi kampanyası yok.</p></div>`; return; }
  const durum = t ? `<div class="kart vurgu"><h2>Web sitesi talebin</h2><p>${DURUM_METNI[t.durum]}</p><div class="satir-bilgi"><span class="etk">Kampanya fiyatın</span><b>${tl(t.fiyat)}</b></div></div>` : '';
  const formVar = !t || t.durum === 'yeni';
  ana().innerHTML = `${bas}${durum}${!t ? `<div class="kart kampanya-kart">${tanitim(k!, '<h2>Astrologsun ama web siten yok mu?</h2>')}</div>` : ''}
    ${formVar ? `<div class="kart form-dar"><h2>${t ? 'Bilgilerini düzelt' : 'Web sitesi istiyorum'}</h2>${talepFormu('site', t ? 'Kaydet' : 'Talebimi gönder')}</div>` : ''}`;
  if (formVar) formuBagla('site', () => { siteSayfasi(); scrollTo(0, 0); });
}

export const siteKarti = () => {
  const { kampanya: k, talep: t } = veri;
  if (t) return ['teslim', 'vazgecti'].includes(t.durum) ? '' : `<div class="kart"><h2>Web sitesi talebin</h2><p>${DURUM_METNI[t.durum]}</p><a class="btn ikinci" href="#site">Talebi gör</a></div>`;
  return k ? `<div class="kart kampanya-kart">${tanitim(k, '<h2>Astrologsun ama web siten yok mu?</h2>')}<a class="btn ana" href="#site">Web sitesi istiyorum</a></div>` : '';
};

// Kayıttan sonraki ilk girişte bir kez açılır. Geçen astrolog kampanyayı menüden ve genel bakıştan bulur.
export function kampanyaPenceresi(uye: string) {
  const anahtar = `${GORULDU}:${veri.kampanya?.bitis}:${uye}`;
  let goruldu = false;
  try { goruldu = localStorage.getItem(anahtar) === '1'; } catch { /* gizli sekme */ }
  if (!veri.kampanya || veri.talep || goruldu || location.hash.startsWith('#site') || location.hash.startsWith('#oda')) return;
  const p = document.createElement('dialog');
  p.className = 'kampanya-pencere'; p.setAttribute('aria-labelledby', 'kampanya-b');
  p.innerHTML = `<button type="button" class="pencere-kapat" aria-label="Kapat" data-gec>✕</button>${tanitim(veri.kampanya, '<h2 id="kampanya-b">Astrologsun ama web siten yok mu?</h2>')}
    ${talepFormu('kampanya', 'Web sitesi istiyorum', '<button type="button" class="btn ikinci" data-gec>Şimdi değil</button>')}`;
  document.body.append(p);
  $$('[data-gec]', p).forEach((d) => d.addEventListener('click', () => p.close()));
  p.addEventListener('close', () => { try { localStorage.setItem(anahtar, '1'); } catch { /* gizli sekme */ } p.remove(); });
  formuBagla('kampanya', () => p.close());
  p.showModal(); p.scrollTop = 0; $('#kampanya-b', p).setAttribute('tabindex', '-1'); $('#kampanya-b', p).focus();
}
