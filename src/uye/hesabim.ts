// Üye paneli: genel bakış, bilgiler, astrolog başvurusu/profili, güvenlik.
import { HIZMET } from '../data/hizmetler';
import { tercihOku } from '../uygulama/bildirim';
import { videoHazirla } from './video';
import { $, $$, ana, bildir, form as durumu, hataBildir, kacis, tarih } from './arayuz';
import { odaSayfasi } from './oda';
import { kazancSayfasi } from './odemelerim';
import { reklamSayfasi } from './reklamim';
import { kampanyaPenceresi, siteKampanyasiAl, siteKarti, siteSayfasi } from './sitem';
import { randevuDetay, randevuListesi, takvimSayfasi, yaklasanKarti } from './randevularim';
import { anahtarTuret, api, ApiHatasi, type DurumBilgi, formBagla } from './istemci';
import { type BaglantiTuru, BAGLANTILAR, type BasvuruAlanlari, type Durum, DURUMLAR, DUZENLENEBILIR, enBuyuk, ETIKETLER, HIZMET_TURLERI, KATEGORILER, SAAT_BILINMIYOR, SIFRE_EN_AZ, TEK_DOSYA } from './ortak';

type BelgeBilgi = { id: string; tur: string; ad: string; mime: string; boyut: number; yayinda: boolean };
type Basvuru = { durum: Durum | null; alanlar: BasvuruAlanlari; degisiklik: boolean; mesaj: string; gonderme: number | null; profil: { slug: string; goster: boolean } | null; belgeler: BelgeBilgi[] };

let durum: DurumBilgi, basvuru: Basvuru;

// ---------- genel bakış ----------
const DURUM_METNI: Record<Durum, string> = {
  taslak: 'Taslağın kayıtlı. Hazır olduğunda gönder.', gonderildi: 'Başvurun bize ulaştı. İnceleyip sana döneceğiz.',
  incelemede: 'Başvurunu inceliyoruz. Tanışmak için seni arayabiliriz.', ek_belge: 'Tamamlamamız için senden bir şey bekliyoruz.',
  onaylandi: 'Profilin onaylandı.', reddedildi: 'Başvurun bu kez olumlu sonuçlanmadı. Düzenleyip yeniden gönderebilirsin.', askida: 'Profilin geçici olarak vitrinden kaldırıldı.',
};
const rozet = (d: Durum) => `<span class="rozet ${d === 'onaylandi' ? 'yayinda' : 'taslak'}">${DURUMLAR[d]}</span>`;
const mesajKutusu = () => (basvuru.mesaj ? `<div class="kart uyari" style="margin-bottom:16px"><b>Yönetimden not</b><p style="white-space:pre-line">${kacis(basvuru.mesaj)}</p></div>` : '');
const dogrulamaKutusu = () => (durum.eposta && !durum.uye!.dogrulandi
  ? `<div class="kart uyari" style="margin-bottom:16px"><b>E-posta adresini doğrula</b><p>${kacis(durum.uye!.email)} adresine bir bağlantı gönderdik.</p><button class="btn ikinci" id="dogrula-tekrar">Yeniden gönder</button></div>` : '');
function dogrulamaBagla() {
  $('#dogrula-tekrar')?.addEventListener('click', async (e) => {
    const d = e.currentTarget as HTMLButtonElement; d.disabled = true;
    try { await api('dogrula', 'POST', {}); bildir('Bağlantı gönderildi. Gelen kutunu kontrol et.'); } catch (h) { hataBildir(h); d.disabled = false; }
  });
}

async function genel() {
  const randevular = await yaklasanKarti(durum.randevuAcik);
  const u = durum.uye!, d = basvuru.durum, sira = d ? { taslak: 1, reddedildi: 1, gonderildi: 2, ek_belge: 2, incelemede: 3, onaylandi: 4, askida: 4 }[d] : 0;
  ana().innerHTML = `<div class="ust"><h1>Merhaba ${kacis(u.ad)}</h1><a class="btn ikinci" href="/astrologlar/">Astrologlara bak</a></div>
    ${dogrulamaKutusu()}
    ${d ? `<div class="kart vurgu"><h2>${d === 'onaylandi' || d === 'askida' ? 'Astrolog profilin' : 'Astrolog başvurun'} ${rozet(d)}</h2><p>${DURUM_METNI[d]}</p>
      <a class="btn ana" href="#basvuru">${d === 'taslak' ? 'Devam et' : 'Ayrıntıları gör'}</a>
      ${sira < 4 ? `<ol class="asamalar">${['Hazırlık', 'Gönderildi', 'İnceleme', 'Onay'].map((a, i) => `<li class="${i < sira ? 'tamam' : ''}">${a}</li>`).join('')}</ol>` : ''}</div>` : ''}
    ${randevular}
    ${siteKarti()}
    <div class="kart"><h2>Doğum bilgilerin</h2>
      ${[['Doğum tarihi', u.dogumTarihi && tarih(u.dogumTarihi)], ['Doğum saati', u.dogumSaati === SAAT_BILINMIYOR ? 'Bilinmiyor' : u.dogumSaati], ['Doğum yeri', u.dogumYeri]].map(([a, b]) => `<div class="satir-bilgi"><span class="etk">${a}</span><b>${kacis(b || 'Girilmedi')}</b></div>`).join('')}
      <p class="etk">Randevu aldığın astrolog hazırlanırken görür.</p><a class="btn ikinci" href="#dogum">Bilgileri düzenle</a></div>
    ${!d && durum.basvuruAcik ? '<div class="kart"><h2>Astrolog musun?</h2><p>Belgelerini yükle, profilini hazırla. Onaylanınca vitrinde yer al.</p><a class="btn ikinci" href="#basvuru">Başvuruya başla</a></div>' : ''}`;
  dogrulamaBagla();
}

// ---------- bilgilerim ----------
function dogum() {
  const u = durum.uye!, zorunlu = u.rol === 'danisan' ? 'required' : '', saatYok = u.dogumSaati === SAAT_BILINMIYOR;
  ana().innerHTML = `<div class="ust"><h1>Bilgilerim</h1></div><form class="kart form-dar">
    <label for="ad" style="margin-top:0">Adın</label><input id="ad" name="ad" maxlength="60" autocomplete="given-name" value="${kacis(u.ad)}" required>
    <label for="em">E-posta</label><input id="em" value="${kacis(u.email)}" disabled>
    <h2 style="margin-top:26px">Doğum bilgilerin</h2><p class="etk">${zorunlu ? 'Görüşmeye hazırlık için hepsi gerekli.' : 'Danışmanlık almak istersen doldur, astroloğun hazırlanırken kullanır.'}</p>
    <label for="dt">Doğum tarihi</label><input id="dt" name="dogumTarihi" type="date" min="1900-01-01" max="${new Date().toISOString().slice(0, 10)}" value="${kacis(u.dogumTarihi)}" ${zorunlu}>
    <label for="ds">Doğum saati</label><input id="ds" name="dogumSaati" type="time" value="${saatYok ? '' : kacis(u.dogumSaati)}" ${saatYok ? 'disabled' : ''} ${zorunlu}>
    <label class="kutu"><input type="checkbox" name="saatBilinmiyor" ${saatYok ? 'checked' : ''}><span>Doğum saatimi bilmiyorum.</span></label>
    <label for="dy">Doğum yeri</label><input id="dy" name="dogumYeri" maxlength="80" placeholder="İl ve ilçe" value="${kacis(u.dogumYeri)}" ${zorunlu}>
    <button class="btn ana" style="margin-top:20px">Kaydet</button><div class="hata-metni" role="alert"></div></form>`;
  $('[name=saatBilinmiyor]').addEventListener('change', (e) => ($<HTMLInputElement>('#ds').disabled = (e.target as HTMLInputElement).checked));
  formBagla($('form'), async (v) => {
    await api('hesap', 'PUT', Object.fromEntries(v));
    durum = await api('durum'); durumu.degisti = false; bildir('Kaydedildi.');
  });
}

// ---------- başvuru ----------
const boyutYaz = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.ceil(b / 1000)} KB`);
function belgeCiz(kilitli: boolean) {
  const foto = basvuru.belgeler.filter((b) => b.tur === 'foto').pop(), video = basvuru.belgeler.filter((b) => b.tur === 'video').pop(), digerleri = basvuru.belgeler.filter((b) => !TEK_DOSYA.includes(b.tur));
  $('#foto-yeri').innerHTML = `${foto ? `<img src="/uye/belge/${foto.id}" alt="Profil fotoğrafın">` : ''}${kilitli ? '' : `<button type="button" class="btn ikinci" data-yukle="foto">${foto ? 'Fotoğrafı değiştir' : 'Fotoğraf seç'}</button>`}`;
  $('#video-yeri').innerHTML = `${video ? `<video src="/uye/belge/${video.id}" controls playsinline preload="metadata"></video>` : ''}${kilitli ? '' : `<div class="dugmeler"><button type="button" class="btn ikinci" data-yukle="video">${video ? 'Videoyu değiştir' : 'Video seç'}</button>${video ? `<button type="button" class="btn tehlike" data-sil="${video.id}">Videoyu kaldır</button>` : ''}</div>`}`;
  $('#belge-yeri').innerHTML = digerleri.map((b) => `<div class="belge"><a href="/uye/belge/${b.id}" target="_blank" rel="noopener">${kacis(b.ad)}</a><span class="etk">${boyutYaz(b.boyut)}</span>${kilitli ? '' : `<button type="button" data-sil="${b.id}" aria-label="${kacis(b.ad)} dosyasını sil">Sil</button>`}</div>`).join('');
}
// Fotoğrafı küçültür; yeniden kodlandığı için konum gibi gizli bilgiler de silinir.
async function fotoHazirla(f: File): Promise<Blob> {
  const bmp = await createImageBitmap(f).catch(() => { throw new Error('Fotoğraf açılamadı. JPG, PNG veya WEBP dene.'); });
  const o = Math.min(1, 1200 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * o); c.height = Math.round(bmp.height * o);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, red) => c.toBlob((b) => (b ? ok(b) : red(new Error('Fotoğraf hazırlanamadı.'))), 'image/jpeg', 0.86));
}
function formOku(): BasvuruAlanlari {
  const v = new FormData($<HTMLFormElement>('#basvuru-form')), s = (a: string) => String(v.get(a) ?? '');
  return {
    adSoyad: s('adSoyad'), gorunenAd: s('gorunenAd'), telefon: s('telefon'), baslik: s('baslik'), kategori: s('kategori'), etiketler: v.getAll('etiketler') as string[],
    deneyim: s('deneyim') === '' ? null : Number(s('deneyim')), egitim: s('egitim'), hakkinda: s('hakkinda'), baglantilar: Object.fromEntries(Object.keys(BAGLANTILAR).map((t) => [t, s(`bag-${t}`)])),
    hizmetler: HIZMET_TURLERI.filter((t) => v.has(`h-${t}`)).flatMap((tur) => durum.kurallar.sureler.map((sure) => ({ tur, sure, fiyat: Number(s(`f-${tur}-${sure}`)) }))),
  };
}
async function basvuruSayfasi() {
  basvuru = await api('basvuru');
  const d = basvuru.durum, a = basvuru.alanlar, k = durum.kurallar, onayli = d === 'onaylandi', kilitli = d !== null && !DUZENLENEBILIR.includes(d);
  if (!d && !durum.basvuruAcik) { ana().innerHTML = '<div class="ust"><h1>Astrolog başvurusu</h1></div><div class="kart"><p>Başvurular yakında açılıyor.</p></div>'; return; }
  const alan = (ad: keyof BasvuruAlanlari, etiket: string, ek = '', not = '') => `<label for="a-${ad}">${etiket}</label><input id="a-${ad}" name="${ad}" value="${kacis(a[ad])}" ${ek}>${not ? `<p class="not">${not}</p>` : ''}`;
  ana().innerHTML = `<div class="ust"><div><h1>${onayli || d === 'askida' ? 'Astrolog profilim' : 'Astrolog başvurusu'}</h1>${d ? `<div class="etk" style="margin-top:8px">${rozet(d)} ${DURUM_METNI[d]}</div>` : ''}</div>
      ${basvuru.profil?.goster ? `<a class="btn ikinci" href="/astrologlar/${kacis(basvuru.profil.slug)}/" target="_blank" rel="noopener">Profilimi gör</a>` : ''}</div>
    ${dogrulamaKutusu()}${mesajKutusu()}
    ${basvuru.degisiklik ? '<div class="kart uyari" style="margin-bottom:16px"><b>Değişikliğin onay bekliyor.</b> Onaylanana kadar vitrinde önceki hâli görünür.</div>' : ''}
    <form id="basvuru-form" novalidate><fieldset ${kilitli ? 'disabled' : ''}>
      <div class="kart"><h2>İletişim</h2><p class="etk">Bu bölümü yalnızca site yönetimi görür.</p>
        <div class="satir2"><div>${alan('adSoyad', 'Ad soyad', 'maxlength="80" autocomplete="name"')}</div><div>${alan('telefon', 'Telefon', 'type="tel" maxlength="20" autocomplete="tel" placeholder="05xx xxx xx xx"')}</div></div></div>
      <div class="kart"><h2>Vitrindeki profilin</h2><p class="etk">Onaydan sonra herkes görür.</p>
        <label>Fotoğraf</label><div class="foto-alan" id="foto-yeri"></div>
        <div class="satir2"><div>${alan('gorunenAd', 'Görünecek ad', 'maxlength="40"')}</div><div>${alan('baslik', 'Uzmanlığın, bir satırda', 'maxlength="60" placeholder="İlişki ve uyum haritası"')}</div></div>
        <fieldset><legend>Ana uzmanlık alanın</legend><div class="cipler">${KATEGORILER.map((x) => `<label><input type="radio" name="kategori" value="${x}" ${a.kategori === x ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>
        <fieldset><legend>Çalıştığın konular (en fazla 4)</legend><div class="cipler" id="etiketler">${ETIKETLER.map((x) => `<label><input type="checkbox" name="etiketler" value="${x}" ${a.etiketler.includes(x) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>
        <label for="a-deneyim">Kaç yıldır danışmanlık veriyorsun?</label><input id="a-deneyim" name="deneyim" type="number" min="0" max="70" inputmode="numeric" style="max-width:140px" value="${a.deneyim ?? ''}">
        <label for="a-hakkinda">Kendini ve çalışma biçimini anlat</label><textarea id="a-hakkinda" name="hakkinda" maxlength="2000" style="min-height:170px">${kacis(a.hakkinda)}</textarea><p class="not">En az 80 karakter. Telefon, e-posta ve sağlık vaadi yazma.</p>
        <label>Tanıtım videosu (isteğe bağlı)</label><div class="foto-alan" id="video-yeri"></div><p class="not" id="video-not">Dikey çekilmiş, en fazla 1 dakika. Büyük videoyu senin için küçültürüz.</p>
        <fieldset><legend>Sosyal medya bağlantıların (isteğe bağlı)</legend><p class="not" style="margin-top:0">Videonu paylaştıysan onun bağlantısını, yoksa hesabını ekleyebilirsin.</p>
        ${Object.entries(BAGLANTILAR).map(([t, [ad, site]]) => `<label for="bag-${t}">${ad}</label><input id="bag-${t}" name="bag-${t}" type="url" maxlength="300" placeholder="https://www.${site}/…" value="${kacis(a.baglantilar[t as BaglantiTuru])}">`).join('')}</fieldset></div>
      <div class="kart"><h2>Hizmetlerin ve fiyatların</h2><p class="etk">Vermek istediğin hizmetleri seç, her süre için kendi fiyatını yaz. Fiyatlar ${k.fiyatMin} ile ${k.fiyatMax} TL arasında olabilir, platform payı %${k.komisyon}.</p>
        ${HIZMET_TURLERI.filter((t) => k.acikHizmetler.includes(t)).map((t) => { const secili = a.hizmetler.some((x) => x.tur === t); return `<div class="hizmet"><label class="kutu"><input type="checkbox" name="h-${t}" ${secili ? 'checked' : ''}><b>${HIZMET[t].ad}</b></label>
          <div class="sureler" ${secili ? '' : 'hidden'}>${k.sureler.map((s) => `<div><label for="f-${t}-${s}">${s} dakika (TL)</label><input id="f-${t}-${s}" type="number" name="f-${t}-${s}" min="${k.fiyatMin}" max="${k.fiyatMax}" step="10" inputmode="numeric" value="${a.hizmetler.find((x) => x.tur === t && x.sure === s)?.fiyat || ''}"><small></small></div>`).join('')}</div></div>`; }).join('')}</div>
      <div class="kart"><h2>Eğitim ve belgeler</h2><p class="etk">Bu bölümü yalnızca site yönetimi görür.</p>
        <label for="a-egitim">Astroloji eğitimin</label><textarea id="a-egitim" name="egitim" maxlength="1500" placeholder="Kurum, eğitim adı, süresi ve yılı">${kacis(a.egitim)}</textarea>
        <label>Sertifika ve diplomalar</label><div id="belge-yeri"></div>${kilitli ? '' : '<button type="button" class="btn ikinci" data-yukle="sertifika" style="margin-top:12px">Belge ekle</button><p class="not">PDF, JPG, PNG veya WEBP. Her biri en fazla 5 MB.</p>'}</div>
      ${kilitli ? '' : `<div class="kart"><h2>${onayli ? 'Değişikliği gönder' : 'Gönder'}</h2>
        <label class="kutu"><input type="checkbox" id="b-dogruluk"><span>Bilgilerimin ve belgelerimin doğru, fotoğrafın bana ait olduğunu beyan ederim.</span></label>
        <label class="kutu"><input type="checkbox" id="b-yayin"><span>Onaylanırsa “Vitrindeki profilin” bölümünün ve fiyatlarımın sitede yayınlanmasını istiyorum.</span></label>
        <label class="kutu"><input type="checkbox" id="b-aydinlatma"><span><a href="/kvkk/" target="_blank">Aydınlatma metnini</a> okudum ve anladım.</span></label>
        <div class="uyari kart" id="eksikler" role="alert" hidden></div>
        <div class="dugmeler" style="margin-top:16px"><button type="button" class="btn ana" id="gonder">${onayli ? 'Onaya gönder' : 'Başvuruyu gönder'}</button>${onayli ? '' : '<button type="button" class="btn ikinci" id="taslak">Taslağı kaydet</button>'}</div></div>`}
    </fieldset></form><input type="file" id="dosya" hidden>`;
  dogrulamaBagla(); belgeCiz(kilitli);
  if (kilitli) return;
  const form = $<HTMLFormElement>('#basvuru-form');
  const hizmetHesap = () => $$('.hizmet', form).forEach((h) => {
    $('.sureler', h).hidden = !$<HTMLInputElement>('[type=checkbox]', h).checked;
    $$<HTMLInputElement>('[type=number]', h).forEach((g) => {
      const f = Number(g.value);
      g.nextElementSibling!.textContent = !f ? '' : f < k.fiyatMin || f > k.fiyatMax ? `${k.fiyatMin} ile ${k.fiyatMax} TL arasında olmalı.` : `Sana kalan ${(f * (100 - k.komisyon) / 100).toLocaleString('tr-TR')} TL`;
    });
  });
  const etiketSinir = () => { const s = $$<HTMLInputElement>('#etiketler input'); const dolu = s.filter((x) => x.checked).length >= 4; s.forEach((x) => (x.disabled = dolu && !x.checked)); };
  hizmetHesap(); etiketSinir();
  form.addEventListener('input', () => { durumu.degisti = true; hizmetHesap(); etiketSinir(); });
  form.addEventListener('submit', (e) => e.preventDefault());

  const sec = $<HTMLInputElement>('#dosya'); let tur = 'sertifika';
  form.addEventListener('click', async (e) => {
    const h = (e.target as HTMLElement).closest('button'); if (!h) return;
    if (h.dataset.yukle) { tur = h.dataset.yukle; sec.accept = tur === 'video' ? 'video/*' : tur === 'foto' ? 'image/jpeg,image/png,image/webp' : 'application/pdf,image/jpeg,image/png,image/webp'; sec.click(); }
    if (h.dataset.sil) {
      h.setAttribute('disabled', '');
      try { await api(`belge/${h.dataset.sil}`, 'DELETE'); basvuru.belgeler = basvuru.belgeler.filter((b) => b.id !== h.dataset.sil); belgeCiz(false); } catch (x) { hataBildir(x); h.removeAttribute('disabled'); }
    }
  });
  sec.addEventListener('change', async () => {
    const f = sec.files?.[0]; sec.value = ''; if (!f) return;
    if (sec.disabled) return;
    sec.disabled = true; // aynı anda tek yükleme
    bildir('Yükleniyor…');
    try {
      const icerik = tur === 'foto' ? await fotoHazirla(f) : tur === 'video' ? await videoHazirla(f, (y) => ($('#video-not').textContent = `Video hazırlanıyor: %${y}. Bu sayfadan ayrılma.`)) : f;
      if (tur === 'video') $('#video-not').textContent = 'Video yükleniyor…';
      if (icerik.size > enBuyuk(tur)) throw new Error(`Dosya en fazla ${enBuyuk(tur) / 1024 / 1024} MB olabilir.`);
      const yeni: BelgeBilgi = await api(`belge?tur=${tur}&ad=${encodeURIComponent(f.name)}`, 'POST', icerik);
      basvuru.belgeler = [...basvuru.belgeler.filter((b) => !TEK_DOSYA.includes(tur) || b.tur !== tur || b.yayinda), yeni]; belgeCiz(false); bildir('Yüklendi.');
      if (tur === 'video') $('#video-not').textContent = 'Videon hazır.';
    } catch (x) { hataBildir(x); if (tur === 'video') $('#video-not').textContent = (x as Error).message; }
    finally { sec.disabled = false; }
  });
  const kaydet = async (gonder: boolean, dugme: HTMLButtonElement) => {
    const kutu = $('#eksikler'); kutu.hidden = true; dugme.disabled = true;
    const isaret = (id: string) => $<HTMLInputElement>(`#b-${id}`).checked;
    try {
      await api('basvuru', 'PUT', { alanlar: formOku(), gonder, beyanlar: { dogruluk: isaret('dogruluk'), yayin: isaret('yayin'), aydinlatma: isaret('aydinlatma') } });
      durumu.degisti = false; bildir(gonder ? 'Gönderildi. Sonucu burada göreceksin.' : 'Taslak kaydedildi.');
      if (gonder) { await basvuruSayfasi(); scrollTo(0, 0); }
    } catch (x) {
      if (x instanceof ApiHatasi && x.durum !== 401) { kutu.innerHTML = `<b>${kacis(x.message)}</b>${x.eksikler?.length ? `<ul>${x.eksikler.map((y) => `<li>${kacis(y)}</li>`).join('')}</ul>` : ''}`; kutu.hidden = false; } else hataBildir(x);
    } finally { dugme.disabled = false; }
  };
  $('#gonder').addEventListener('click', (e) => kaydet(true, e.currentTarget as HTMLButtonElement));
  $('#taslak')?.addEventListener('click', (e) => kaydet(false, e.currentTarget as HTMLButtonElement));
}

// ---------- güvenlik ----------
function guvenlik() {
  const email = durum.uye!.email;
  ana().innerHTML = `<div class="ust"><h1>Güvenlik ve gizlilik</h1></div>
    <form class="kart form-dar" id="sifre-form"><h2>Şifreni değiştir</h2><input type="email" value="${kacis(email)}" autocomplete="username" hidden>
      <label for="s1">Şu anki şifren</label><input id="s1" name="eski" type="password" autocomplete="current-password" required>
      <label for="s2">Yeni şifren</label><input id="s2" name="yeni" type="password" autocomplete="new-password" minlength="${SIFRE_EN_AZ}" required><p class="not">En az ${SIFRE_EN_AZ} karakter. Diğer cihazlardaki oturumların kapanır.</p>
      <button class="btn ana" style="margin-top:10px">Şifreyi değiştir</button><div class="hata-metni" role="alert"></div></form>
    <div class="kart form-dar"><h2>Verilerin</h2><p>Hesabındaki tüm bilgileri bir dosya olarak indirebilirsin. <a href="/kvkk/">Aydınlatma metni</a></p><a class="btn ikinci" href="/uye/hesap" download>Verilerimi indir</a></div>
    <form class="kart form-dar" id="sil-form"><h2>Hesabı sil</h2><p>Bilgilerin, başvurun, belgelerin ve varsa vitrindeki profilin kalıcı olarak silinir. Geri alınamaz.</p>
      <label for="s3">Onaylamak için şifreni yaz</label><input id="s3" name="sifre" type="password" autocomplete="current-password" required>
      <button class="btn tehlike" style="margin-top:14px">Hesabımı kalıcı olarak sil</button><div class="hata-metni" role="alert"></div></form>`;
  const sifreForm = $<HTMLFormElement>('#sifre-form');
  formBagla(sifreForm, async (v) => {
    const [eski, yeni] = await Promise.all([anahtarTuret(email, String(v.get('eski'))), anahtarTuret(email, String(v.get('yeni')))]);
    await api('sifre', 'PUT', { eski, yeni }); sifreForm.reset(); bildir('Şifren değişti.'); durumu.degisti = false;
  });
  formBagla($('#sil-form'), async (v) => { await api('hesap', 'DELETE', { anahtar: await anahtarTuret(email, String(v.get('sifre'))) }); durumu.degisti = false; location.assign('/'); });
}

// ---------- yönlendirme ----------
const BOLUMLER: Record<string, (param: string) => void | Promise<void>> = { genel, dogum, randevular: randevuListesi, randevu: randevuDetay, oda: odaSayfasi, reklam: () => reklamSayfasi(durum), odemelerim: kazancSayfasi, site: siteSayfasi, takvim: takvimSayfasi, basvuru: basvuruSayfasi, guvenlik };
let onceki = '', oncekiAdres = '';
async function yonlendir() {
  const [b, jeton] = location.hash.slice(1).split('/');
  if (b === 'dogrula' && jeton) return dogrula(jeton);
  if (durumu.degisti && !confirm('Kaydedilmemiş değişiklikler var. Çıkılsın mı?')) { history.replaceState(null, '', `#${oncekiAdres}`); return; }
  durumu.degisti = false; onceki = Object.hasOwn(BOLUMLER, b) ? b : 'genel'; oncekiAdres = location.hash.slice(1);
  $$('.nav a').forEach((a) => { const s = a.dataset.b === (onceki === 'randevu' || onceki === 'oda' ? 'randevular' : onceki); a.classList.toggle('aktif', s); s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $('#yan').classList.remove('acik'); $('#menu-ac').setAttribute('aria-expanded', 'false');
  try { await BOLUMLER[onceki](jeton || ''); } catch (e) { hataBildir(e); }
}
async function dogrula(jeton: string) {
  history.replaceState(null, '', '#genel');
  await api('dogrula', 'POST', { jeton }).then(() => bildir('E-posta adresin doğrulandı.'), (e) => bildir(e.message, true));
  await baslat();
}
async function baslat() {
  durum = await api('durum');
  if (!durum.uye) { location.replace(`/${durum.uyelikAcik ? 'giris' : 'uye-ol'}/${location.hash ? `?donus=/hesabim/${encodeURIComponent(location.hash.split('/')[0])}` : ''}`); return; }
  basvuru = await api('basvuru');
  $('#kullanici').textContent = durum.uye.email;
  if (basvuru.profil) { $('#basvuru-ad').textContent = 'Astrolog profilim'; $('#takvim-link').hidden = false; $('#kazanc-link').hidden = false; $('#reklam-link').hidden = !durum.reklamAcik; }
  if (durum.uye.rol === 'astrolog' || basvuru.durum) await siteKampanyasiAl();
  $('#bekle').hidden = true; $('#panel').hidden = false;
  await yonlendir();
  kampanyaPenceresi(durum.uye.email);
  tercihOku().catch(() => {}); // bildirim izni olan telefonu bu üyeye bağlar
}
window.addEventListener('hashchange', yonlendir);
window.addEventListener('beforeunload', (e) => { if (durumu.degisti) e.preventDefault(); });
document.addEventListener('input', (e) => { if ((e.target as HTMLElement).closest('#icerik form:not(#sil-form):not(#sifre-form)')) durumu.degisti = true; });
$('#menu-ac').addEventListener('click', () => $('#menu-ac').setAttribute('aria-expanded', String($('#yan').classList.toggle('acik'))));
$('#cikis').addEventListener('click', async () => { await api('cikis', 'POST').catch(() => {}); durumu.degisti = false; location.assign('/'); });
const acilisJetonu = location.hash.match(/^#dogrula\/(.+)$/);
(acilisJetonu ? dogrula(acilisJetonu[1]) : baslat()).catch((e) => { $('#bekle').textContent = (e as Error).message; });
