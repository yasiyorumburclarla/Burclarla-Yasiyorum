// Üye panelinde video reklamı: astrolog 1 dakikalık videosunu, sosyal medyasını ve web sitesini ekler, ücretini öder.
import { $, ana, bildir, form as durumu, hataBildir, kacis, tarih } from './arayuz';
import { api, type DurumBilgi, formBagla } from './istemci';
import { BAGLANTILAR, type BaglantiTuru, enBuyuk, REKLAM_DURUM, type ReklamDurumu } from './ortak';
import { para, trTarih } from './randevu';
import { videoHazirla } from './video';

type Reklamim = { id: string; video: string; site: string; baglantilar: Partial<Record<BaglantiTuru, string>>; durum: ReklamDurumu; tutma: number; tutar: number; gun: number; iade: number; baslangic: number | null; bitis: number | null; mesaj: string; olusturma: number };
type Veri = { profil: boolean; baglantilar: Partial<Record<BaglantiTuru, string>>; dolu: number; ilkBosalma: number | null; video: string | null; liste: Reklamim[] };
const ACIK: ReklamDurumu[] = ['odeme_bekliyor', 'incelemede', 'yayinda'];
const rozet = (d: ReklamDurumu) => `<span class="rozet ${d === 'yayinda' ? 'yayinda' : 'taslak'}">${REKLAM_DURUM[d]}</span>`;

export async function reklamSayfasi(durum: DurumBilgi) {
  const v = await api<Veri>('reklam'), k = durum.kurallar, simdiki = v.liste.find((r) => ACIK.includes(r.durum)), eski = v.liste.filter((r) => !ACIK.includes(r.durum)), ucret = para(k.reklamFiyat * 100);
  const yenile = async (m: string) => { durumu.degisti = false; bildir(m); await reklamSayfasi(durum); scrollTo(0, 0); };
  const bas = `<div class="ust"><div><h1>Video reklamım</h1><div class="etk">1 dakikalık videon ana sayfada ${k.reklamGun} gün yayınlanır. Ücreti ${ucret}, komisyon yok.</div></div></div>`;
  const gecmis = eski.length ? `<div class="kart"><h2>Önceki reklamların</h2>${eski.map((r) => `<div class="satir-bilgi"><span>${tarih(trTarih(r.olusturma))}<br><span class="etk">${para(r.tutar)}${r.iade ? `, ${para(r.iade)} iade edildi` : ''}${r.mesaj ? `. Yönetimden not: ${kacis(r.mesaj)}` : ''}</span></span>${rozet(r.durum)}</div>`).join('')}</div>` : '';
  if (simdiki) {
    const r = simdiki, linkler = [...Object.entries(r.baglantilar).map(([t, u]) => [BAGLANTILAR[t as BaglantiTuru][0], u]), ...(r.site ? [['Web sitesi', r.site]] : [])];
    ana().innerHTML = `${bas}
      ${r.durum === 'odeme_bekliyor' ? `<div class="kart vurgu"><h2>Ödemeyi tamamla</h2><p>Ana sayfadaki yerin 15 dakika senin için ayrıldı.</p><p><b>Deneme ödemesi:</b> kart bilgisi istenmez, para çekilmez.</p>
        <div class="dugmeler"><button class="btn ana" id="ode">Deneme ödemesini yap, ${para(r.tutar)}</button><button class="btn ikinci" id="vazgec">Vazgeç</button></div></div>` : ''}
      <div class="kart"><h2>Reklamın ${rozet(r.durum)}</h2>
        <p>${r.durum === 'incelemede' ? 'Videonu ve bağlantılarını inceliyoruz. Onaylanınca yayına girer. Onaylanmazsa ücretin tamamı iade edilir.' : r.durum === 'yayinda' ? `Videon ${tarih(trTarih(r.bitis!))} gününe kadar ana sayfada.` : 'Ödeme yapılınca incelemeye alacağız.'}</p>
        <div class="foto-alan"><video src="/uye/belge/${kacis(r.video)}" controls playsinline preload="metadata"></video><div>${linkler.map(([ad, u]) => `<p><b>${ad}</b><br><a href="${kacis(u)}" target="_blank" rel="noopener noreferrer">${kacis(u)}</a></p>`).join('') || '<p class="etk">Bağlantı eklenmedi.</p>'}</div></div></div>${gecmis}`;
    const dugme = (s: string, eylem: string, m: string) => $(s)?.addEventListener('click', async (e) => {
      const d = e.currentTarget as HTMLButtonElement; d.disabled = true;
      try { await api(`reklam/${r.id}`, 'POST', { eylem }); await yenile(m); } catch (x) { hataBildir(x); d.disabled = false; reklamSayfasi(durum).catch(() => {}); }
    });
    dugme('#ode', 'ode', 'Ödeme alındı, reklamın incelemede.'); dugme('#vazgec', 'vazgec', 'Vazgeçildi.');
    return;
  }
  const engel = !durum.reklamAcik ? 'Video reklamları şu an kapalı.' : !v.profil ? 'Reklam verebilmek için astrolog profilinin onaylı ve vitrinde olması gerekir.'
    : v.dolu >= k.reklamEnCok ? `Ana sayfadaki ${k.reklamEnCok} yerin hepsi dolu.${v.ilkBosalma ? ` İlk yer ${tarih(trTarih(v.ilkBosalma))} günü açılır.` : ''}` : '';
  if (engel) { ana().innerHTML = `${bas}<div class="kart"><p>${engel}</p></div>${gecmis}`; return; }
  let video = v.video;
  ana().innerHTML = `${bas}<form id="reklam-form"><div class="kart"><h2>Tanıtım videon</h2><div class="foto-alan" id="r-video"></div><p class="not" id="r-not">Dikey çekilmiş, en fazla 1 dakika. Büyük videoyu senin için küçültürüz.</p><input type="file" id="r-dosya" accept="video/*" hidden></div>
    <div class="kart"><h2>Videonun altında görünecekler</h2><p class="etk">Adın, uzmanlığın ve profilinin bağlantısı kendiliğinden eklenir.</p>
      ${Object.entries(BAGLANTILAR).map(([t, [ad, site]]) => `<label for="r-${t}">${ad}</label><input id="r-${t}" name="${t}" type="text" inputmode="url" maxlength="300" placeholder="https://www.${site}/…" value="${kacis(v.baglantilar[t as BaglantiTuru])}">`).join('')}
      <label for="r-site">Web siten</label><input id="r-site" name="site" type="text" inputmode="url" maxlength="300" placeholder="https://www.sitem.com"><p class="not">Hepsi isteğe bağlı. WhatsApp ve Telegram bağlantısı eklenemez.</p></div>
    <div class="kart"><h2>Yayınla</h2><div class="satir-bilgi"><span class="etk">Süre</span><b>${k.reklamGun} gün</b></div><div class="satir-bilgi"><span class="etk">Ücret</span><b>${ucret}</b></div>
      <p class="etk" style="margin-top:14px">Videon site yönetiminin onayından sonra, “Reklam” etiketiyle yayınlanır. Onaylanmazsa ücretin tamamı iade edilir.</p>
      <label class="kutu"><input type="checkbox" name="kosullar" required><span>Video bana ait, içindeki müzik ve görüntüleri kullanma hakkım var. Sağlık vaadi ve kesin sonuç sözü içermiyor.</span></label>
      <button class="btn ana">Ödemeye geç</button><div class="hata-metni" role="alert"></div></div></form>${gecmis}`;
  const sec = $<HTMLInputElement>('#r-dosya'), not = $('#r-not');
  const ciz = () => { $('#r-video').innerHTML = `${video ? `<video src="/uye/belge/${kacis(video)}" controls playsinline preload="metadata"></video>` : ''}<button type="button" class="btn ikinci" id="r-sec">${video ? 'Videoyu değiştir' : 'Video seç'}</button>`; $('#r-sec').addEventListener('click', () => sec.click()); };
  ciz();
  sec.addEventListener('change', async () => {
    const f = sec.files?.[0]; sec.value = ''; if (!f || sec.disabled) return;
    sec.disabled = true; const d = $<HTMLButtonElement>('#r-sec'); d.disabled = true;
    try {
      const icerik = await videoHazirla(f, (y) => (not.textContent = `Video hazırlanıyor: %${y}. Bu sayfadan ayrılma.`));
      not.textContent = 'Video yükleniyor…';
      if (icerik.size > enBuyuk('reklam')) throw new Error(`Video en fazla ${enBuyuk('reklam') / 1024 / 1024} MB olabilir.`);
      video = (await api<{ id: string }>(`belge?tur=reklam&ad=${encodeURIComponent(f.name)}`, 'POST', icerik)).id;
      if (!not.isConnected) return;
      not.textContent = 'Videon hazır.'; ciz();
    } catch (x) { hataBildir(x); not.textContent = (x as Error).message; } finally { sec.disabled = false; d.disabled = false; }
  });
  formBagla($('#reklam-form'), async (g) => {
    if (sec.disabled) throw new Error('Videonun yüklenmesini bekle.');
    if (!video) throw new Error('Önce videonu yükle.');
    await api('reklam', 'POST', { video, site: g.get('site'), baglantilar: Object.fromEntries(Object.keys(BAGLANTILAR).map((t) => [t, g.get(t)])), fiyat: k.reklamFiyat, kosullar: g.has('kosullar') });
    await yenile('Yerin ayrıldı. Ödemeyi tamamla.');
  });
}
