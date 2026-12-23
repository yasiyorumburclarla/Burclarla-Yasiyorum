// Üye panelinde randevular: liste, ayrıntı, deneme ödemesi, iptal, sorun bildirme ve astroloğun takvimi.
import { HIZMET, yildizlar } from '../data/hizmetler';
import { $, $$, ana, bildir, form as durumu, hataBildir, kacis, tarih } from './arayuz';
import { api, formBagla } from './istemci';
import { hatirlatmaKarti } from './hatirlatma';
import type { HavaleBilgi } from './havale';
import { havaleBagla, havaleKarti } from './odemelerim';
import { type HizmetTuru, SAAT_BILINMIYOR } from './ortak';
import { ADIM, GUNLER, ODA_ERKEN, iptalIadesi, para, PUAN_GUN, RANDEVU_DURUM, type RandevuDurumu, type Takvim, trTarih, YORUM_EN_UZUN, zamanYaz } from './randevu';

type Randevum = {
  id: string; tur: HizmetTuru; sure: number; baslangic: number; bitis: number; durum: RandevuDurumu; konu: string; tutma: number; tutar: number; iade: number; iptal_saat: number; gec_iade: number;
  deneme: number; aciklama: string; sorun_durum: string; benAstrolog: boolean; odendi: boolean; kisi: string; sorunBildirilebilir: boolean; oda: 'acik' | 'okunur' | 'kapali';
  puanlanabilir: boolean; yorum?: { puan: number; metin: string; yanit: string; gizli: number; gizli_neden: string; zaman: number } | null;
  havale?: HavaleBilgi | null; sorun?: { metin: string; benim: boolean; yanit: string } | null;
  net?: number; komisyon?: number; aktarim?: number | null; odemeGunu?: number; dogum?: { tarih: string; saat: string; yer: string } | null;
};
const simdi = () => Math.floor(Date.now() / 1000);
const hizmetAdi = (r: Randevum) => `${HIZMET[r.tur].ad}, ${r.sure} dakika`;
const rozet = (r: Randevum) => `<span class="rozet ${r.durum === 'onaylandi' || r.durum === 'tamamlandi' ? 'yayinda' : 'taslak'}">${RANDEVU_DURUM[r.durum]}</span>`;
const yakin = (r: Randevum) => ['onaylandi', 'odeme_bekliyor'].includes(r.durum);
const kart = (r: Randevum) => `<a class="randevu" href="#randevu/${kacis(r.id)}"><span><b>${zamanYaz(r.baslangic)}</b><br><span class="etk">${kacis(r.kisi)}${r.benAstrolog ? ' (danışanın)' : ''}, ${hizmetAdi(r).toLocaleLowerCase('tr')}</span></span>${r.puanlanabilir ? '<span class="rozet taslak">Değerlendir</span>' : rozet(r)}</a>`;

export async function yaklasanKarti(acik: boolean) {
  const hepsi = await api<Randevum[]>('randevular'), l = hepsi.filter(yakin).reverse(), puanla = hepsi.filter((r) => r.puanlanabilir);
  const puanKarti = puanla.length ? `<div class="kart vurgu"><h2>Görüşmeni değerlendir</h2>${puanla.slice(0, 3).map(kart).join('')}</div>` : '';
  if (!l.length && !acik) return puanKarti + '<div class="kart"><h2>Randevular</h2><p>Randevu alma yakında açılıyor. Randevuların burada görünecek.</p></div>';
  return `${puanKarti}<div class="kart"><h2>Yaklaşan randevular</h2>${l.slice(0, 3).map(kart).join('') || '<p>Yaklaşan randevun yok.</p>'}<a class="btn ikinci" style="margin-top:14px" href="${l.length ? '#randevular">Tümünü gör' : '/astrologlar/">Astrolog seç'}</a></div>`;
}

export async function randevuListesi() {
  const hepsi = await api<Randevum[]>('randevular'), acik = hepsi.filter(yakin).reverse(), gecmis = hepsi.filter((r) => !yakin(r));
  ana().innerHTML = `<div class="ust"><h1>Randevularım</h1><a class="btn ikinci" href="/astrologlar/">Yeni randevu</a></div>
    <div id="hatirlatma" style="margin-bottom:16px"></div>
    <div class="kart"><h2>Yaklaşan</h2>${acik.map(kart).join('') || '<p>Yaklaşan randevun yok.</p>'}</div>
    ${gecmis.length ? `<div class="kart"><h2>Geçmiş</h2>${gecmis.map(kart).join('')}</div>` : ''}`;
  hatirlatmaKarti().catch(() => {}); // bildirim sorunu listeyi bozmaz
}

function sorunKarti({ sorun: s }: Randevum) {
  if (!s) return '';
  const yaz = (b: string, m: string) => `<p style="margin-top:14px"><b>${b}</b></p><p style="white-space:pre-line;overflow-wrap:anywhere">${kacis(m)}</p>`;
  return `<div class="kart uyari"><h2>${s.benim ? 'Sorun bildirimin inceleniyor' : 'Bu görüşme için sorun bildirildi'}</h2><p>Site yönetimi inceliyor, sonucu burada göreceksin.</p>${yaz(s.benim ? 'Yazdığın' : 'Karşı tarafın yazdığı', s.metin)}
    ${s.yanit ? yaz(s.benim ? 'Karşı tarafın yanıtı' : 'Yanıtın', s.yanit) : s.benim ? '' : `<form id="sorun-yanit"><label for="sy-mesaj">Sen de anlat</label><textarea id="sy-mesaj" name="mesaj" maxlength="1000" minlength="10" required></textarea><p class="not">Bir kez yazabilirsin. Site yönetimi ve karşı taraf görür.</p><button class="btn ana" style="margin-top:14px">Yanıtı gönder</button><div class="hata-metni" role="alert"></div></form>`}</div>`;
}

function degerlendirme(r: Randevum) {
  if (r.puanlanabilir) return `<form class="kart vurgu" id="puan-form"><h2>Görüşmeni değerlendir</h2><p>Görüşmenin bitişinden sonra ${PUAN_GUN} gün içinde, bir kez. Sonradan değiştirilemez.</p>
      <fieldset class="puan-sec"><legend>Puanın</legend>${[5, 4, 3, 2, 1].map((n) => `<input type="radio" id="p-${n}" name="puan" value="${n}" required><label for="p-${n}"><span class="gizli-metin">${n} yıldız</span><span aria-hidden="true">★</span></label>`).join('')}</fieldset>
      <label for="p-metin">Yorumun (isteğe bağlı)</label><textarea id="p-metin" name="mesaj" maxlength="${YORUM_EN_UZUN}"></textarea><p class="not">Astroloğun profilinde herkese görünür. Adının yalnızca ilk harfi yazılır, astrolog kim olduğunu bilir.</p>
      <button class="btn ana" style="margin-top:14px">Değerlendirmeyi gönder</button><div class="hata-metni" role="alert"></div></form>`;
  const y = r.yorum;
  if (!y) return '';
  const yaz = (m: string) => `<p style="white-space:pre-line;overflow-wrap:anywhere">${kacis(m)}</p>`;
  return `<div class="kart"><h2>${r.benAstrolog ? 'Danışanın değerlendirmesi' : 'Değerlendirmen'}</h2><p>${yildizlar(y.puan)}</p>${y.metin ? yaz(y.metin) : ''}${y.gizli ? `<p class="etk">Site yönetimi bu değerlendirmeyi gizledi: ${kacis(y.gizli_neden)}</p>` : ''}
    ${y.yanit ? `<p><b>${r.benAstrolog ? 'Yanıtın' : 'Astroloğun yanıtı'}</b></p>${yaz(y.yanit)}` : r.benAstrolog ? `<form id="yanit-form"><label for="y-metin">Yanıtın</label><textarea id="y-metin" name="mesaj" maxlength="${YORUM_EN_UZUN}" required></textarea><p class="not">Profilinde yorumun altında herkese görünür. Danışanın adını ve görüşmenin ayrıntılarını yazma.</p><button class="btn ikinci" style="margin-top:14px">Yanıtla</button><div class="hata-metni" role="alert"></div></form>` : ''}</div>`;
}

export async function randevuDetay(id: string) {
  const r = await api<Randevum>(`randevu/${encodeURIComponent(id)}`), t = simdi();
  const satir = (a: string, b: string) => (b ? `<div class="satir-bilgi"><span class="etk">${a}</span><b>${b}</b></div>` : '');
  const iade = iptalIadesi(r, t), iptalOlur = r.durum === 'onaylandi' && r.baslangic > t;
  ana().innerHTML = `<div class="ust"><div><a href="#randevular">Tüm randevular</a><h1>${kacis(r.kisi)}</h1><div class="etk" style="margin-top:8px">${rozet(r)} ${zamanYaz(r.baslangic)}</div></div></div>
    ${havaleKarti(r.havale, r.tutma, r.durum === 'odeme_bekliyor', 'randevun')}
    ${r.durum === 'suresi_doldu' && r.havale?.durum !== 'iade' && !r.havale?.bildirim ? '<div class="kart uyari"><b>Ayrılan süre doldu.</b><p>Randevu oluşmadı. Astroloğun sayfasından yeniden saat seçebilirsin.</p></div>' : ''}
    ${r.aciklama ? `<div class="kart uyari"><b>${r.durum === 'iptal_astrolog' ? 'Astroloğun notu' : r.durum === 'iptal_danisan' ? 'Danışanın notu' : 'Yönetimden not'}</b><p style="white-space:pre-line">${kacis(r.aciklama)}</p></div>` : ''}
    ${sorunKarti(r)}
    ${degerlendirme(r)}
    <div class="kart"><h2>Randevu</h2>${satir('Hizmet', hizmetAdi(r))}${satir('Zaman', `${zamanYaz(r.baslangic)} (Türkiye saati)`)}
      ${satir(r.benAstrolog ? 'Danışanın ödediği' : 'Ücret', `${para(r.tutar)}${r.deneme && r.odendi ? ' (deneme)' : ''}`)}${satir('İade', r.iade ? `${para(r.iade)}${r.havale ? (r.havale.iade_gonderilen >= r.iade ? ', hesabına gönderildi' : ', paranın geldiği hesaba gönderilecek') : ''}` : '')}
      ${r.benAstrolog && r.odendi ? satir('Sana kalan', `${para(r.net!)} (platform payı %${r.komisyon})`) + satir('Aktarım', r.net ? (r.aktarim ? `${tarih(trTarih(r.aktarim))} günü aktarıldı` : `${tarih(trTarih(r.odemeGunu!))} gününden sonra`) : '') : ''}
      ${r.oda === 'acik' ? `<a class="btn ana" style="margin-top:16px" href="#oda/${kacis(r.id)}">Görüşmeye katıl</a>` : r.oda === 'okunur' ? `<a class="btn ikinci" style="margin-top:16px" href="#oda/${kacis(r.id)}">Yazışmayı oku</a>` : r.durum === 'onaylandi' ? `<p class="etk" style="margin-top:14px">Görüşme odası, randevudan ${ODA_ERKEN / 60} dakika önce burada açılır.</p>` : ''}</div>
    ${r.dogum ? `<div class="kart"><h2>Danışanın doğum bilgileri</h2>${satir('Doğum tarihi', kacis(tarih(r.dogum.tarih)))}${satir('Doğum saati', r.dogum.saat === SAAT_BILINMIYOR ? 'Bilinmiyor' : kacis(r.dogum.saat))}${satir('Doğum yeri', kacis(r.dogum.yer))}<p class="etk" style="margin-top:14px">Yalnızca bu görüşmeye hazırlanmak için kullan, kimseyle paylaşma.</p></div>` : ''}
    ${r.konu ? `<div class="kart"><h2>${r.benAstrolog ? 'Danışanın notu' : 'Astroloğa notun'}</h2><p style="white-space:pre-line">${kacis(r.konu)}</p></div>` : ''}
    ${iptalOlur ? `<form class="kart" id="iptal-form"><h2>Randevuyu iptal et</h2><p>${r.benAstrolog ? 'İptal edersen danışan ücretin tamamını geri alır.' : iade === r.tutar ? `Şimdi iptal edersen ücretin tamamı, ${para(iade)}, iade edilir.` : `Randevuya ${r.iptal_saat} saatten az kaldı. Şimdi iptal edersen ${para(iade)} iade edilir.`}</p>
      <label for="i-mesaj">${r.benAstrolog ? 'Danışana iptal nedenin' : 'Not (isteğe bağlı)'}</label><textarea id="i-mesaj" name="mesaj" maxlength="1000" ${r.benAstrolog ? 'required' : ''}></textarea>
      <button class="btn tehlike" style="margin-top:14px">Randevuyu iptal et</button><div class="hata-metni" role="alert"></div></form>` : ''}
    ${r.sorunBildirilebilir ? `<form class="kart" id="sorun-form"><h2>Bir sorun mu oldu?</h2><p>${r.benAstrolog ? 'Danışan gelmediyse ya da başka bir sorun olduysa' : 'Görüşme yapılamadıysa ya da yarım kaldıysa'} yaz. Site yönetimi inceler, sonuçlanana kadar ücret bekletilir. Yazdığını karşı taraf da görür ve yanıtlayabilir.</p>
      <label for="s-mesaj">Ne oldu?</label><textarea id="s-mesaj" name="mesaj" maxlength="1000" minlength="10" required></textarea>
      <button class="btn ikinci" style="margin-top:14px">Sorunu bildir</button><div class="hata-metni" role="alert"></div></form>` : ''}`;
  const yap = (govde: object) => api(`randevu/${encodeURIComponent(id)}`, 'POST', govde);
  const yenile = async (m: string) => { durumu.degisti = false; bildir(m); await randevuDetay(id); scrollTo(0, 0); };
  // Sayfa açık beklerken oda saatinde düğme kendiliğinden çıksın (form yazılıyorsa bozma).
  const kala = r.baslangic - ODA_ERKEN - t;
  if (r.durum === 'onaylandi' && kala > 0 && kala < 6 * 3600) { const u = $('.ust'); setTimeout(() => u.isConnected && !durumu.degisti && randevuDetay(id).catch(hataBildir), (kala + 1) * 1000); }
  havaleBagla(r.havale, yenile, async () => { await yap({ eylem: 'iptal' }); location.hash = 'randevular'; });
  const iptal = $<HTMLFormElement>('#iptal-form'), sorun = $<HTMLFormElement>('#sorun-form');
  const puan = $<HTMLFormElement>('#puan-form'), yanit = $<HTMLFormElement>('#yanit-form'), sorunYanit = $<HTMLFormElement>('#sorun-yanit');
  if (sorunYanit) formBagla(sorunYanit, async (v) => { await yap({ eylem: 'sorun_yanit', mesaj: v.get('mesaj') }); await yenile('Yanıtın bize ulaştı.'); });
  if (puan) formBagla(puan, async (v) => { await yap({ eylem: 'degerlendir', puan: Number(v.get('puan')), mesaj: v.get('mesaj') }); await yenile('Teşekkürler, değerlendirmen yayınlandı.'); });
  if (yanit) formBagla(yanit, async (v) => { await yap({ eylem: 'yanit', mesaj: v.get('mesaj') }); await yenile('Yanıtın yayınlandı.'); });
  if (iptal) formBagla(iptal, async (v) => { if (!confirm('Randevu iptal edilsin mi? Bu işlem geri alınamaz.')) return; await yap({ eylem: 'iptal', mesaj: v.get('mesaj'), iade }); await yenile('Randevu iptal edildi.'); });
  if (sorun) formBagla(sorun, async (v) => { await yap({ eylem: 'sorun', mesaj: v.get('mesaj') }); await yenile('Bildirimin bize ulaştı.'); });
}

// ---------- astroloğun takvimi ----------
const SAATLER = Array.from({ length: (24 * 60) / ADIM + 1 }, (_, i) => `${String(Math.floor((i * ADIM) / 60)).padStart(2, '0')}:${String((i * ADIM) % 60).padStart(2, '0')}`);
const secenek = (secili: string) => SAATLER.map((s) => `<option ${s === secili ? 'selected' : ''}>${s}</option>`).join('');
export async function takvimSayfasi() {
  const t = await api<Takvim>('takvim');
  const aralik = (gun: number, [a, b]: [string, string]) => `<div class="aralik"><select aria-label="${GUNLER[gun - 1]} başlangıç">${secenek(a)}</select><span>–</span><select aria-label="${GUNLER[gun - 1]} bitiş">${secenek(b)}</select><button type="button" data-cikar aria-label="${GUNLER[gun - 1]} ${a}–${b} aralığını kaldır">Kaldır</button></div>`;
  ana().innerHTML = `<div class="ust"><div><h1>Takvimim</h1><div class="etk">Danışanlar yalnızca bu saatlerin boş olanlarını görür. Türkiye saati.</div></div></div>
    <form id="takvim-form"><div class="kart"><label class="kutu" style="margin:0"><input type="checkbox" name="alim" ${t.alim ? 'checked' : ''}><span><b>Yeni randevu alıyorum</b><br><span class="etk">Kapatırsan alınmış randevuların etkilenmez.</span></span></label></div>
      <div class="kart"><h2>Haftalık çalışma saatlerin</h2>${GUNLER.map((g, i) => `<div class="gun" data-gun="${i + 1}"><b>${g}</b><div class="araliklar">${(t.saatler[i + 1] || []).map((a) => aralik(i + 1, a)).join('')}</div><button type="button" class="btn ikinci" data-ekle aria-label="${g} gününe saat ekle">Saat ekle</button></div>`).join('')}</div>
      <div class="kart"><h2>Kapalı günler</h2><p class="etk">Tatil ya da izin günlerini tek tek ekle.</p><div class="dugmeler" id="kapali"></div>
        <label for="kapali-gun">Gün seç</label><div class="dugmeler"><input id="kapali-gun" type="date" min="${trTarih(simdi())}" style="max-width:200px"><button type="button" class="btn ikinci" id="kapali-ekle">Ekle</button></div></div>
      <div style="margin-top:16px"><button class="btn ana">Takvimi kaydet</button><div class="hata-metni" role="alert"></div></div></form>`;
  const f = $<HTMLFormElement>('#takvim-form'), kapali = new Set(t.kapali.filter((g) => g >= trTarih(simdi())));
  const kapaliCiz = () => { $('#kapali').innerHTML = [...kapali].sort().map((g) => `<button type="button" class="btn ikinci" data-gunsil="${g}" aria-label="${tarih(g)} gününü yeniden aç">${tarih(g)} ×</button>`).join('') || '<span class="etk">Kapalı gün yok.</span>'; };
  kapaliCiz();
  f.addEventListener('click', (e) => {
    const d = (e.target as HTMLElement).closest('button'); if (!d || d.type !== 'button') return;
    if (d.dataset.ekle !== undefined) {
      const g = d.closest<HTMLElement>('.gun')!, son = $$<HTMLSelectElement>('select', g).pop()?.value, bas = Math.min(son ? SAATLER.indexOf(son) + 2 : SAATLER.indexOf('10:00'), SAATLER.length - 3);
      if ($$('.aralik', g).length >= 4) return bildir('Bir güne en fazla 4 aralık eklenebilir.', true);
      $('.araliklar', g).insertAdjacentHTML('beforeend', aralik(Number(g.dataset.gun), [SAATLER[bas], SAATLER[Math.min(bas + 4, SAATLER.length - 1)]]));
    } else if (d.dataset.cikar !== undefined) d.closest('.aralik')!.remove();
    else if (d.dataset.gunsil) { kapali.delete(d.dataset.gunsil); kapaliCiz(); }
    else if (d.id === 'kapali-ekle') { const g = $<HTMLInputElement>('#kapali-gun'); if (!g.value) return; kapali.add(g.value); g.value = ''; kapaliCiz(); }
    durumu.degisti = true;
  });
  formBagla(f, async (v) => {
    const saatler = Object.fromEntries($$('.gun', f).map((g) => [g.dataset.gun, $$('.aralik', g).map((a) => $$<HTMLSelectElement>('select', a).map((s) => s.value))]));
    await api('takvim', 'PUT', { alim: v.has('alim'), saatler, kapali: [...kapali] });
    durumu.degisti = false; bildir('Takvimin kaydedildi.');
  });
}
