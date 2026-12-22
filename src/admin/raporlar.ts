// Gelir raporu ve işlem geçmişi. Tutarlar kuruş gelir.
import { HIZMET } from '../data/hizmetler';
import type { HizmetTuru } from '../uye/ortak';
import { para, RANDEVU_DURUM, type RandevuDurumu, trSaat, trTarih } from '../uye/randevu';
import { $, $$, ana, api, bagliDegil, bildir, excelIndir, gunYaz, kacis, satir, yakinZaman } from './ortak';

// ---------- gelir raporu ----------
type Toplam = { gorusme: number; odeme: number; komisyon: number; iade: number; brut: number; deneme: number };
type Donem = Toplam & { reklam: number; reklamAdet: number };
type Gelir = {
  bagli: boolean; ozet: Donem; onceki: Donem | null; tamAy: boolean; hizmet: { tur: HizmetTuru; odeme: number }[]; astrologlar: (Toplam & { id: string; ad: string })[];
  iadeNedeni: { durum: RandevuDurumu; toplam: number; adet: number } | null; aylar: { ay: string; odeme: number; komisyon: number }[];
};
type Dokum = {
  randevular: { zaman: number; kod: string | null; danisan_ad: string; astrolog_ad: string; tur: HizmetTuru; sure: number; durum: RandevuDurumu; tutar: number; iade: number; komisyon: number; net: number; aktarim: number | null; deneme: number }[];
  reklamlar: { zaman: number; kod: string | null; ad: string; tutar: number; iade: number; deneme: number }[];
};
const IADE_NEDENI: Partial<Record<RandevuDurumu, string>> = { iptal_danisan: 'Danışanın iptali', iptal_astrolog: 'Astroloğun iptali', iptal_yonetim: 'Senin iptal ettiğin randevular', gelmedi_astrolog: 'Astroloğun gelmemesi', tamamlandi: 'Sorun bildirimi' };
const iso = (y: number, a: number, g: number) => new Date(Date.UTC(y, a, g)).toISOString().slice(0, 10);
const ayAdi = (ay: string, uzun = false) => new Date(`${ay}-15T12:00:00Z`).toLocaleDateString('tr-TR', { month: uzun ? 'long' : 'short', timeZone: 'UTC', ...(uzun ? { year: 'numeric' } : {}) });
const gun = (t: string) => gunYaz(Date.parse(`${t}T12:00:00+03:00`) / 1000);
let donemAdi = 'bu', ozel: [string, string] | null = null;

function aralik(): [string, string] {
  const bugun = trTarih(Date.now() / 1000), [y, a] = bugun.split('-').map(Number);
  if (donemAdi === 'gecen') return [iso(y, a - 2, 1), iso(y, a - 1, 0)];
  if (donemAdi === 'alti') return [iso(y, a - 6, 1), bugun];
  return donemAdi === 'ozel' && ozel ? ozel : [iso(y, a - 1, 1), bugun];
}
function grafik(aylar: Gelir['aylar']) {
  const enCok = Math.max(...aylar.map((x) => x.odeme), 1), yuzde = (n: number) => `${Math.max(0, (n / enCok) * 100)}%`;
  return `<div class="grafik" role="img" aria-label="${aylar.map((x) => `${ayAdi(x.ay, true)}: ${para(x.odeme)}, komisyon ${para(x.komisyon)}`).join('. ')}">
    ${aylar.map((x) => `<div class="sutun" title="${ayAdi(x.ay, true)}\nDanışan ödemesi: ${para(x.odeme)}\nKomisyon: ${para(x.komisyon)}\nAstroloğa kalan: ${para(x.odeme - x.komisyon)}"><div class="cubuk"><b>${para(x.odeme).replace(' TL', '')}</b><i class="kalan" style="height:${yuzde(x.odeme - x.komisyon)}"></i><i class="komisyon" style="height:${yuzde(x.komisyon)}"></i></div><span class="etk">${ayAdi(x.ay)}</span></div>`).join('')}</div>`;
}
export async function gelirRaporu() {
  const [bas, bit] = aralik(), v = await api<Gelir>(`/api/gelir?bas=${bas}&bit=${bit}`);
  if (!v.bagli) return bagliDegil('Gelir raporu');
  const o = v.ozet, kutu = (ad: string, d: string, alt: string) => `<div class="kart"><span class="etk">${ad}</span><b>${d}</b><span class="etk">${alt}</span></div>`;
  const fark = v.onceki?.odeme ? Math.round(((o.odeme - v.onceki.odeme) / v.onceki.odeme) * 100) : null, neye = v.tamAy ? 'Bir önceki aya göre' : 'Geçen ayın aynı günlerine göre';
  const kiyas = fark === null ? `${o.gorusme} biten görüşme` : fark === 0 ? `${neye} aynı` : `${neye} %${Math.abs(fark)} ${fark > 0 ? 'fazla' : 'az'}`;
  const oran = o.brut ? (o.iade / o.brut) * 100 : 0, hizmetToplam = v.hizmet.reduce((t, h) => t + h.odeme, 0);
  const donemler: [string, string][] = [['bu', 'Bu ay'], ['gecen', 'Geçen ay'], ['alti', 'Son 6 ay'], ['ozel', 'Tarih seç']];
  const top = (k: 'gorusme' | 'odeme' | 'komisyon') => v.astrologlar.reduce((t, a) => t + a[k], 0);
  ana().innerHTML = `<div class="ust"><div><h1>Gelir raporu</h1><div class="etk">${gun(bas)} ile ${gun(bit)} arası, iadeler düşülmüş tutarlar</div></div><button class="btn ikinci" id="excel">Excel dosyası indir</button></div>
    <div class="sekmeler">${donemler.map(([a, ad]) => `<button data-donem="${a}" class="${a === donemAdi ? 'aktif' : ''}" aria-pressed="${a === donemAdi}">${ad}</button>`).join('')}</div>
    <form class="kart tarih-sec" id="tarih-form" ${donemAdi === 'ozel' ? '' : 'hidden'}><div><label for="g-bas" style="margin-top:0">Başlangıç</label><input id="g-bas" type="date" value="${bas}" required></div><div><label for="g-bit" style="margin-top:0">Bitiş</label><input id="g-bit" type="date" value="${bit}" required></div><button class="btn ana">Göster</button></form>
    ${o.deneme ? `<div class="bilgi"><div>Bu toplamlarda ${o.deneme} deneme randevusu var. Deneme randevularında gerçek para alınmadı.</div></div>` : ''}
    <div class="tutarlar">${kutu('Danışan ödemesi', para(o.odeme), kiyas)}${kutu('Komisyon', para(o.komisyon), o.odeme ? `ödemelerin %${String(Math.round((o.komisyon / o.odeme) * 1000) / 10).replace('.', ',')} kadarı` : 'henüz yok')}${kutu('Video reklamı', para(o.reklam), `${o.reklamAdet} video`)}${kutu('Platform geliri', para(o.komisyon + o.reklam), 'komisyon ve reklam')}</div>
    <div class="basvuru-izgara" style="margin-bottom:16px"><div class="kart" style="display:block"><h2>Aylara göre danışan ödemesi (TL)</h2><div class="gosterge"><span><i class="kalan"></i>Astroloğa kalan</span><span><i class="komisyon"></i>Komisyon</span></div>${grafik(v.aylar)}</div>
      <div><div class="kart"><h2>Nereden geldi</h2>${v.hizmet.map((h) => `<div class="pay"><span>${HIZMET[h.tur].ad}</span><b>${para(h.odeme)}</b><div class="pay-cubuk"><i style="width:${(h.odeme / hizmetToplam) * 100}%"></i></div></div>`).join('') || '<p class="etk" style="margin:0">Bu dönemde ödeme yok.</p>'}</div>
      <div class="kart"><h2>İadeler</h2><dl class="bilgi-liste">${satir('İade edilen', para(o.iade))}${o.iade ? satir('İade oranı', `Ödemelerin %${oran.toFixed(1).replace('.', ',')} kadarı`) : ''}${v.iadeNedeni ? satir('En sık neden', IADE_NEDENI[v.iadeNedeni.durum] || RANDEVU_DURUM[v.iadeNedeni.durum]) : ''}</dl></div></div></div>
    <div class="kart tablo-kap"><h2>Astrologlara göre</h2><table><thead><tr><th>Astrolog</th><th class="sayisal">Biten görüşme</th><th class="sayisal">Danışan ödemesi</th><th class="sayisal">Komisyon</th><th class="sayisal">Astroloğa kalan</th></tr></thead><tbody>
      ${v.astrologlar.map((a) => `<tr><td>${a.id === 'silindi' ? kacis(a.ad) : `<a class="duz" href="#astrolog/${kacis(a.id)}"><b>${kacis(a.ad)}</b></a>`}</td><td class="sayisal">${a.gorusme}</td><td class="sayisal">${para(a.odeme)}</td><td class="sayisal">${para(a.komisyon)}</td><td class="sayisal">${para(a.odeme - a.komisyon)}</td></tr>`).join('') || '<tr><td class="etk" colspan="5">Bu dönemde sonuçlanan randevu yok.</td></tr>'}
      ${v.astrologlar.length > 1 ? `<tr class="toplam"><td>Toplam</td><td class="sayisal">${top('gorusme')}</td><td class="sayisal">${para(top('odeme'))}</td><td class="sayisal">${para(top('komisyon'))}</td><td class="sayisal">${para(top('odeme') - top('komisyon'))}</td></tr>` : ''}</tbody></table>
      <p class="etk" style="margin-bottom:0">Randevular görüşme gününe, video reklamları ödeme gününe göre sayılır. Henüz yapılmamış görüşmeler rapora girmez.</p></div>`;
  $$('[data-donem]').forEach((d) => d.addEventListener('click', () => {
    if (d.dataset.donem === 'ozel') { ozel = [bas, bit]; donemAdi = 'ozel'; $('#tarih-form').hidden = false; $$('[data-donem]').forEach((x) => x.classList.toggle('aktif', x === d)); $('#g-bas').focus(); return; }
    donemAdi = d.dataset.donem!; gelirRaporu().catch((e) => bildir((e as Error).message, true));
  }));
  $('#tarih-form').addEventListener('submit', (e) => { e.preventDefault(); ozel = [$<HTMLInputElement>('#g-bas').value, $<HTMLInputElement>('#g-bit').value]; donemAdi = 'ozel'; gelirRaporu().catch((x) => bildir((x as Error).message, true)); });
  $('#excel').addEventListener('click', async (e) => {
    const d = e.currentTarget as HTMLButtonElement; d.disabled = true;
    try {
      const y = await api<Dokum>(`/api/gelir?bas=${bas}&bit=${bit}&dokum=1`), t = (sn: number) => `${trTarih(sn).split('-').reverse().join('.')} ${trSaat(sn)}`;
      excelIndir(`gelir-${bas}-${bit}`, ['Tarih', 'Sipariş kodu', 'Tür', 'Danışan', 'Astrolog', 'Durum', 'Ücret (TL)', 'İade (TL)', 'Platform geliri (TL)', 'Astroloğa kalan (TL)', 'Astroloğa gönderildi', 'Deneme'], [
        ...y.randevular.map((r) => [t(r.zaman), r.kod, `${HIZMET[r.tur].ad}, ${r.sure} dakika`, r.danisan_ad, r.astrolog_ad, RANDEVU_DURUM[r.durum], r.tutar / 100, r.iade / 100, r.komisyon / 100, r.net / 100, r.aktarim ? t(r.aktarim) : '', r.deneme ? 'Evet' : '']),
        ...y.reklamlar.map((r) => [t(r.zaman), r.kod, 'Video reklamı', '', r.ad, '', r.tutar / 100, r.iade / 100, (r.tutar - r.iade) / 100, 0, '', r.deneme ? 'Evet' : '']),
      ]);
    } catch (x) { bildir((x as Error).message, true); }
    d.disabled = false;
  });
}

// ---------- işlem geçmişi ----------
type Kayit = { id: number; zaman: number; kim: string; eylem: string; tur: string; randevu: string | null; baslangic: number | null; danisan_ad: string | null; astrolog_ad: string | null; reklam: string | null; uye: string | null; uye_ad: string | null; vitrin: string | null };
type Commit = { mesaj: string; kim: string; tarih: string };
const TURLER: Record<string, [string, string]> = { para: ['Para', 'taslak'], dikkat: ['Dikkat', 'gecikti'], randevu: ['Randevu', 'v-hazir'], astrolog: ['Astrolog', 'v-hazir'], uye: ['Üye', 'v-hazir'], reklam: ['Reklam', 'v-hazir'], ayar: ['Ayar', 'v-sirada'], icerik: ['İçerik', 'v-sirada'] };
const GECMIS_SEKME: [string, string][] = [['', 'Tümü'], ['para', 'Para'], ['randevu', 'Randevu'], ['astrolog', 'Astrolog'], ['uye', 'Üye'], ['reklam', 'Reklam'], ['ayar', 'Ayar'], ['icerik', 'İçerik']];
const kimYaz = (k: string) => (k.includes('@') || k === 'yönetici' ? 'Yönetici' : k.charAt(0).toLocaleUpperCase('tr') + k.slice(1));
const ayrinti = (k: Kayit) => (k.randevu ? `${k.danisan_ad} ve ${k.astrolog_ad}, ${gunYaz(k.baslangic!)}` : k.reklam || k.vitrin || k.uye_ad || '');
const ayrintiAdresi = (k: Kayit) => (k.randevu ? `randevu/${k.randevu}` : k.reklam ? 'reklamlar' : k.vitrin ? `astrolog/${k.uye}` : k.uye ? `danisanlar/${k.uye}` : k.tur === 'ayar' ? 'ayarlar' : '');
let gecmisSekmesi = '';
export async function islemGecmisi() {
  const cerceve = (excel: boolean) => `<div class="ust"><div><h1>İşlem geçmişi</h1><div class="etk">Panelde ve üyelik tarafında yapılan önemli işlemler</div></div>${excel ? '<button class="btn ikinci" id="excel">Excel dosyası indir</button>' : ''}</div>
    <div class="sekmeler">${GECMIS_SEKME.map(([a, ad]) => `<button data-sekme="${a}" class="${a === gecmisSekmesi ? 'aktif' : ''}" aria-pressed="${a === gecmisSekmesi}">${ad}</button>`).join('')}</div>`;
  const sekmeBagla = () => $$('[data-sekme]').forEach((d) => d.addEventListener('click', () => { gecmisSekmesi = d.dataset.sekme!; islemGecmisi().catch((e) => bildir((e as Error).message, true)); }));
  if (gecmisSekmesi === 'icerik') {
    const v = await api<{ commitler: Commit[] }>('/api/durum');
    ana().innerHTML = `${cerceve(false)}<div class="kart tablo-kap"><table><thead><tr><th>Zaman</th><th>Kim</th><th>İşlem</th></tr></thead><tbody>${v.commitler.map((c) => `<tr><td style="white-space:nowrap"><b>${yakinZaman(Date.parse(c.tarih) / 1000)}</b></td><td>${kacis(c.kim)}</td><td>${kacis(c.mesaj)}</td></tr>`).join('') || '<tr><td class="etk" colspan="3">Kayıt yok</td></tr>'}</tbody></table><p class="etk" style="margin-bottom:0">Sitenin yazılarında, görsellerinde ve kodunda yapılan son değişiklikler.</p></div>`;
    return sekmeBagla();
  }
  const al = (once = 0, adet = 50) => api<{ bagli: boolean; liste: Kayit[]; devam: boolean }>(`/api/gecmis?tur=${gecmisSekmesi}&adet=${adet}${once ? `&once=${once}` : ''}`);
  let v = await al();
  if (!v.bagli) return bagliDegil('İşlem geçmişi');
  const ciz = () => {
    ana().innerHTML = `${cerceve(true)}<div class="kart tablo-kap"><table><thead><tr><th>Zaman</th><th>Kim</th><th>İşlem</th><th>Ayrıntı</th><th>Tür</th></tr></thead><tbody>
      ${v.liste.map((k) => { const a = ayrintiAdresi(k), m = kacis(ayrinti(k) || (k.tur === 'ayar' ? 'Kurallar ve ayarlar' : '')); return `<tr><td style="white-space:nowrap"><b>${yakinZaman(k.zaman)}</b></td><td>${kacis(kimYaz(k.kim))}</td><td>${kacis(k.eylem)}</td><td>${a ? `<a href="#${kacis(a)}">${m}</a>` : m}</td><td><span class="rozet ${TURLER[k.tur][1]}">${TURLER[k.tur][0]}</span></td></tr>`; }).join('') || '<tr><td class="etk" colspan="5">Bu bölümde kayıt yok.</td></tr>'}</tbody></table>
      ${v.devam ? '<div class="tablo-alt"><span></span><button class="btn ikinci" id="daha">Daha eskileri göster</button></div>' : ''}</div>`;
    sekmeBagla();
    $('#daha')?.addEventListener('click', async (e) => {
      const d = e.currentTarget as HTMLButtonElement; d.disabled = true;
      try { const y = await al(v.liste[v.liste.length - 1].id); v = { ...y, liste: [...v.liste, ...y.liste] }; ciz(); } catch (x) { bildir((x as Error).message, true); d.disabled = false; }
    });
    $('#excel').addEventListener('click', async (e) => {
      const d = e.currentTarget as HTMLButtonElement; d.disabled = true;
      try {
        const y = await al(0, 5000);
        excelIndir('islem-gecmisi', ['Zaman', 'Kim', 'İşlem', 'Ayrıntı', 'Tür'], y.liste.map((k) => [`${trTarih(k.zaman).split('-').reverse().join('.')} ${trSaat(k.zaman)}`, kimYaz(k.kim), k.eylem, ayrinti(k), TURLER[k.tur][0]]));
        if (y.devam) bildir('Dosyaya en yeni 5.000 kayıt yazıldı.');
      } catch (x) { bildir((x as Error).message, true); }
      d.disabled = false;
    });
  };
  ciz();
}
