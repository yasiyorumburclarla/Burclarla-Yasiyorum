// Pazaryeri yönetimi: genel bakıştaki bekleyen işler, sorunlar, danışanlar ve astrolog sayfası.
import { HIZMET, tl } from '../data/hizmetler';
import { IKON, svg } from '../data/ikonlar';
import type { Durum, Hizmet, HizmetTuru } from '../uye/ortak';
import { GUNLER, para, type RandevuDurumu, type Takvim, trSaat, zamanYaz } from '../uye/randevu';
import { $, $$, ana, api, bagliDegil, bildir, excelIndir, gunYaz, kacis, kayitsiz, randevuRozeti, satir, yakinZaman, zaman } from './ortak';

type Kayit = { zaman: number; kim: string; eylem: string };
type RandevuSatiri = { id: string; danisan_ad: string; astrolog_ad: string; tur: HizmetTuru; sure: number; baslangic: number; bitis: number; durum: RandevuDurumu; tutar: number; sorun_durum: string };
const hizmetYaz = (r: { tur: HizmetTuru; sure: number }) => `${HIZMET[r.tur].ad}, ${r.sure} dk`;
const kayitListesi = (l: Kayit[]) => `<ul class="liste">${l.map((x) => `<li><span>${kacis(x.eylem)}</span><span class="etk" style="margin-left:auto">${zaman(x.zaman)}</span></li>`).join('') || '<li class="etk">Kayıt yok</li>'}</ul>`;
const paragraf = (m: string) => `<p style="white-space:pre-line;overflow-wrap:anywhere;margin:4px 0 0">${kacis(m)}</p>`;

// Düğmeyi kilitleyip isteği gönderir; hata olursa bildirir ve düğmeyi geri açar.
async function gonder(d: HTMLButtonElement, adres: string, govde: unknown, bitince: () => unknown) {
  d.disabled = true;
  try { await api(adres, { method: 'POST', body: JSON.stringify(govde) }); kayitsiz.var = false; bildir('Kaydedildi.'); await bitince(); }
  catch (e) { bildir((e as Error).message, true); d.disabled = false; }
}
// Listede seçim: sayfa baştan çizilmeden adres değişir, geri tuşu çalışmaya devam eder.
const adresYaz = (h: string) => { if (location.hash !== `#${h}`) history.pushState(null, '', `#${h}`); };

// ---------- genel bakış ----------
type Is = { adet: number; toplam?: number; ilk?: number | null };
type Ozet = {
  bagli: boolean; simdi: number; havale: Is; iade: Is; aktarim: Is; sorun: (Is & { id: string; danisan_ad: string; astrolog_ad: string; sorun_kim: string }) | null;
  basvuru: (Is & { id: string; ad: string }) | null; reklam: (Is & { ad: string; tutar: number }) | null; site: (Is & { ad: string }) | null; randevular: RandevuSatiri[];
  ay: { gorusme: number; odeme: number; komisyon: number; reklam: number; yeniUye: number; deneme: number };
};
export async function bekleyenler() {
  const v = await api<Ozet>('/api/ozet').catch((e) => ({ bagli: false, hata: (e as Error).message }) as unknown as Ozet & { hata?: string });
  if (!v.bagli) return { isler: `<div class="kart"><h2>Seni bekleyenler</h2><p class="etk" style="margin:0">${kacis((v as { hata?: string }).hata || 'Veritabanı henüz bağlanmadı.')}</p></div>`, yan: '' };
  const yas = (sn?: number | null) => {
    if (!sn) return '';
    const gun = Math.round((Date.parse(new Date((v.simdi + 10800) * 1000).toISOString().slice(0, 10)) - Date.parse(new Date((sn + 10800) * 1000).toISOString().slice(0, 10))) / 86400_000);
    return `<span class="rozet ${gun > 1 ? 'gecikti' : 'taslak'}">${gun < 1 ? 'Bugün' : `${gun} gündür`}</span>`;
  };
  const is = (ikon: keyof typeof IKON, baslik: string, alt: string, rozet: string, adres: string, dugme: string) =>
    `<li class="is"><span class="is-ikon">${svg(IKON[ikon], 20)}</span><span class="is-yazi"><b>${baslik}</b><span class="etk">${alt}</span></span>${rozet}<a class="btn ikinci" href="#${adres}">${dugme}</a></li>`;
  const l = [
    v.havale.adet ? is('cuzdan', `${v.havale.adet} havale kontrol bekliyor`, `Toplam ${para(v.havale.toplam!)}`, yas(v.havale.ilk), 'odemeler', 'Ödemeleri aç') : '',
    v.sorun ? is('uyari', `${v.sorun.adet} sorun bildirildi`, `İlk bildiren: ${kacis(v.sorun.sorun_kim === 'astrolog' ? v.sorun.astrolog_ad : v.sorun.danisan_ad)}`, yas(v.sorun.ilk), `sorunlar/${kacis(v.sorun.id)}`, 'Sorunu aç') : '',
    v.iade.adet ? is('cuzdan', `${v.iade.adet} iade gönderilecek`, `Toplam ${para(v.iade.toplam!)}`, '', 'odemeler', 'Ödemeleri aç') : '',
    v.basvuru ? is('belge', `${v.basvuru.adet} astrolog başvurusu`, kacis(v.basvuru.ad), yas(v.basvuru.ilk), v.basvuru.adet > 1 ? 'basvurular' : `basvuru/${kacis(v.basvuru.id)}`, 'Başvuruyu incele') : '',
    v.reklam ? is('kamera', `${v.reklam.adet} video reklamı`, `${kacis(v.reklam.ad)}, ${para(v.reklam.tutar)}`, yas(v.reklam.ilk), 'reklamlar', 'Videoyu izle') : '',
    v.site ? is('tarayici', `${v.site.adet} web sitesi talebi`, `${kacis(v.site.ad)} aranmayı bekliyor`, yas(v.site.ilk), 'siteler', 'Talepleri aç') : '',
    v.aktarim.adet ? is('cuzdan', `${v.aktarim.adet} astroloğa ödeme hazır`, `Toplam ${para(v.aktarim.toplam!)} gönderilecek`, '', 'odemeler', 'Ödemeleri aç') : '',
  ].join('');
  const durum = (r: RandevuSatiri) => (r.durum === 'onaylandi' && r.sorun_durum !== 'acik' && r.baslangic <= v.simdi ? '<span class="rozet taslak">Şu an sürüyor</span>' : randevuRozeti(r));
  const ayAdi = new Date(v.simdi * 1000).toLocaleDateString('tr-TR', { month: 'long', timeZone: 'Europe/Istanbul' });
  return {
    isler: `<div class="kart"><h2>Seni bekleyenler</h2>${l ? `<ul class="liste">${l}</ul>` : '<p class="etk" style="margin:0">Bekleyen iş yok.</p>'}</div>`,
    yan: `<div class="kart"><h2>Bugünkü randevular</h2>${v.randevular.length ? `<ul class="liste">${v.randevular.map((r) => `<li><b class="saat">${trSaat(r.baslangic).replace(':', '.')}</b><a class="is-yazi duz" href="#randevu/${kacis(r.id)}">${kacis(r.danisan_ad)} ve ${kacis(r.astrolog_ad)}<span class="etk">${hizmetYaz(r)}</span></a>${durum(r)}</li>`).join('')}</ul>` : '<p class="etk" style="margin:0">Bugün randevu yok.</p>'}</div>
      <div class="kart"><h2>${ayAdi} ayı</h2><dl class="bilgi-liste">${satir('Biten görüşme', String(v.ay.gorusme))}${satir('Danışan ödemesi', para(v.ay.odeme))}${satir('Platform geliri', para(v.ay.komisyon + v.ay.reklam))}${satir('Yeni üye', String(v.ay.yeniUye))}</dl>
      ${v.ay.deneme ? `<p class="etk">Bu toplamlarda ${v.ay.deneme} deneme randevusu var.</p>` : ''}<p style="margin:14px 0 0"><a href="#gelir">Gelir raporunu aç</a></p></div>`,
  };
}

// ---------- sorunlar ----------
type SorunSatiri = { id: string; danisan_ad: string; astrolog_ad: string; sorun: string; sorun_kim: string; sorun_durum: string; baslangic: number; tutar: number; iade: number; bildirim: number | null };
type SorunDetayi = RandevuSatiri & {
  danisan_email: string; astrolog_email: string; iade: number; odeme_zaman: number | null; aktarim: number | null; aciklama: string; sorun: string; sorun_kim: string; surum: number; komisyon: number;
  kayitlar: Kayit[]; katilim: { kim: string; giris: number; son: number }[]; sorun_yanit: { metin: string; zaman: number } | null; tasinir: boolean; saatler: number[];
};
let sorunSekmesi = 'acik';
export async function sorunlar(id: string, sayac: () => void) {
  const v = await api<{ bagli: boolean; liste: SorunSatiri[] }>('/api/sorunlar');
  if (!v.bagli) return bagliDegil('Sorunlar');
  const SEKME: Record<string, [string, SorunSatiri[]]> = { acik: ['Açık', v.liste.filter((s) => s.sorun_durum === 'acik')], kapandi: ['Kapanan', v.liste.filter((s) => s.sorun_durum !== 'acik')], tumu: ['Tümü', v.liste] };
  if (id && !SEKME[sorunSekmesi][1].some((s) => s.id === id)) sorunSekmesi = 'tumu';
  let secili = id, sira = 0;
  const rozet = (s: SorunSatiri) => (s.sorun_durum === 'acik' ? '<span class="rozet gecikti">Açık</span>' : `<span class="rozet v-sirada">Kapandı, ${!s.iade ? 'iade yok' : s.iade >= s.tutar ? 'tam iade' : `${para(s.iade)} iade`}</span>`);
  const ciz = () => {
    const l = SEKME[sorunSekmesi][1];
    ana().innerHTML = `<div class="ust"><div><h1>Sorunlar</h1><div class="etk">${SEKME.acik[1].length ? `${SEKME.acik[1].length} açık sorun` : 'Açık sorun yok'}</div></div></div>
      <div class="sekmeler">${Object.entries(SEKME).map(([a, [ad, x]]) => `<button data-sekme="${a}" class="${a === sorunSekmesi ? 'aktif' : ''}" aria-pressed="${a === sorunSekmesi}">${ad} (${x.length})</button>`).join('')}</div>
      ${l.length ? `<div class="liste-detay dar ${secili ? 'secili' : ''}"><div class="secim">${l.map((s) => `<button data-id="${kacis(s.id)}"><span class="secim-ust"><b>${kacis(s.sorun_kim === 'astrolog' ? s.astrolog_ad : s.danisan_ad)}</b>${rozet(s)}</span><span class="kisalt">${kacis(s.sorun)}</span><span class="etk">${s.bildirim ? `${yakinZaman(s.bildirim)}, ` : ''}${para(s.tutar)}</span></button>`).join('')}</div><div id="detay"></div></div>`
        : `<div class="kart etk">${sorunSekmesi === 'acik' ? 'Açık sorun yok. Danışan veya astrolog bir görüşme için sorun bildirince burada görünür.' : 'Bu bölümde sorun yok.'}</div>`}`;
    $$('[data-sekme]').forEach((d) => d.addEventListener('click', () => { sorunSekmesi = d.dataset.sekme!; secili = ''; adresYaz('sorunlar'); ciz(); }));
    $$('.secim [data-id]').forEach((d) => d.addEventListener('click', () => { secili = d.dataset.id!; adresYaz(`sorunlar/${secili}`); $('.liste-detay').classList.add('secili'); detay(secili); }));
    const ilk = secili || (matchMedia('(min-width:901px)').matches ? l[0]?.id : '');
    if (ilk) detay(ilk);
  };
  const detay = async (kim: string) => {
    const bu = ++sira, kap = $('#detay');
    $$('.secim [data-id]').forEach((d) => { d.classList.toggle('aktif', d.dataset.id === kim); d.setAttribute('aria-current', String(d.dataset.id === kim)); });
    kap.innerHTML = '<div class="yukleme">Yükleniyor…</div>';
    let r: SorunDetayi;
    try { r = await api<SorunDetayi>(`/api/randevu/${encodeURIComponent(kim)}`); } catch (e) { if (bu === sira) kap.innerHTML = `<div class="kart">${kacis((e as Error).message)}</div>`; return; }
    if (bu !== sira || !kap.isConnected) return;
    const danisanBildirdi = r.sorun_kim !== 'astrolog', acik = r.sorun_durum === 'acik', girdi = (k: string) => r.katilim.find((x) => x.kim === k);
    const yazi = (ad: string, m: string) => `<div class="ifade ${ad === 'Astrolog' ? 'astrolog' : ''}"><b>${ad} yazdı</b>${paragraf(m)}</div>`;
    const olay: [number, string][] = [[r.baslangic, 'Görüşme saati başladı'], [r.bitis, 'Görüşme saati bitti']];
    for (const [k, ad] of [['danisan', 'Danışan'], ['astrolog', 'Astrolog']]) { const g = girdi(k); if (g) olay.push([g.giris, `${ad} odaya girdi`], [g.son, `${ad} en son odada görüldü`]); }
    const gelmeyen = [['danisan', 'Danışan'], ['astrolog', 'Astrolog']].filter(([k]) => !girdi(k)).map(([, ad]) => ad);
    const bitti = r.durum !== 'onaylandi', karar = acik && bitti && !r.aktarim;
    const dugme = (eylem: string, ad: string, tur = 'ikinci', yuzde = '') => `<button class="btn ${tur}" data-eylem="${eylem}" ${yuzde ? `data-yuzde="${yuzde}"` : ''}>${ad}</button>`;
    const islemler = karar ? [
      r.odeme_zaman && r.iade < r.tutar ? (girdi('astrolog') ? dugme('iade', `Tam iade, ${para(r.tutar)}`, 'ana', '100') : dugme('astrolog_gelmedi', `Astrolog gelmedi, tam iade, ${para(r.tutar)}`, 'ana')) : '',
      r.odeme_zaman && r.iade < r.tutar / 2 ? dugme('iade', `Yarım iade, ${para(Math.round(r.tutar / 2))}`, 'ikinci', '50') : '',
      !r.iade && !girdi('danisan') && r.durum === 'tamamlandi' ? dugme('danisan_gelmedi', 'Danışan gelmedi, iade yok') : '',
      dugme('sorun_kapat', 'İadesiz kapat'),
    ].join('') : '';
    kap.innerHTML = `<button class="btn ikinci geri" type="button">Listeye dön</button>
      <div class="kart"><h2>${kacis(r.danisan_ad)} ve ${kacis(r.astrolog_ad)}</h2><p class="etk" style="margin:-8px 0 14px">${hizmetYaz(r)}, ${zaman(r.baslangic)}, ${para(r.tutar)}. <a href="#randevu/${kacis(r.id)}">Randevuyu aç</a></p>
        <div class="ifadeler">${yazi(danisanBildirdi ? 'Danışan' : 'Astrolog', r.sorun)}${r.sorun_yanit ? yazi(danisanBildirdi ? 'Astrolog' : 'Danışan', r.sorun_yanit.metin) : `<div class="ifade bos"><b>${danisanBildirdi ? 'Astrolog' : 'Danışan'}</b><p style="margin:4px 0 0">${acik ? 'Henüz yanıt yazmadı.' : 'Yanıt yazmadı.'}</p></div>`}</div>
        <p class="etk" style="margin:14px 0 0">Danışan: ${kacis(r.danisan_email || 'hesap silindi')}<br>Astrolog: ${kacis(r.astrolog_email || 'hesap silindi')}</p></div>
      <div class="kart"><h2>Odaya giriş kayıtları</h2><ul class="liste">${olay.sort((a, b) => a[0] - b[0]).map(([t, m]) => `<li><b class="saat">${trSaat(t).replace(':', '.')}</b><span>${m}</span></li>`).join('')}${gelmeyen.map((x) => `<li><b class="saat"></b><span><b>${x} odaya hiç girmedi</b></span></li>`).join('')}</ul></div>
      ${acik ? `<div class="kart"><h2>Karar</h2>${bitti ? `<label for="s-mesaj" style="margin-top:0">Açıklama (danışan ve astrolog görür)</label><textarea id="s-mesaj" maxlength="1000"></textarea><div class="dugmeler" style="margin-top:14px">${islemler}</div>
        ${r.tasinir && r.saatler.length ? `<div class="ayrac"><label for="s-saat" style="margin-top:0">Ya da yeni bir saat ver</label><div class="yan-yana"><select id="s-saat">${r.saatler.map((s) => `<option value="${s}">${zamanYaz(s)}</option>`).join('')}</select>${dugme('yeni_saat', 'Yeni saat ver')}</div><p class="etk" style="margin:8px 0 0">Aynı ücretle yeniden görüşürler. Önce ikisiyle de konuş.</p></div>` : r.tasinir ? '<p class="etk">Astroloğun takviminde ikisine de uyan boş saat yok, bu yüzden yeni saat verilemiyor.</p>' : ''}
        <p class="etk" style="margin:14px 0 0">Karar verilene kadar astroloğun bu randevudan alacağı bekletilir. İade havalesini sen gönderir, Ödemeler bölümünde işaretlersin.</p>` : '<p style="margin:0">Görüşme saati henüz bitmedi. Bitince burada karar verebilirsin.</p>'}</div>`
        : `<div class="kart"><h2>Karar</h2>${paragraf(r.aciklama)}<p class="etk" style="margin:10px 0 0">${r.iade ? `${para(r.iade)} iade` : 'İade yok'}</p></div>`}
      <div class="kart"><h2>Geçmiş</h2>${kayitListesi(r.kayitlar)}</div>`;
    $('.geri', kap).addEventListener('click', () => { secili = ''; adresYaz('sorunlar'); $('.liste-detay').classList.remove('secili'); });
    $('#s-mesaj', kap)?.addEventListener('input', () => { kayitsiz.var = true; });
    $$<HTMLButtonElement>('[data-eylem]', kap).forEach((d) => d.addEventListener('click', () => {
      const mesaj = $<HTMLTextAreaElement>('#s-mesaj');
      if (!mesaj.value.trim()) { bildir('Önce açıklama yaz. Danışan ve astrolog görür.', true); mesaj.focus(); return; }
      if (!confirm(`${d.textContent}: onaylıyor musun?`)) return;
      gonder(d, `/api/randevu/${encodeURIComponent(kim)}`, { eylem: d.dataset.eylem, surum: r.surum, mesaj: mesaj.value, yuzde: Number(d.dataset.yuzde), baslangic: Number($<HTMLSelectElement>('#s-saat')?.value) }, async () => { sayac(); await sorunlar(d.dataset.eylem === 'yeni_saat' ? '' : kim, sayac); });
    }));
  };
  ciz();
}

// ---------- danışanlar ----------
type DanisanSatiri = { id: string; ad: string; email: string; dogrulandi: number; olusturma: number; randevu: number; odeme: number; donuk: number; sorun: number };
type UyeDetayi = {
  id: string; ad: string; email: string; rol: string; dogrulandi: number; olusturma: number; giris: number | null; donuk: { neden: string; zaman: number } | null; randevular: RandevuSatiri[]; kayitlar: Kayit[];
  ozet: { adet: number; tamam: number; odeme: number; iade: number; yaklasan: number; sorun: string | null };
};
const SUZ: [string, string][] = [['tumu', 'Tümü'], ['alan', 'Randevu alan'], ['almayan', 'Hiç almayan'], ['donuk', 'Dondurulan']];
let danisanSuz = 'tumu';
export async function danisanlar(id: string) {
  type Yanit = { bagli: boolean; liste: DanisanSatiri[]; sayilar: Record<string, number> };
  const al = (atla: number, adet = 50) => api<Yanit>(`/api/uyeler?suz=${danisanSuz}&atla=${atla}&adet=${adet}`);
  let v = await al(0), secili = id, sira = 0;
  if (!v.bagli) return bagliDegil('Danışanlar');
  const durum = (d: DanisanSatiri) => (d.donuk ? '<span class="rozet v-sirada">Donduruldu</span>' : d.sorun ? '<span class="rozet gecikti">Açık sorunu var</span>' : d.dogrulandi ? '<span class="rozet yayinda">Etkin</span>' : '<span class="rozet taslak">E-posta doğrulanmadı</span>');
  const ciz = () => {
    const toplam = v.sayilar[danisanSuz];
    ana().innerHTML = `<div class="ust"><div><h1>Danışanlar</h1><div class="etk">${v.sayilar.tumu} üye, yeni üyeler önce</div></div><button class="btn ikinci" id="excel">Excel dosyası indir</button></div>
      <div class="sekmeler">${SUZ.map(([a, ad]) => `<button data-suz="${a}" class="${a === danisanSuz ? 'aktif' : ''}" aria-pressed="${a === danisanSuz}">${ad} (${v.sayilar[a]})</button>`).join('')}</div>
      <div class="liste-detay ${secili ? 'secili' : ''}"><div class="kart tablo-kap"><table><thead><tr><th>Danışan</th><th>Üyelik</th><th class="sayisal">Randevu</th><th class="sayisal">Ödeme</th><th>Durum</th></tr></thead><tbody>
        ${v.liste.map((d) => `<tr class="tik" data-id="${kacis(d.id)}"><td><a class="duz" href="#danisanlar/${kacis(d.id)}"><b>${kacis(d.ad)}</b></a><br><span class="etk">${kacis(d.email)}</span></td><td>${gunYaz(d.olusturma)}</td><td class="sayisal">${d.randevu}</td><td class="sayisal">${para(d.odeme)}</td><td>${durum(d)}</td></tr>`).join('') || '<tr><td class="etk" colspan="5">Bu bölümde üye yok.</td></tr>'}</tbody></table>
        ${v.liste.length < toplam ? `<div class="tablo-alt"><span class="etk">${toplam} üyeden ${v.liste.length} tanesi gösteriliyor</span><button class="btn ikinci" id="daha">Daha fazla göster</button></div>` : ''}</div><div id="detay"></div></div>`;
    $$('[data-suz]').forEach((d) => d.addEventListener('click', async () => {
      danisanSuz = d.dataset.suz!; secili = ''; adresYaz('danisanlar');
      try { v = await al(0); ciz(); } catch (e) { bildir((e as Error).message, true); }
    }));
    $$('tr.tik').forEach((tr) => tr.addEventListener('click', (e) => { e.preventDefault(); secili = tr.dataset.id!; adresYaz(`danisanlar/${secili}`); $('.liste-detay').classList.add('secili'); detay(secili); }));
    $('#daha')?.addEventListener('click', async (e) => {
      const d = e.currentTarget as HTMLButtonElement; d.disabled = true;
      try { const y = await al(v.liste.length); v = { ...y, liste: [...v.liste, ...y.liste] }; ciz(); } catch (x) { bildir((x as Error).message, true); d.disabled = false; }
    });
    $('#excel').addEventListener('click', async (e) => {
      const d = e.currentTarget as HTMLButtonElement; d.disabled = true;
      try {
        const hepsi: DanisanSatiri[] = [];
        for (;;) { const y = await al(hepsi.length, 1000); hepsi.push(...y.liste); if (y.liste.length < 1000) break; }
        excelIndir('danisanlar', ['Ad', 'E-posta', 'E-posta doğrulandı', 'Üyelik tarihi', 'Randevu', 'Ödeme (TL)', 'Durum'], hepsi.map((x) => [x.ad, x.email, x.dogrulandi ? 'Evet' : 'Hayır', new Date(x.olusturma * 1000).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' }), x.randevu, x.odeme / 100, x.donuk ? 'Donduruldu' : 'Etkin']));
      } catch (x) { bildir((x as Error).message, true); }
      d.disabled = false;
    });
    if (secili) detay(secili); else bos();
  };
  const bos = () => { $('#detay').innerHTML = '<div class="kart masaustu"><p class="etk" style="margin:0">Ayrıntılarını görmek için listeden bir danışan seç.</p></div>'; };
  const detay = async (kim: string) => {
    const bu = ++sira, kap = $('#detay');
    $$('tr.tik').forEach((t) => t.classList.toggle('secili', t.dataset.id === kim));
    kap.innerHTML = '<div class="yukleme">Yükleniyor…</div>';
    let u: UyeDetayi;
    try { u = await api<UyeDetayi>(`/api/uye/${encodeURIComponent(kim)}`); } catch (e) { if (bu === sira) kap.innerHTML = `<div class="kart">${kacis((e as Error).message)}</div>`; return; }
    if (bu !== sira || !kap.isConnected) return;
    const o = u.ozet;
    kap.innerHTML = `<button class="btn ikinci geri" type="button">Listeye dön</button>
      <div class="kart"><h2>${kacis(u.ad)}</h2><p class="etk" style="margin:-8px 0 14px;overflow-wrap:anywhere">${kacis(u.email)}, e-posta ${u.dogrulandi ? 'doğrulandı' : 'doğrulanmadı'}</p>
        ${u.donuk ? `<div class="bilgi"><div><b>Hesap donduruldu</b>, ${zaman(u.donuk.zaman)}<br>${kacis(u.donuk.neden)}</div></div>` : ''}
        <dl class="bilgi-liste">${satir('Randevular', o.adet ? `${o.adet} randevu, ${o.tamam} tamamlandı${o.yaklasan ? `, ${o.yaklasan} yaklaşan` : ''}` : 'Henüz yok')}${satir('Toplam ödeme', para(o.odeme))}${satir('İade', o.iade ? para(o.iade) : 'Yok')}${satir('Üyelik', gunYaz(u.olusturma))}${satir('Son giriş', u.giris ? yakinZaman(u.giris) : 'Açık oturumu yok')}</dl>
        <div class="islemler">${o.sorun ? `<a class="btn ana" href="#sorunlar/${kacis(o.sorun)}">Sorunu aç</a>` : ''}
          ${u.donuk ? '<button class="btn ikinci" data-eylem="ac">Hesabı yeniden aç</button>' : '<button class="btn tehlike" data-ac="dondur">Hesabı dondur</button>'}<button class="btn tehlike" data-ac="sil">Verilerini sil</button></div>
        <form id="u-dondur" hidden><label for="u-neden">Neden donduruyorsun? (yalnızca sen görürsün)</label><textarea id="u-neden" maxlength="300" required></textarea><p class="etk">Üye giriş yapamaz ve açık oturumları kapanır. Verileri durur, istediğinde yeniden açarsın.</p><button class="btn tehlike">Hesabı dondur</button></form>
        <form id="u-sil" hidden><p style="margin-bottom:0"><b>Bu işlem geri alınamaz.</b> Üyenin hesabı, yazışmaları ve değerlendirmeleri kalıcı olarak silinir. Ödeme kayıtları isimsiz olarak kalır.</p><label for="u-onay">Onaylamak için e-posta adresini yaz</label><input id="u-onay" autocomplete="off" required placeholder="${kacis(u.email)}"><button class="btn tehlike" style="margin-top:12px">Kalıcı olarak sil</button></form></div>
      ${u.randevular.length ? `<div class="kart"><h2>Son randevuları</h2><ul class="liste">${u.randevular.map((r) => `<li><a class="is-yazi duz" href="#randevu/${kacis(r.id)}">${kacis(r.astrolog_ad)}<span class="etk">${yakinZaman(r.baslangic)}, ${para(r.tutar)}</span></a>${randevuRozeti(r)}</li>`).join('')}</ul></div>` : ''}
      ${u.kayitlar.length ? `<div class="kart"><h2>Geçmiş</h2>${kayitListesi(u.kayitlar)}</div>` : ''}
      <div class="kart"><h2>Gizlilik</h2><p style="margin:0">Doğum bilgilerini ve yazışmaları burada göremezsin. Bunları yalnızca danışan ile randevu aldığı astrolog görür.</p></div>`;
    const adres = `/api/uye/${encodeURIComponent(kim)}`, bas = async (sec: string) => { v = await al(0, Math.max(50, v.liste.length)); secili = sec; if (!sec) adresYaz('danisanlar'); ciz(); };
    $('.geri', kap).addEventListener('click', () => { secili = ''; adresYaz('danisanlar'); $('.liste-detay').classList.remove('secili'); $$('tr.tik').forEach((t) => t.classList.remove('secili')); bos(); });
    $$('[data-ac]', kap).forEach((d) => d.addEventListener('click', () => { for (const f of ['dondur', 'sil']) $(`#u-${f}`).hidden = f !== d.dataset.ac || !$(`#u-${f}`).hidden; $(`#u-${d.dataset.ac} :is(input, textarea)`)?.focus(); }));
    $('[data-eylem="ac"]', kap)?.addEventListener('click', (e) => gonder(e.currentTarget as HTMLButtonElement, adres, { eylem: 'ac' }, () => bas(kim)));
    $('#u-dondur').addEventListener('submit', (e) => { e.preventDefault(); gonder($<HTMLButtonElement>('#u-dondur button'), adres, { eylem: 'dondur', neden: $<HTMLTextAreaElement>('#u-neden').value }, () => bas(kim)); });
    $('#u-sil').addEventListener('submit', (e) => { e.preventDefault(); gonder($<HTMLButtonElement>('#u-sil button'), adres, { eylem: 'sil', onay: $<HTMLInputElement>('#u-onay').value }, () => bas('')); });
  };
  ciz();
}

// ---------- astrolog sayfası ----------
type AstrologDetayi = {
  uye_id: string; slug: string; ad: string; alan: string; email: string; goster: number; olusturma: number; basvuru: string; durum: Durum; degisiklik: number; guncelleme: number; ic_not: string; hizmetler: Hizmet[];
  ayar: { one_cikan: number; randevu: number; komisyon: number | null }; genelKomisyon: number; sureler: number[]; acikHizmetler: HizmetTuru[]; takvim: Takvim | null; puan: { ort: number | null; adet: number };
  ay: { gorusme: number; iptal: number; kazanc: number }; hazir: { adet: number; toplam: number }; randevular: RandevuSatiri[]; yaklasan: number;
};
export async function astrologSayfasi(id: string) {
  const a = await api<AstrologDetayi>(`/api/astrolog/${encodeURIComponent(id)}`), askida = a.durum === 'askida';
  const ayAdi = new Date().toLocaleDateString('tr-TR', { month: 'long', timeZone: 'Europe/Istanbul' });
  const kutu = (ad: string, d: string, alt: string) => `<div class="kart"><span class="etk">${ad}</span><b>${d}</b><span class="etk">${alt}</span></div>`;
  const turler = [...new Set(a.hizmetler.map((h) => h.tur))], sureler = [...new Set(a.hizmetler.map((h) => h.sure))].sort((x, y) => x - y);
  // Saatleri aynı olan günler tek satırda
  const gunler = new Map<string, string[]>();
  if (a.takvim) for (let g = 1; g <= 7; g++) { const s = a.takvim.saatler[g]; if (s) { const m = s.map(([x, y]) => `${x.replace(':', '.')}–${y.replace(':', '.')}`).join(' ve '); gunler.set(m, [...(gunler.get(m) || []), GUNLER[g - 1]]); } }
  const secenek = (ad: string, var_: boolean, baslik: string, m: string, kapali = false) => `<label class="onay"><input type="checkbox" id="a-${ad}" ${var_ ? 'checked' : ''} ${kapali ? 'disabled' : ''}><span><b>${baslik}</b><br><span class="etk">${m}</span></span></label>`;
  ana().innerHTML = `<div class="ust"><div><a href="#astrologlar">Tüm astrologlar</a><h1>${kacis(a.ad)}</h1><div class="etk" style="margin-top:6px">${askida ? '<span class="rozet gecikti">Askıda</span> ' : ''}${kacis(a.alan)}. ${gunYaz(a.olusturma)} tarihinden beri üye.</div></div>
      <div class="dugmeler">${a.goster ? `<a class="btn ikinci" href="/astrologlar/${kacis(a.slug)}/" target="_blank" rel="noopener">Sitedeki profili aç</a>` : ''}<a class="btn ikinci" href="#basvuru/${kacis(a.basvuru)}">Başvuru ve belgeler</a></div></div>
    ${a.degisiklik ? `<div class="bilgi"><div>Bu astroloğun onay bekleyen profil değişikliği var. <a href="#basvuru/${kacis(a.basvuru)}">İncele</a></div></div>` : ''}
    <div class="tutarlar">${kutu(`${ayAdi} görüşmeleri`, String(a.ay.gorusme), `${a.ay.iptal} iptal`)}${kutu('Puan', a.puan.adet ? a.puan.ort!.toFixed(1).replace('.', ',') : 'Yok', `${a.puan.adet} değerlendirme`)}${kutu(`${ayAdi} kazancı`, para(a.ay.kazanc), 'komisyon düşülmüş')}${kutu('Ödenmeye hazır', para(a.hazir.toplam), `${a.hazir.adet} randevu`)}</div>
    <div class="basvuru-izgara"><div>
      <div class="kart tablo-kap"><h2>Hizmetler ve fiyatlar</h2><table><thead><tr><th>Hizmet</th>${sureler.map((s) => `<th class="sayisal">${s} dakika</th>`).join('')}<th>Durum</th></tr></thead><tbody>
        ${turler.map((t) => `<tr><td><b>${HIZMET[t].ad}</b></td>${sureler.map((s) => { const h = a.hizmetler.find((x) => x.tur === t && x.sure === s); return `<td class="sayisal">${h ? tl(h.fiyat) : ''}</td>`; }).join('')}<td>${a.acikHizmetler.includes(t) ? '<span class="rozet yayinda">Açık</span>' : '<span class="rozet v-sirada">Ayarlardan kapalı</span>'}</td></tr>`).join('')}</tbody></table></div>
      <div class="kart tablo-kap"><h2>Son randevular</h2><table><thead><tr><th>Danışan</th><th>Zaman</th><th>Hizmet</th><th class="sayisal">Ücret</th><th>Durum</th></tr></thead><tbody>
        ${a.randevular.map((r) => `<tr class="tik" data-id="${kacis(r.id)}"><td><a class="duz" href="#randevu/${kacis(r.id)}"><b>${kacis(r.danisan_ad)}</b></a></td><td>${yakinZaman(r.baslangic)}</td><td>${hizmetYaz(r)}</td><td class="sayisal">${para(r.tutar)}</td><td>${randevuRozeti(r)}</td></tr>`).join('') || '<tr><td class="etk" colspan="5">Henüz randevusu yok.</td></tr>'}</tbody></table></div>
      <div class="kart"><h2>Haftalık çalışma saatleri</h2>${a.takvim && !a.takvim.alim ? '<p>Astrolog şu an randevu almayı kendisi kapattı.</p>' : ''}${gunler.size ? `<dl class="bilgi-liste">${[...gunler].map(([m, g]) => satir(g.join(', '), m)).join('')}${satir('Kapalı günler', a.takvim!.kapali.slice(0, 12).map((x) => gunYaz(Date.parse(`${x}T12:00:00+03:00`) / 1000)).join(', '))}</dl>` : '<p class="etk" style="margin:0">Astrolog henüz çalışma saati eklemedi. Saat eklenmeden randevu alınamaz.</p>'}</div>
    </div><div>
      <form class="kart" id="a-ayar"><h2>Yönetim</h2>
        ${secenek('goster', Boolean(a.goster), 'Vitrinde göster', askida ? 'Askıdayken gösterilemez.' : 'Kapatırsan profil siteden kalkar.', askida)}
        ${secenek('one', Boolean(a.ayar.one_cikan), 'Ana sayfada öne çıkar', 'Vitrinin ilk sırasında görünür.')}
        ${secenek('randevu', Boolean(a.ayar.randevu), 'Yeni randevu alabilir', 'Kapatırsan var olan randevular sürer.')}
        <label for="a-komisyon">Bu astrolog için komisyon (%)</label><input id="a-komisyon" type="number" min="0" max="90" step="1" inputmode="numeric" value="${a.ayar.komisyon ?? ''}" placeholder="${a.genelKomisyon}">
        <p class="etk">Boş bırakırsan genel oran olan %${a.genelKomisyon} geçerli olur. Değişiklik yalnızca yeni randevulara uygulanır.</p><button class="btn ana" style="width:100%">Kaydet</button></form>
      <form class="kart" id="a-not"><h2>Kendi notun</h2><label for="a-metin" style="margin-top:0">Yalnızca sen görürsün</label><textarea id="a-metin" maxlength="2000">${kacis(a.ic_not)}</textarea><button class="btn ikinci" style="width:100%;margin-top:12px">Notu kaydet</button></form>
      <form class="kart" id="a-aski"><h2>${askida ? 'Askıdan çıkarma' : 'Askıya alma'}</h2><p>${askida ? 'Profil yeniden vitrine çıkar ve randevu alınabilir.' : `Profil vitrinden kalkar, yeni randevu alınamaz.${a.yaklasan ? ` Önündeki ${a.yaklasan} randevu kendiliğinden iptal olmaz, kararı Randevular bölümünde sen verirsin.` : ''}`}</p>
        ${askida ? '<button class="btn ana">Askıdan çıkar</button>' : '<label for="a-neden">Astroloğa not</label><textarea id="a-neden" maxlength="1000" required placeholder="Zorunlu. Astrolog görür."></textarea><button class="btn tehlike" style="margin-top:12px">Askıya al</button>'}</form>
    </div></div>`;
  $$('tr.tik').forEach((tr) => tr.addEventListener('click', () => (location.hash = `randevu/${tr.dataset.id}`)));
  $$('form', ana()).forEach((f) => f.addEventListener('input', () => { kayitsiz.var = true; }));
  const bagla = (s: string, adres: string, govde: () => unknown, soru = '') => $(s).addEventListener('submit', (e) => { e.preventDefault(); if (!soru || confirm(soru)) gonder($<HTMLButtonElement>(`${s} button`), adres, govde(), () => astrologSayfasi(id)); });
  const isaret = (x: string) => $<HTMLInputElement>(`#a-${x}`).checked, basvuru = `/api/basvuru/${encodeURIComponent(a.basvuru)}`;
  bagla('#a-ayar', `/api/astrolog/${encodeURIComponent(id)}`, () => ({ goster: isaret('goster'), one_cikan: isaret('one'), randevu: isaret('randevu'), komisyon: $<HTMLInputElement>('#a-komisyon').value.trim() }));
  bagla('#a-not', basvuru, () => ({ eylem: 'not', guncelleme: a.guncelleme, icNot: $<HTMLTextAreaElement>('#a-metin').value }));
  bagla('#a-aski', basvuru, () => ({ eylem: askida ? 'askidan' : 'askiya', guncelleme: a.guncelleme, mesaj: $<HTMLTextAreaElement>('#a-neden')?.value ?? '' }), askida ? '' : 'Profil askıya alınıp vitrinden kaldırılsın mı?');
}
