// Burçlarla Yaşıyorum – yönetim paneli (istemci tarafı)
// Yeni bir bölüm eklemek için: BOLUMLER'e bir giriş ve ona bir çizim fonksiyonu ekle.
import { parse as yamlOku, stringify as yamlYaz } from 'yaml';
import { marked } from 'marked';
import { havaleDetay, type HavaleSatiri, havaleKutusu, iadeBekleyen, kontrolBekleyen } from './havale';
import { type HavaleAyari, ibanYaz } from '../uye/havale';
import { HIZMET, yildizlar } from '../data/hizmetler';
import { type BasvuruAlanlari, BELGE_TURLERI, type Durum, DURUMLAR, HIZMET_TURLERI, type HizmetTuru, type Kurallar, METIN_SURUMU, REKLAM_DURUM, type ReklamDurumu, TEK_DOSYA } from '../uye/ortak';
import { kesinti, para, RANDEVU_DURUM, type RandevuDurumu } from '../uye/randevu';
import { SEMBOL, svg } from '../data/ikonlar';
import { SITE as SITE_AYAR } from '../site.config';

type Dosya = { ad: string; yol: string; sha: string; boyut: number };
type BurcYorum = { genel: string; ask: string; kariyer: string; saglik: string; sansliGun?: string; puan?: number };

const BURCLAR = [
  ['koc', 'Koç', '♈'], ['boga', 'Boğa', '♉'], ['ikizler', 'İkizler', '♊'], ['yengec', 'Yengeç', '♋'],
  ['aslan', 'Aslan', '♌'], ['basak', 'Başak', '♍'], ['terazi', 'Terazi', '♎'], ['akrep', 'Akrep', '♏'],
  ['yay', 'Yay', '♐'], ['oglak', 'Oğlak', '♑'], ['kova', 'Kova', '♒'], ['balik', 'Balık', '♓'],
] as const;
const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const KLASOR = { haftalik: 'src/content/haftalik', blog: 'src/content/blog', gorsel: 'public/images' };
const SITE = 'https://burclarla-yasiyorum.pages.dev';

const $ = <T extends HTMLElement = HTMLElement>(s: string, k: ParentNode = document) => k.querySelector(s) as T;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, k: ParentNode = document) => [...k.querySelectorAll(s)] as T[];
const kacis = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// ---------- API ----------
async function api<T = any>(yol: string, secenek: RequestInit = {}): Promise<T> {
  const r = await fetch(yol, { credentials: 'same-origin', ...secenek, headers: { 'content-type': 'application/json', ...(secenek.headers || {}) } });
  const veri = await r.json().catch(() => ({}));
  if (r.status === 401 && yol !== '/api/giris') { girisGoster(); throw new Error('Oturum kapandı, tekrar giriş yap.'); }
  if (!r.ok) throw new Error(veri.hata || `Hata (${r.status})`);
  return veri as T;
}
const listele = (klasor: string) => api<Dosya[]>(`/api/liste?klasor=${encodeURIComponent(klasor)}`);
const oku = (yol: string) => api<{ icerik: string; sha: string }>(`/api/dosya?yol=${encodeURIComponent(yol)}`);
const yaz = (yol: string, icerik: string, sha?: string, mesaj?: string) => api<{ sha: string }>('/api/dosya', { method: 'PUT', body: JSON.stringify({ yol, icerik, sha, mesaj }) });
const yazB64 = (yol: string, base64: string, sha?: string) => api<{ sha: string }>('/api/dosya', { method: 'PUT', body: JSON.stringify({ yol, base64, sha, mesaj: `Panel: görsel yüklendi (${yol.split('/').pop()})` }) });
const sil = (yol: string, sha: string) => api(`/api/dosya?yol=${encodeURIComponent(yol)}&sha=${encodeURIComponent(sha)}`, { method: 'DELETE' });

// ---------- yardımcılar ----------
function bildir(metin: string, hata = false) {
  const b = $('#bildirim');
  b.textContent = metin; b.className = hata ? 'hata' : ''; b.hidden = false;
  clearTimeout((b as any)._t); (b as any)._t = setTimeout(() => (b.hidden = true), hata ? 7000 : 3500);
}
function onBilgiAyir(metin: string): { veri: any; govde: string } {
  const m = metin.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { veri: {}, govde: metin };
  return { veri: yamlOku(m[1]) || {}, govde: m[2].replace(/^\n/, '') };
}
const onBilgiBirlestir = (veri: any, govde: string) => `---\n${yamlYaz(veri, { lineWidth: 0 }).trimEnd()}\n---\n\n${govde.trim()}\n`;
const tarihMetni = (iso: string) => { const [y, a, g] = iso.split('-').map(Number); return `${g} ${AYLAR[a - 1]} ${y}`; };
const yerelIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const isoEkle = (iso: string, gun: number) => { const [y, a, g] = iso.split('-').map(Number); return yerelIso(new Date(y, a - 1, g + gun)); };
function haftaAraligi(pazartesi: string) {
  const bitis = isoEkle(pazartesi, 6);
  const [y1, a1, g1] = pazartesi.split('-').map(Number); const [y2, a2, g2] = bitis.split('-').map(Number);
  return a1 === a2 ? `${g1}–${g2} ${AYLAR[a2 - 1]} ${y2}` : `${g1} ${AYLAR[a1 - 1]} – ${g2} ${AYLAR[a2 - 1]} ${y2}`;
}
function sonrakiPazartesi(enSon?: string) {
  if (enSon) return isoEkle(enSon, 7);
  const d = new Date(); const fark = (8 - d.getDay()) % 7 || 7; d.setDate(d.getDate() + fark); return yerelIso(d);
}
const kisaAd = (s: string) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâî]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i' })[c]!).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
function meşgul<T>(dugme: HTMLButtonElement | null, is: () => Promise<T>) {
  const eski = dugme?.textContent; if (dugme) { dugme.disabled = true; dugme.textContent = 'Kaydediliyor…'; }
  return is().finally(() => { if (dugme) { dugme.disabled = false; dugme.textContent = eski!; } });
}
let siteIcerik: { blog: { id: string; baslik: string; taslak?: boolean }[]; haftalik: { id: string; taslak?: boolean }[] } | null = null;
async function siteIcerigi() {
  if (!siteIcerik) siteIcerik = await fetch('/admin/icerik.json').then((r) => r.json()).catch(() => ({ blog: [], haftalik: [] }));
  return siteIcerik!;
}
let degisti = false;
window.addEventListener('beforeunload', (e) => { if (degisti) e.preventDefault(); });

// ---------- giriş ----------
function girisGoster() { $('#giris').hidden = false; $('#panel').hidden = true; }
async function baslat() {
  try { const ben = await api<{ email: string }>('/api/ben'); $('#kullanici').textContent = ben.email; $('#giris').hidden = true; $('#panel').hidden = false; yonlendir(); basvurulariAl().catch(() => {}); randevulariAl().catch(() => {}); reklamlariAl().catch(() => {}); havaleleriAl().catch(() => {}); }
  catch { girisGoster(); }
}
$('#giris-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target as HTMLFormElement; const d = new FormData(f);
  $('#giris-mesaj').textContent = '';
  const btn = $<HTMLButtonElement>('button', f); btn.disabled = true;
  try { await api('/api/giris', { method: 'POST', body: JSON.stringify({ email: d.get('email'), sifre: d.get('sifre') }) }); f.reset(); await baslat(); }
  catch (err) { $('#giris-mesaj').textContent = (err as Error).message; }
  finally { btn.disabled = false; }
});
$('#cikis').addEventListener('click', async () => { await api('/api/cikis', { method: 'POST' }).catch(() => {}); girisGoster(); });
$('#menu-ac').addEventListener('click', () => $('aside').classList.toggle('acik'));

// ---------- yönlendirme ----------
const ana = () => $('#icerik');
const BOLUMLER: Record<string, (param: string) => Promise<void>> = {
  ozet: genelBakis, haftalik: haftalikListe, hafta: haftaDuzenle, blog: blogListe, yazi: yaziDuzenle, medya: medya, astrologlar: astrologListe,
  basvurular: basvuruListe, basvuru: basvuruDetay, randevular: randevuListe, randevu: randevuDetay, odemeler, reklamlar: reklamListe, yorumlar: yorumListe, havale: (id) => havaleDetay(id, havaleAraclari), ayarlar: ayarlarSayfasi,
  videolar: videoPlani, instagram: instagramDurumu,
};
async function yonlendir() {
  if (degisti && !confirm('Kaydedilmemiş değişiklikler var. Çıkılsın mı?')) { history.back(); return; }
  degisti = false;
  const [bolum, ...geri] = (location.hash.slice(1) || 'ozet').split('/');
  const fn = BOLUMLER[bolum] || genelBakis;
  $$('.nav a').forEach((a) => a.classList.toggle('aktif', a.dataset.b === (bolum === 'hafta' ? 'haftalik' : bolum === 'yazi' ? 'blog' : bolum === 'basvuru' ? 'basvurular' : bolum === 'randevu' ? 'randevular' : bolum === 'havale' ? 'odemeler' : bolum)));
  $('aside').classList.remove('acik');
  ana().innerHTML = '<div class="yukleme">Yükleniyor…</div>';
  try { await fn(decodeURIComponent(geri.join('/'))); }
  catch (err) { ana().innerHTML = `<div class="kart">${kacis((err as Error).message)}</div>`; }
}
window.addEventListener('hashchange', yonlendir);

// ---------- genel bakış ----------
async function genelBakis() {
  const [haftalar, yazilar, durum, yap] = await Promise.all([
    listele(KLASOR.haftalik), listele(KLASOR.blog), api<{ commitler: { mesaj: string; kim: string; tarih: string }[] }>('/api/durum'),
    oku('admin-veri/yapilacaklar.json').catch(() => ({ icerik: '{"liste":[]}', sha: undefined as unknown as string })),
  ]);
  const site = await siteIcerigi();
  const sonHafta = haftalar.map((h) => h.ad.replace('.md', '')).sort().pop();
  const taslakSay = site.blog.filter((b) => b.taslak).length;
  let yapVeri: { liste: { metin: string; tamam: boolean }[] } = JSON.parse(yap.icerik); let yapSha = yap.sha;
  const bugun = new Date();
  ana().innerHTML = `
    <div class="ust"><div><h1>Genel bakış</h1><div class="etk">${bugun.getDate()} ${AYLAR[bugun.getMonth()]} ${bugun.getFullYear()}, ${GUNLER[(bugun.getDay() + 6) % 7]}</div></div>
      <div class="dugmeler"><a class="btn ikinci" href="#hafta/yeni">+ Haftalık yorum</a><a class="btn ana" href="#yazi/yeni">+ Blog yazısı</a></div></div>
    <div class="kartlar">
      <div class="kart"><div class="etk">Son haftalık yorum</div><div class="sayi" style="font-size:22px">${sonHafta ? kacis(haftaAraligi(sonHafta)) : '—'}</div><div class="etk">${haftalar.length} hafta arşivde</div></div>
      <div class="kart"><div class="etk">Blog yazısı</div><div class="sayi">${yazilar.length}</div><div class="etk">${taslakSay} taslak</div></div>
      <div class="kart"><div class="etk">Sonraki hafta</div><div class="sayi" style="font-size:22px">${kacis(haftaAraligi(sonrakiPazartesi(sonHafta)))}</div><div class="etk">Claude taslağı hazırlar</div></div>
      <div class="kart"><div class="etk">Site</div><div class="sayi" style="color:var(--yesil);font-size:24px">Yayında</div><div class="etk"><a href="${SITE}" target="_blank" rel="noopener">Siteyi aç ↗</a></div></div>
    </div>
    <div class="iki">
      <div class="kart"><h2>Son değişiklikler</h2><table><tbody>${durum.commitler.map((c) => `<tr><td>${kacis(c.mesaj)}</td><td class="etk">${kacis(c.kim)}</td><td class="etk" style="white-space:nowrap">${new Date(c.tarih).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td></tr>`).join('') || '<tr><td class="etk">Henüz değişiklik yok</td></tr>'}</tbody></table>
      <p class="etk" style="margin:12px 0 0">Kaydettiğin değişiklikler 1–2 dakika içinde siteye yansır.</p></div>
      <div class="kart"><h2>Yapılacaklar</h2><ul class="liste" id="yap"></ul>
        <form id="yap-form" style="display:flex;gap:8px;margin-top:12px"><input name="m" placeholder="Yeni görev…" aria-label="Yeni görev"><button class="btn ikinci">Ekle</button></form></div>
    </div>`;
  const ciz = () => {
    $('#yap').innerHTML = yapVeri.liste.map((g, i) => `<li class="${g.tamam ? 'bitti' : ''}"><input type="checkbox" data-i="${i}" ${g.tamam ? 'checked' : ''} aria-label="Tamamlandı"><span>${kacis(g.metin)}</span><button class="sil" data-sil="${i}" aria-label="Sil">✕</button></li>`).join('') || '<li class="etk">Liste boş</li>';
  };
  const kaydet = async () => {
    try { yapSha = (await yaz('admin-veri/yapilacaklar.json', JSON.stringify(yapVeri, null, 2) + '\n', yapSha, 'Panel: yapılacaklar güncellendi')).sha; }
    catch (err) { bildir((err as Error).message, true); }
  };
  ciz();
  $('#yap').addEventListener('change', (e) => { const t = e.target as HTMLInputElement; yapVeri.liste[+t.dataset.i!].tamam = t.checked; ciz(); kaydet(); });
  $('#yap').addEventListener('click', (e) => { const t = (e.target as HTMLElement).closest('[data-sil]') as HTMLElement; if (!t) return; yapVeri.liste.splice(+t.dataset.sil!, 1); ciz(); kaydet(); });
  $('#yap-form').addEventListener('submit', (e) => { e.preventDefault(); const i = $<HTMLInputElement>('input', e.target as HTMLElement); if (!i.value.trim()) return; yapVeri.liste.unshift({ metin: i.value.trim(), tamam: false }); i.value = ''; ciz(); kaydet(); });
}

// ---------- haftalık ----------
async function haftalikListe() {
  const [dosyalar, site] = await Promise.all([listele(KLASOR.haftalik), siteIcerigi()]);
  const satirlar = dosyalar.filter((d) => d.ad.endsWith('.md')).map((d) => d.ad.replace('.md', '')).sort().reverse();
  const taslakMi = (id: string) => site.haftalik.find((h) => h.id === id)?.taslak;
  ana().innerHTML = `<div class="ust"><h1>Haftalık yorumlar</h1><a class="btn ana" href="#hafta/yeni">+ Yeni hafta</a></div>
    <div class="kart"><table><thead><tr><th>Hafta</th><th>Durum</th><th></th></tr></thead><tbody>
    ${satirlar.map((id) => `<tr class="tik" data-id="${kacis(id)}"><td>${kacis(haftaAraligi(id))}</td><td><span class="rozet ${taslakMi(id) ? 'taslak">Taslak' : 'yayinda">Yayında'}</span></td><td style="text-align:right"><a href="#hafta/${kacis(id)}">Düzenle →</a></td></tr>`).join('') || '<tr><td class="etk">Henüz hafta yok</td></tr>'}
    </tbody></table></div>`;
  $$('tr.tik').forEach((tr) => tr.addEventListener('click', () => (location.hash = `hafta/${tr.dataset.id}`)));
}

async function haftaDuzenle(id: string) {
  let sha: string | undefined; let veri: any; let govde = '';
  const yeni = id === 'yeni';
  if (yeni) {
    const dosyalar = await listele(KLASOR.haftalik);
    const son = dosyalar.map((d) => d.ad.replace('.md', '')).sort().pop();
    id = sonrakiPazartesi(son);
    veri = { baslik: `${haftaAraligi(id)} Haftalık Burç Yorumları`, baslangic: id, bitis: isoEkle(id, 6), ozet: '', taslak: true, burclar: Object.fromEntries(BURCLAR.map(([k]) => [k, { genel: '', ask: '', kariyer: '', saglik: '', sansliGun: '', puan: 3 }])) };
  } else {
    const d = await oku(`${KLASOR.haftalik}/${id}.md`); sha = d.sha;
    ({ veri, govde } = onBilgiAyir(d.icerik));
    veri.burclar ||= {}; BURCLAR.forEach(([k]) => (veri.burclar[k] ||= { genel: '', ask: '', kariyer: '', saglik: '', puan: 3 }));
  }
  const isoMetin = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
  veri.baslangic = isoMetin(veri.baslangic); veri.bitis = isoMetin(veri.bitis);
  let secili = 'koc';
  ana().innerHTML = `
    <div class="ust"><div><h1>${kacis(haftaAraligi(veri.baslangic))}</h1><div class="etk">Haftalık burç yorumları · <span class="rozet ${veri.taslak ? 'taslak">Taslak' : 'yayinda">Yayında'}</span></div></div>
      <div class="dugmeler">${!yeni && !veri.taslak ? `<a class="btn ikinci" href="${SITE}/haftalik/${kacis(id)}/" target="_blank" rel="noopener">Sitede gör ↗</a>` : ''}
      <button class="btn ikinci" id="taslak-kaydet">Taslak kaydet</button><button class="btn ana" id="yayinla">Yayınla</button></div></div>
    ${veri.taslak ? '<div class="bilgi"><div>Bu hafta taslak halinde. Okuyup düzenle, hazır olunca <b>Yayınla</b>.</div></div>' : ''}
    <div class="kart" style="margin-bottom:16px">
      <div class="satir2"><div><label style="margin-top:0" for="f-bas">Hafta başlangıcı (Pazartesi)</label><input type="date" id="f-bas" value="${kacis(veri.baslangic)}" ${yeni ? '' : 'disabled'}></div>
      <div><label style="margin-top:0" for="f-baslik">Başlık</label><input id="f-baslik" value="${kacis(veri.baslik)}"></div></div>
      <label for="f-ozet">Haftanın özeti</label><textarea id="f-ozet">${kacis(veri.ozet)}</textarea>
      <label for="f-govde">Giriş yazısı (isteğe bağlı)</label><textarea id="f-govde">${kacis(govde)}</textarea>
    </div>
    <div class="sekmeler" id="sekmeler"></div>
    <div class="kart" id="burc-form"></div>`;
  const sekmeCiz = () => {
    $('#sekmeler').innerHTML = BURCLAR.map(([k, ad, s]) => `<button data-k="${k}" class="${k === secili ? 'aktif' : ''} ${veri.burclar[k].genel?.trim() ? 'dolu' : ''}">${s}︎ ${ad}${veri.burclar[k].genel?.trim() ? ' ✓' : ''}</button>`).join('');
  };
  const formCiz = () => {
    const [, ad, s] = BURCLAR.find(([k]) => k === secili)!; const b: BurcYorum = veri.burclar[secili];
    $('#burc-form').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h2 style="margin:0">${s}︎ ${ad}</h2>
        <div class="yildizlar" role="radiogroup" aria-label="Puan">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-p="${n}" aria-label="${n} yıldız">${n <= (b.puan || 0) ? '★' : '☆'}</button>`).join('')}</div></div>
      <label for="b-genel">Genel</label><textarea id="b-genel" data-a="genel">${kacis(b.genel)}</textarea>
      <label for="b-ask">Aşk</label><textarea id="b-ask" data-a="ask">${kacis(b.ask)}</textarea>
      <div class="satir"><div><label for="b-kariyer">Kariyer & Para</label><textarea id="b-kariyer" data-a="kariyer">${kacis(b.kariyer)}</textarea></div>
      <div><label for="b-saglik">Sağlık</label><textarea id="b-saglik" data-a="saglik">${kacis(b.saglik)}</textarea></div>
      <div><label for="b-gun">Şanslı gün</label><select id="b-gun" data-a="sansliGun"><option value="">—</option>${GUNLER.map((g) => `<option ${g === b.sansliGun ? 'selected' : ''}>${g}</option>`).join('')}</select></div></div>
      <div style="display:flex;justify-content:space-between;margin-top:16px"><button class="btn ikinci" id="onceki">← Önceki burç</button><button class="btn ikinci" id="sonraki">Sonraki burç →</button></div>`;
    $$<HTMLTextAreaElement>('[data-a]', $('#burc-form')).forEach((el) => el.addEventListener('input', () => { (b as any)[el.dataset.a!] = el.value; degisti = true; if (el.dataset.a === 'genel') sekmeCiz(); }));
    $$<HTMLButtonElement>('[data-p]', $('#burc-form')).forEach((el) => el.addEventListener('click', () => { b.puan = +el.dataset.p!; degisti = true; formCiz(); }));
    const idx = BURCLAR.findIndex(([k]) => k === secili);
    $('#onceki').addEventListener('click', () => { secili = BURCLAR[(idx + 11) % 12][0]; sekmeCiz(); formCiz(); });
    $('#sonraki').addEventListener('click', () => { secili = BURCLAR[(idx + 1) % 12][0]; sekmeCiz(); formCiz(); });
  };
  sekmeCiz(); formCiz();
  $('#sekmeler').addEventListener('click', (e) => { const t = (e.target as HTMLElement).closest('button'); if (!t) return; secili = t.dataset.k!; sekmeCiz(); formCiz(); });
  $('#f-bas')?.addEventListener('change', (e) => {
    const v = (e.target as HTMLInputElement).value; if (!v) return;
    veri.baslangic = v; veri.bitis = isoEkle(v, 6); veri.baslik = `${haftaAraligi(v)} Haftalık Burç Yorumları`; $<HTMLInputElement>('#f-baslik').value = veri.baslik;
  });
  ['f-baslik', 'f-ozet', 'f-govde'].forEach((i) => $('#' + i).addEventListener('input', () => (degisti = true)));
  const kaydet = async (taslak: boolean, dugme: HTMLButtonElement) => {
    veri.baslik = $<HTMLInputElement>('#f-baslik').value.trim(); veri.ozet = $<HTMLTextAreaElement>('#f-ozet').value.trim(); veri.taslak = taslak;
    if (!veri.baslik || !veri.ozet) return bildir('Başlık ve haftanın özeti boş olamaz.', true);
    if (!taslak) { const eksik = BURCLAR.filter(([k]) => !veri.burclar[k].genel?.trim() || !veri.burclar[k].ask?.trim() || !veri.burclar[k].kariyer?.trim() || !veri.burclar[k].saglik?.trim()).map(([, a]) => a); if (eksik.length) return bildir(`Yayınlamadan önce doldur: ${eksik.join(', ')}`, true); }
    const dosyaId = veri.baslangic;
    BURCLAR.forEach(([k]) => { const b = veri.burclar[k]; if (!b.sansliGun) delete b.sansliGun; });
    await meşgul(dugme, async () => {
      try {
        const r = await yaz(`${KLASOR.haftalik}/${dosyaId}.md`, onBilgiBirlestir(veri, $<HTMLTextAreaElement>('#f-govde').value), sha, `Panel: ${haftaAraligi(dosyaId)} ${taslak ? 'taslak kaydedildi' : 'yayınlandı'}`);
        sha = r.sha; degisti = false; siteIcerik = null;
        bildir(taslak ? 'Taslak kaydedildi.' : 'Yayınlandı! 1–2 dakika içinde sitede görünür.');
        if (yeni) location.hash = `hafta/${dosyaId}`;
      } catch (err) { bildir((err as Error).message, true); }
    });
  };
  $('#taslak-kaydet').addEventListener('click', (e) => kaydet(true, e.currentTarget as HTMLButtonElement));
  $('#yayinla').addEventListener('click', (e) => kaydet(false, e.currentTarget as HTMLButtonElement));
}

// ---------- blog ----------
async function blogListe() {
  const [dosyalar, site] = await Promise.all([listele(KLASOR.blog), siteIcerigi()]);
  const satir = dosyalar.filter((d) => d.ad.endsWith('.md')).map((d) => { const id = d.ad.replace('.md', ''); const s = site.blog.find((b) => b.id === id); return { id, baslik: s?.baslik || id, taslak: s?.taslak, tarih: (s as any)?.tarih }; })
    .sort((a, b) => String(b.tarih || '9').localeCompare(String(a.tarih || '9')));
  ana().innerHTML = `<div class="ust"><h1>Blog yazıları</h1><a class="btn ana" href="#yazi/yeni">+ Yeni yazı</a></div>
    <div class="kart"><table><thead><tr><th>Başlık</th><th>Durum</th><th>Tarih</th></tr></thead><tbody>
    ${satir.map((y) => `<tr class="tik" data-id="${kacis(y.id)}"><td>${kacis(y.baslik)}</td><td><span class="rozet ${y.taslak ? 'taslak">Taslak' : 'yayinda">Yayında'}</span></td><td class="etk">${y.tarih ? kacis(tarihMetni(String(y.tarih).slice(0, 10))) : '—'}</td></tr>`).join('') || '<tr><td class="etk">Henüz yazı yok</td></tr>'}
    </tbody></table></div>`;
  $$('tr.tik').forEach((tr) => tr.addEventListener('click', () => (location.hash = `yazi/${tr.dataset.id}`)));
}

async function yaziDuzenle(id: string) {
  const yeni = id === 'yeni';
  let sha: string | undefined; let veri: any = { baslik: '', aciklama: '', tarih: yerelIso(new Date()), etiketler: [], taslak: true }; let govde = '';
  if (!yeni) { const d = await oku(`${KLASOR.blog}/${id}.md`); sha = d.sha; ({ veri, govde } = onBilgiAyir(d.icerik)); }
  if (veri.tarih instanceof Date) veri.tarih = veri.tarih.toISOString().slice(0, 10);
  const yerelAnahtar = `byp-taslak-${id}`;
  try { const y = localStorage.getItem(yerelAnahtar); if (y && yeni) { const o = JSON.parse(y); veri = o.veri; govde = o.govde; } } catch {}
  ana().innerHTML = `
    <div class="ust"><div><h1>${yeni ? 'Yeni blog yazısı' : 'Yazıyı düzenle'}</h1><div class="etk" id="durum-yazi">${veri.taslak ? 'Taslak' : 'Yayında'}</div></div>
      <div class="dugmeler">${!yeni ? `<button class="btn tehlike" id="sil">Sil</button>` : ''}${!yeni && !veri.taslak ? `<a class="btn ikinci" href="${SITE}/blog/${kacis(id)}/" target="_blank" rel="noopener">Sitede gör ↗</a>` : ''}
      <button class="btn ikinci" id="taslak-kaydet">Taslak kaydet</button><button class="btn ana" id="yayinla">Yayınla</button></div></div>
    <div class="editor"><div>
      <input class="baslik-input" id="y-baslik" placeholder="Yazı başlığı" value="${kacis(veri.baslik)}" aria-label="Başlık">
      <div class="arac" id="arac">
        <button data-s="**|**" title="Kalın"><b>K</b></button><button data-s="*|*" title="İtalik"><i>İ</i></button>
        <button data-s="\n## |" title="Ara başlık">H2</button><button data-s="\n### |" title="Küçük başlık">H3</button>
        <button data-s="\n- |" title="Liste">• Liste</button><button data-s="\n> |" title="Alıntı">“ Alıntı</button>
        <button data-s="[|](https://)" title="Bağlantı">Bağlantı</button><button id="gorsel-ekle" title="Görsel ekle">Görsel</button>
        <button class="sag" id="onizle-dugme">Önizleme</button></div>
      <textarea class="metin" id="y-govde" placeholder="Yazını buraya yaz… (## ile ara başlık)">${kacis(govde)}</textarea>
      <div class="onizleme" id="y-onizleme" hidden></div>
    </div>
    <div class="kart" style="align-self:start"><h2>Yazı ayarları</h2>
      <label for="y-aciklama">Kısa açıklama (Google'da görünür)</label><textarea id="y-aciklama">${kacis(veri.aciklama)}</textarea>
      <label for="y-etiket">Etiketler (virgülle ayır)</label><input id="y-etiket" value="${kacis((veri.etiketler || []).join(', '))}">
      <label for="y-tarih">Tarih</label><input type="date" id="y-tarih" value="${kacis(veri.tarih)}">
      <label for="y-adres">Adres</label><input id="y-adres" value="${kacis(yeni ? '' : id)}" ${yeni ? '' : 'disabled'} placeholder="baslikten-otomatik">
      <label>Kapak görseli</label><div class="surukle" id="kapak-alan" tabindex="0">${veri.kapak ? `<img class="kapak-onizleme" src="${kacis(veri.kapak)}" alt="">` : 'Görseli sürükle ya da tıklayıp seç'}</div>
      ${veri.kapak ? '<button class="btn ikinci" id="kapak-kaldir" style="margin-top:8px">Kapağı kaldır</button>' : ''}
      <input type="file" id="dosya-sec" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
    </div></div>`;
  const g = $<HTMLTextAreaElement>('#y-govde');
  const yerelKaydet = () => { degisti = true; if (yeni) try { localStorage.setItem(yerelAnahtar, JSON.stringify({ veri: formOku(), govde: g.value })); } catch {} };
  const formOku = () => ({ ...veri, baslik: $<HTMLInputElement>('#y-baslik').value.trim(), aciklama: $<HTMLTextAreaElement>('#y-aciklama').value.trim(), etiketler: $<HTMLInputElement>('#y-etiket').value.split(',').map((s) => s.trim()).filter(Boolean), tarih: $<HTMLInputElement>('#y-tarih').value });
  ['#y-baslik', '#y-aciklama', '#y-etiket', '#y-tarih', '#y-govde'].forEach((s) => $(s).addEventListener('input', yerelKaydet));
  if (yeni) $('#y-baslik').addEventListener('input', () => { const a = $<HTMLInputElement>('#y-adres'); if (!a.dataset.elle) a.value = kisaAd($<HTMLInputElement>('#y-baslik').value); });
  $('#y-adres').addEventListener('input', (e) => ((e.target as HTMLElement).dataset.elle = '1'));
  const ekle = (sablon: string) => {
    const [once, sonra = ''] = sablon.split('|'); const b = g.selectionStart, s = g.selectionEnd; const secim = g.value.slice(b, s);
    g.setRangeText(once + secim + sonra, b, s, 'end'); g.focus(); if (!secim) g.setSelectionRange(b + once.length, b + once.length); yerelKaydet();
  };
  $$<HTMLButtonElement>('[data-s]', $('#arac')).forEach((d) => d.addEventListener('click', () => ekle(d.dataset.s!.replace(/\\n/g, '\n'))));
  $('#onizle-dugme').addEventListener('click', () => {
    const p = $('#y-onizleme'); const acik = p.hidden;
    if (acik) { p.innerHTML = marked.parse(g.value.replace(/</g, '&lt;')) as string; }
    p.hidden = !acik; g.hidden = acik; $('#onizle-dugme').textContent = acik ? 'Düzenle' : 'Önizleme';
  });
  // görseller
  let gorselHedef: 'kapak' | 'metin' = 'kapak';
  const dosyaSec = $<HTMLInputElement>('#dosya-sec');
  $('#gorsel-ekle').addEventListener('click', () => { gorselHedef = 'metin'; dosyaSec.click(); });
  const kapak = $('#kapak-alan');
  kapak.addEventListener('click', () => { gorselHedef = 'kapak'; dosyaSec.click(); });
  kapak.addEventListener('keydown', (e) => { if (e.key === 'Enter') { gorselHedef = 'kapak'; dosyaSec.click(); } });
  kapak.addEventListener('dragover', (e) => { e.preventDefault(); kapak.classList.add('uzerinde'); });
  kapak.addEventListener('dragleave', () => kapak.classList.remove('uzerinde'));
  kapak.addEventListener('drop', (e) => { e.preventDefault(); kapak.classList.remove('uzerinde'); const f = e.dataTransfer?.files[0]; if (f) { gorselHedef = 'kapak'; gorselYukle(f); } });
  dosyaSec.addEventListener('change', () => { const f = dosyaSec.files?.[0]; if (f) gorselYukle(f); dosyaSec.value = ''; });
  $('#kapak-kaldir')?.addEventListener('click', () => { delete veri.kapak; degisti = true; kapak.textContent = 'Görseli sürükle ya da tıklayıp seç'; });
  async function gorselYukle(f: File) {
    try {
      const yol = await gorselGonder(f);
      if (gorselHedef === 'kapak') { veri.kapak = yol; kapak.innerHTML = `<img class="kapak-onizleme" src="${kacis(yol)}" alt="">`; bildir('Kapak yüklendi. Yazıyı kaydetmeyi unutma.'); }
      else ekle(`\n![${f.name.replace(/\.[^.]+$/, '')}](${yol})\n|`);
      degisti = true;
    } catch (err) { bildir((err as Error).message, true); }
  }
  const kaydet = async (taslak: boolean, dugme: HTMLButtonElement) => {
    const v = formOku(); v.taslak = taslak;
    const adres = yeni ? kisaAd($<HTMLInputElement>('#y-adres').value || v.baslik) : id;
    if (!v.baslik || !adres) return bildir('Başlık boş olamaz.', true);
    if (!v.aciklama) return bildir('Kısa açıklama boş olamaz (Google için gerekli).', true);
    if (!taslak && !g.value.trim()) return bildir('Yazı metni boş.', true);
    if (!v.kapak) delete v.kapak;
    await meşgul(dugme, async () => {
      try {
        if (yeni) { const var_ = (await listele(KLASOR.blog)).some((d) => d.ad === `${adres}.md`); if (var_) throw new Error('Bu adreste bir yazı zaten var. Adresi değiştir.'); }
        const r = await yaz(`${KLASOR.blog}/${adres}.md`, onBilgiBirlestir(v, g.value), sha, `Panel: "${v.baslik}" ${taslak ? 'taslak kaydedildi' : 'yayınlandı'}`);
        sha = r.sha; veri = v; degisti = false; siteIcerik = null;
        try { localStorage.removeItem(yerelAnahtar); } catch {}
        bildir(taslak ? 'Taslak kaydedildi.' : 'Yayınlandı! 1–2 dakika içinde sitede görünür.');
        $('#durum-yazi').textContent = taslak ? 'Taslak' : 'Yayında';
        if (yeni) location.hash = `yazi/${adres}`;
      } catch (err) { bildir((err as Error).message, true); }
    });
  };
  $('#taslak-kaydet').addEventListener('click', (e) => kaydet(true, e.currentTarget as HTMLButtonElement));
  $('#yayinla').addEventListener('click', (e) => kaydet(false, e.currentTarget as HTMLButtonElement));
  $('#sil')?.addEventListener('click', async () => {
    if (!confirm(`"${veri.baslik}" yazısı silinsin mi? Bu işlem siteden de kaldırır.`)) return;
    try { await sil(`${KLASOR.blog}/${id}.md`, sha!); degisti = false; siteIcerik = null; bildir('Yazı silindi.'); location.hash = 'blog'; }
    catch (err) { bildir((err as Error).message, true); }
  });
}

// ---------- video planı ----------
type VideoDurum = 'sirada' | 'ses' | 'hazir' | 'paylasildi';
type VideoKaydi = { id: string; durum: VideoDurum; tarih: string; not: string };
const VIDEO_DURUM: Record<VideoDurum, string> = { sirada: 'Sırada', ses: 'Ses bekliyor', hazir: 'Hazır', paylasildi: 'Paylaşıldı' };
const VIDEO_YOL = 'admin-veri/video-plani.json';
const videoAdi = (id: string) => { const [b, c] = id.split('-'); return `${BURCLAR.find(([k]) => k === b)?.[1] ?? b} ${c === 'kadin' ? 'kadını' : 'erkeği'}`; };

async function videoPlani() {
  const dosya = await oku(VIDEO_YOL); let sha = dosya.sha;
  const liste: VideoKaydi[] = JSON.parse(dosya.icerik).liste;
  const bugun = yerelIso(new Date());
  let suzgec: VideoDurum | '' = '';
  ana().innerHTML = `<div class="ust"><div><h1>Video planı</h1><div class="etk">Burç uyumu videoları. Paylaştıkça durumunu buradan işaretle.</div></div></div>
    <div class="kart v-siradaki"><h2>Sıradaki paylaşımlar</h2><div id="v-takvim"></div></div>
    <div class="sekmeler" id="v-suzgec" role="group" aria-label="Duruma göre göster"></div>
    <div class="v-izgara" id="v-liste"></div>
    <div class="v-cubuk" id="v-cubuk" hidden><span>Kaydedilmemiş değişiklik var</span><button class="btn ana" id="v-kaydet">Kaydet</button></div>`;
  const ustCiz = () => {
    const planli = liste.filter((v) => v.tarih && v.durum !== 'paylasildi').sort((a, b) => a.tarih.localeCompare(b.tarih));
    $('#v-takvim').innerHTML = planli.length
      ? `<ul class="liste">${planli.map((v) => `<li><b>${kacis(tarihMetni(v.tarih))}</b><span>${kacis(videoAdi(v.id))}</span>${v.tarih < bugun ? '<span class="rozet gecikti">Günü geçti</span>' : v.durum !== 'hazir' ? `<span class="rozet taslak">${VIDEO_DURUM[v.durum]}</span>` : v.tarih === bugun ? '<span class="rozet yayinda">Bugün</span>' : ''}</li>`).join('')}</ul>`
      : '<p class="etk" style="margin:0">Henüz planlanan paylaşım yok. Aşağıda bir videoya tarih verince burada görünür.</p>';
    const secenekler: [VideoDurum | '', string][] = [['', 'Tümü'], ...(Object.entries(VIDEO_DURUM) as [VideoDurum, string][])];
    $('#v-suzgec').innerHTML = secenekler.map(([k, ad]) => `<button data-k="${k}" aria-pressed="${k === suzgec}" class="${k === suzgec ? 'aktif' : ''}">${ad} (${k ? liste.filter((v) => v.durum === k).length : liste.length})</button>`).join('');
  };
  const listeCiz = () => {
    const gorunen = liste.filter((v) => !suzgec || v.durum === suzgec);
    $('#v-liste').innerHTML = gorunen.map((v) => {
      const ad = videoAdi(v.id);
      return `<div class="kart v-kart" data-id="${kacis(v.id)}"><div class="v-bas"><span class="ikon">${svg(SEMBOL[v.id.split('-')[0]], 22)}</span><h2>${kacis(ad)}</h2><span class="rozet v-${v.durum}">${VIDEO_DURUM[v.durum]}</span></div>
        <div class="v-alanlar"><div><label for="vd-${v.id}">Durum</label><select id="vd-${v.id}" data-a="durum">${Object.entries(VIDEO_DURUM).map(([k, m]) => `<option value="${k}" ${k === v.durum ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
        <div><label for="vt-${v.id}">${v.durum === 'paylasildi' ? 'Paylaşıldığı gün' : 'Paylaşım günü'}</label><input type="date" id="vt-${v.id}" data-a="tarih" value="${kacis(v.tarih)}"></div></div>
        <label for="vn-${v.id}">Not</label><input id="vn-${v.id}" data-a="not" value="${kacis(v.not)}" maxlength="200"></div>`;
    }).join('') || '<p class="etk">Bu durumda video yok.</p>';
  };
  ustCiz(); listeCiz();
  $('#v-suzgec').addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('button'); if (!t) return;
    suzgec = t.dataset.k as VideoDurum | ''; ustCiz(); listeCiz(); $(`#v-suzgec [data-k="${suzgec}"]`).focus();
  });
  $('#v-liste').addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement; const kart = el.closest<HTMLElement>('[data-id]')!;
    const v = liste.find((x) => x.id === kart.dataset.id)!; const alan = el.dataset.a as 'durum' | 'tarih' | 'not';
    if (alan === 'durum') {
      v.durum = el.value as VideoDurum;
      // Paylaşım günü geleceğe planlanmış ya da boşsa bugün paylaşılmış sayılır; elle değiştirilebilir
      if (v.durum === 'paylasildi' && (!v.tarih || v.tarih > bugun)) v.tarih = bugun;
      const rozet = $('.rozet', kart); rozet.textContent = VIDEO_DURUM[v.durum]; rozet.className = `rozet v-${v.durum}`;
      $<HTMLInputElement>('[data-a=tarih]', kart).value = v.tarih;
      $(`label[for="vt-${v.id}"]`, kart).textContent = v.durum === 'paylasildi' ? 'Paylaşıldığı gün' : 'Paylaşım günü';
    } else v[alan] = el.value;
    degisti = true; $('#v-cubuk').hidden = false;
    if (alan !== 'not') ustCiz();
  });
  const dugme = $<HTMLButtonElement>('#v-kaydet');
  dugme.addEventListener('click', async () => {
    const gonderilen = JSON.stringify({ liste }, null, 2) + '\n';
    await meşgul(dugme, async () => {
      try {
        // Plan sitede görünmediği için bu kayıt siteyi yeniden yayınlatmaz ([CF-Pages-Skip])
        sha = (await yaz(VIDEO_YOL, gonderilen, sha, '[CF-Pages-Skip] Panel: video planı güncellendi')).sha;
        if (!dugme.isConnected) return;
        degisti = gonderilen !== JSON.stringify({ liste }, null, 2) + '\n'; $('#v-cubuk').hidden = !degisti; bildir('Video planı kaydedildi.');
      } catch (err) { bildir((err as Error).message, true); }
    });
  });
}

// ---------- instagram ----------
type InstagramDurumu = { baglanti: 'calisiyor' | 'kurulmadi' | 'anahtar' | 'baglanti'; zaman: number | null; videolar: { id: string; baslik: string; tarih: string; link: string; kapak: string; oynar: boolean }[] };
const INSTAGRAM_MESAJ: Record<InstagramDurumu['baglanti'], [string, string]> = {
  calisiyor: ['Çalışıyor', 'Yeni paylaşımların en geç 1 saat içinde sitede kendiliğinden görünür.'],
  kurulmadi: ['Kurulu değil', 'Cloudflare ayarlarında Instagram bağlantısı eksik. Sitede yalnızca takip çağrısı görünür.'],
  anahtar: ['Anahtar geçersiz', 'Meta panelinde yeni anahtar üretip Cloudflare\'deki INSTAGRAM_TOKEN değerini yenilemen gerekiyor.'],
  baglanti: ['Ulaşılamıyor', 'Instagram şu an yanıt vermiyor. Biraz sonra yeniden dene.'],
};
async function instagramDurumu() {
  const ciz = (d: InstagramDurumu) => {
    const [baslik, aciklama] = INSTAGRAM_MESAJ[d.baglanti]; const calisiyor = d.baglanti === 'calisiyor';
    const gun = (t: string | number, s: Intl.DateTimeFormatOptions) => new Date(typeof t === 'string' ? t.replace(/([+-]\d\d)(\d\d)$/, '$1:$2') : t).toLocaleString('tr-TR', s);
    ana().innerHTML = `<div class="ust"><div><h1>Instagram</h1><div class="etk">Ana sayfada görünen son videoların</div></div>
        <div class="dugmeler"><a class="btn ikinci" href="${kacis(SITE_AYAR.instagram)}" target="_blank" rel="noopener">Hesabı aç ↗</a><button class="btn ana" id="i-yenile">Şimdi yenile</button></div></div>
      <div class="kart i-durum"><div><h2>Bağlantı <span class="rozet ${calisiyor ? 'yayinda' : 'gecikti'}">${baslik}</span></h2><p>${kacis(aciklama)}</p>
        ${!calisiyor && d.videolar.length ? '<p>Sitede son alınan videolar görünmeye devam ediyor.</p>' : ''}
        ${d.zaman ? `<p class="etk">Son güncelleme: ${gun(d.zaman, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</p>` : ''}</div></div>
      ${d.videolar.length ? `<h2>Sitedeki videolar (${d.videolar.length})</h2>` : calisiyor ? '<p class="etk">Hesapta henüz video yok.</p>' : ''}
      <div class="i-izgara">${d.videolar.map((v) => `<a class="kart" href="${kacis(v.link)}" target="_blank" rel="noopener"><img src="${kacis(v.kapak)}" alt="" loading="lazy">
        <span class="ic"><b>${kacis(v.baslik || 'Başlıksız video')}</b><span class="etk">${gun(v.tarih, { day: 'numeric', month: 'long', year: 'numeric' })}</span><span class="etk">${v.oynar ? 'Sitede oynar' : 'Instagram\'da açılır'}</span></span></a>`).join('')}</div>`;
    $('#i-yenile').addEventListener('click', async (e) => {
      const b = e.currentTarget as HTMLButtonElement; b.disabled = true; b.textContent = 'Yenileniyor…';
      try {
        const yeni = await api<InstagramDurumu>('/api/instagram', { method: 'POST' });
        if (!location.hash.startsWith('#instagram')) return;
        ciz(yeni); bildir(yeni.baglanti === 'calisiyor' ? 'Videolar yenilendi.' : 'Yenilenemedi.', yeni.baglanti !== 'calisiyor');
      } catch (err) { b.disabled = false; b.textContent = 'Şimdi yenile'; bildir((err as Error).message, true); }
    });
  };
  ciz(await api<InstagramDurumu>('/api/instagram'));
}

// ---------- astrologlar ----------
type AstrologKaydi = { id: string; ad: string; alan: string; ornek: boolean; goster: boolean };
async function astrologListe() {
  const yol = 'admin-veri/astrologlar.json';
  const [dosya, { profiller }] = await Promise.all([oku(yol), basvurulariAl()]); let sha = dosya.sha;
  let liste: AstrologKaydi[] = JSON.parse(dosya.icerik).liste;
  const ciz = () => {
    const acik = liste.some((a) => a.ornek && a.goster);
    ana().innerHTML = `<div class="ust"><div><h1>Astrologlar</h1><div class="etk">Vitrinde ${liste.filter((a) => a.goster).length + profiller.filter((p) => p.goster).length} profil görünüyor.</div></div>
      <button class="btn ikinci" id="ornekler">${acik ? 'Tüm örnekleri gizle' : 'Tüm örnekleri göster'}</button></div>
      ${profiller.length ? `<h2>Onaylı astrologlar</h2><div class="astro-izgara" style="margin-bottom:28px">${profiller.map((p) => `<div class="kart ${p.goster ? '' : 'gizli'}"><img src="/api/belge/${kacis(p.foto)}" alt=""><div class="ic">
        <div><h2>${kacis(p.ad)}</h2><div class="etk">${kacis(p.alan)}</div></div>
        <span class="rozet ${p.goster ? 'yayinda">Vitrinde' : `taslak">${p.durum === 'askida' ? 'Askıda' : 'Gizli'}`}</span>
        <a class="btn ikinci" href="#basvuru/${kacis(p.basvuru)}">Yönet</a></div></div>`).join('')}</div>` : ''}
      <h2>Örnek profiller</h2><p class="etk" style="margin-top:-8px">Buradaki değişiklik 1–2 dakika içinde siteye yansır.</p>
      <div class="astro-izgara">${liste.map((a) => `<div class="kart ${a.goster ? '' : 'gizli'}"><img src="/images/astrologlar/${kacis(a.id)}.jpg" alt=""><div class="ic">
        <div><h2>${kacis(a.ad)}</h2><div class="etk">${kacis(a.alan)}</div></div>
        <div class="dugmeler"><span class="rozet ${a.goster ? 'yayinda">Vitrinde' : 'taslak">Gizli'}</span>${a.ornek ? '<span class="rozet taslak">Örnek</span>' : ''}</div>
        <button class="btn ikinci" data-id="${kacis(a.id)}" aria-label="${kacis(a.ad)} profilini ${a.goster ? 'gizle' : 'göster'}">${a.goster ? 'Vitrinden gizle' : 'Vitrinde göster'}</button></div></div>`).join('')}</div>`;
    $('#ornekler').addEventListener('click', (e) => kaydet(e.currentTarget as HTMLButtonElement, liste.map((a) => (a.ornek ? { ...a, goster: !acik } : a)), acik ? 'örnek profiller gizlendi' : 'örnek profiller gösterildi'));
    $$<HTMLButtonElement>('[data-id]', ana()).forEach((d) => d.addEventListener('click', () => {
      const a = liste.find((x) => x.id === d.dataset.id)!;
      kaydet(d, liste.map((x) => (x === a ? { ...x, goster: !x.goster } : x)), `${a.ad} ${a.goster ? 'gizlendi' : 'gösterildi'}`);
    }));
  };
  const kaydet = (dugme: HTMLButtonElement, yeniListe: AstrologKaydi[], mesaj: string) => meşgul(dugme, async () => {
    try {
      sha = (await yaz(yol, JSON.stringify({ liste: yeniListe }, null, 2) + '\n', sha, `Panel: ${mesaj}`)).sha;
      liste = yeniListe; ciz(); bildir('Kaydedildi. 1–2 dakika içinde sitede görünür.');
    } catch (err) { bildir((err as Error).message, true); }
  });
  ciz();
}

// ---------- astrolog başvuruları ----------
type BasvuruSatiri = { id: string; durum: Durum; degisiklik: number; gonderme: number; guncelleme: number; adSoyad: string; kategori: string };
type ProfilSatiri = { slug: string; ad: string; alan: string; foto: string; goster: number; basvuru: string; durum: Durum };
const BEKLEYEN: Durum[] = ['gonderildi', 'incelemede'];
const bekliyorMu = (b: { durum: Durum; degisiklik: number }) => BEKLEYEN.includes(b.durum) || Boolean(b.degisiklik);
const durumRozeti = (b: { durum: Durum; degisiklik: number }) => `<span class="rozet ${b.durum === 'onaylandi' && !b.degisiklik ? 'yayinda' : 'taslak'}">${b.degisiklik && b.durum === 'onaylandi' ? 'Değişiklik onayı bekliyor' : DURUMLAR[b.durum]}</span>`;
const zaman = (sn: number) => new Date(sn * 1000).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
async function basvurulariAl() {
  const v = await api<{ bagli: boolean; liste: BasvuruSatiri[]; profiller: ProfilSatiri[]; uyeSayisi: number }>('/api/basvurular');
  const n = v.liste.filter(bekliyorMu).length, s = $('#basvuru-sayac');
  s.textContent = String(n); s.hidden = !n;
  return v;
}
async function basvuruListe() {
  const v = await basvurulariAl();
  if (!v.bagli) { ana().innerHTML = '<div class="ust"><h1>Başvurular</h1></div><div class="kart">Veritabanı henüz bağlanmadı.</div>'; return; }
  const sirali = [...v.liste].sort((a, b) => Number(bekliyorMu(b)) - Number(bekliyorMu(a)) || b.guncelleme - a.guncelleme);
  ana().innerHTML = `<div class="ust"><div><h1>Başvurular</h1><div class="etk">${v.liste.filter(bekliyorMu).length} başvuru seni bekliyor. Toplam üye: ${v.uyeSayisi}</div></div></div>
    <div class="kart tablo-kap"><table><thead><tr><th>Ad</th><th>Uzmanlık</th><th>Gönderildi</th><th>Durum</th><th></th></tr></thead><tbody>
    ${sirali.map((b) => `<tr class="tik" data-id="${kacis(b.id)}"><td><b>${kacis(b.adSoyad)}</b></td><td>${kacis(b.kategori)}</td><td class="etk">${b.gonderme ? zaman(b.gonderme) : ''}</td><td>${durumRozeti(b)}</td><td style="text-align:right"><a href="#basvuru/${kacis(b.id)}">İncele</a></td></tr>`).join('') || '<tr><td class="etk" colspan="5">Henüz başvuru yok.</td></tr>'}
    </tbody></table></div>`;
  $$('tr.tik').forEach((tr) => tr.addEventListener('click', () => (location.hash = `basvuru/${tr.dataset.id}`)));
}

type BasvuruDetayi = {
  id: string; durum: Durum; degisiklik: number; mesaj: string; ic_not: string; gonderme: number; guncelleme: number; email: string; dogrulandi: number; alanlar: BasvuruAlanlari;
  kontroller: Record<string, boolean>; belgeler: { id: string; tur: keyof typeof BELGE_TURLERI; ad: string; mime: string }[]; kayitlar: { zaman: number; kim: string; eylem: string }[]; profil: { slug: string; goster: number } | null;
};
const KONTROLLER = { kimlik: ['Kimlik', 'Telefonda veya görüntülü konuştum, bu kişi o.'], belge: ['Belge', 'Sertifikayı açtım, kurum ve isim uyuşuyor.'], yeterlilik: ['Yeterlilik', 'Eğitimi ve deneyimi yeterli buluyorum.'] } as const;
async function basvuruDetay(id: string) {
  const b = await api<BasvuruDetayi>(`/api/basvuru/${encodeURIComponent(id)}`), a = b.alanlar;
  const foto = b.belgeler.filter((x) => x.tur === 'foto').pop(), video = b.belgeler.filter((x) => x.tur === 'video').pop(), belgeler = b.belgeler.filter((x) => !TEK_DOSYA.includes(x.tur));
  const bag = (u: string) => (/^https?:\/\//.test(u) ? `<a href="${kacis(u)}" target="_blank" rel="noopener noreferrer">${kacis(u)}</a>` : '');
  const satir = (ad: string, icerik: string) => (icerik ? `<div><dt>${ad}</dt><dd>${icerik}</dd></div>` : '');
  const inceleniyor = BEKLEYEN.includes(b.durum);
  const dugme = (eylem: string, ad: string, tur = 'ikinci') => `<button class="btn ${tur}" data-eylem="${eylem}">${ad}</button>`;
  const islemler = [
    b.durum === 'gonderildi' ? dugme('incele', 'İncelemeye al') : '',
    inceleniyor ? dugme('onayla', 'Onayla ve yayınla', 'ana') + dugme('ek_belge', 'Ek belge iste') : '',
    inceleniyor || b.durum === 'ek_belge' ? dugme('reddet', 'Reddet', 'tehlike') : '',
    b.durum === 'onaylandi' && b.degisiklik ? dugme('yayinla', 'Değişikliği yayınla', 'ana') + dugme('geri_cevir', 'Değişikliği geri çevir') : '',
    b.durum === 'onaylandi' ? dugme(b.profil?.goster ? 'gizle' : 'goster', b.profil?.goster ? 'Vitrinden gizle' : 'Vitrinde göster') + dugme('askiya', 'Askıya al', 'tehlike') : '',
    b.durum === 'askida' ? dugme('askidan', 'Askıdan çıkar', 'ana') : '',
  ].join('');
  ana().innerHTML = `<div class="ust"><div><a href="#basvurular">Tüm başvurular</a><h1>${kacis(a.adSoyad)}</h1><div class="etk" style="margin-top:8px">${durumRozeti(b)} ${b.gonderme ? zaman(b.gonderme) : ''}</div></div>
      ${b.profil?.goster ? `<a class="btn ikinci" href="/astrologlar/${kacis(b.profil.slug)}/" target="_blank" rel="noopener">Yayındaki profili aç</a>` : ''}</div>
    <div class="basvuru-izgara"><div>
      <div class="kart"><h2>İletişim</h2><dl class="bilgi-liste">${satir('Telefon', `<a href="tel:${kacis(a.telefon.replace(/[^+\d]/g, ''))}">${kacis(a.telefon)}</a>`)}${satir('E-posta', `${kacis(b.email)} ${b.dogrulandi ? '(doğrulandı)' : '(doğrulanmadı)'}`)}</dl></div>
      <div class="kart"><h2>Eğitim ve belgeler</h2><dl class="bilgi-liste">${satir('Eğitim', kacis(a.egitim))}${satir('Deneyim', `${a.deneyim ?? 0} yıl`)}</dl>
        <ul class="liste" style="margin-top:12px">${belgeler.map((x) => `<li><a href="/api/belge/${kacis(x.id)}" target="_blank" rel="noopener">${kacis(x.ad)}</a><span class="etk">${BELGE_TURLERI[x.tur]}</span></li>`).join('') || '<li class="etk">Belge yok</li>'}</ul></div>
      <div class="kart"><h2>Vitrinde görünecekler</h2>${foto ? `<img class="basvuru-foto" src="/api/belge/${kacis(foto.id)}" alt="Profil fotoğrafı">` : ''}${video ? `<video class="basvuru-video" src="/api/belge/${kacis(video.id)}" controls playsinline preload="metadata"></video>` : ''}
        <dl class="bilgi-liste">${satir('Görünen ad', kacis(a.gorunenAd))}${satir('Uzmanlık', kacis(a.baslik))}${satir('Alan ve konular', kacis([a.kategori, ...a.etiketler.filter((e) => e !== a.kategori)].join(', ')))}${satir('Hakkında', kacis(a.hakkinda))}${satir('Bağlantılar', Object.values(a.baglantilar).map((u) => bag(u!)).join('\n'))}${satir('Fiyatlar', a.hizmetler.filter((h) => HIZMET[h.tur]).map((h) => `${HIZMET[h.tur].ad}, ${h.sure} dakika: ${h.fiyat} TL`).join('\n'))}</dl></div>
    </div><div>
      <div class="kart"><h2>Karar</h2>
        ${Object.entries(KONTROLLER).map(([k, [ad, m]]) => `<label class="onay"><input type="checkbox" data-k="${k}" ${b.kontroller[k] ? 'checked' : ''}><span><b>${ad}</b><br><span class="etk">${m}</span></span></label>`).join('')}
        <label for="b-mesaj">Astroloğa not</label><textarea id="b-mesaj" maxlength="1000" placeholder="Ek belge isterken, reddederken ve askıya alırken zorunlu">${b.durum === 'onaylandi' ? '' : kacis(b.mesaj)}</textarea>
        <div class="islemler">${islemler}</div></div>
      <div class="kart"><h2>Kendi notun</h2><p class="etk" style="margin-top:-8px">Astrolog görmez.</p><textarea id="b-not" maxlength="2000" aria-label="Kendi notun">${kacis(b.ic_not)}</textarea><button class="btn ikinci" data-eylem="not" style="margin-top:10px">Notu ve kontrolleri kaydet</button></div>
      <div class="kart"><h2>Geçmiş</h2><ul class="liste">${b.kayitlar.map((x) => `<li><span>${kacis(x.eylem)}</span><span class="etk" style="margin-left:auto">${zaman(x.zaman)}</span></li>`).join('')}</ul></div>
    </div></div>`;
  const SORU: Record<string, string> = { reddet: 'Başvuru reddedilsin mi?', askiya: 'Profil askıya alınıp vitrinden kaldırılsın mı?', onayla: 'Profil onaylanıp herkese açık yayınlansın mı?' };
  $$<HTMLButtonElement>('[data-eylem]', ana()).forEach((d) => d.addEventListener('click', async () => {
    const eylem = d.dataset.eylem!;
    if (SORU[eylem] && !confirm(SORU[eylem])) return;
    d.disabled = true;
    try {
      await api(`/api/basvuru/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({
        eylem, guncelleme: b.guncelleme, mesaj: $<HTMLTextAreaElement>('#b-mesaj').value, icNot: $<HTMLTextAreaElement>('#b-not').value,
        kontroller: Object.fromEntries($$<HTMLInputElement>('[data-k]').map((k) => [k.dataset.k, k.checked])),
      }) });
      bildir('Kaydedildi.'); await basvuruDetay(id); basvurulariAl().catch(() => {});
    } catch (err) { bildir((err as Error).message, true); d.disabled = false; }
  }));
}

// ---------- randevular ----------
type RandevuSatiri = { id: string; danisan_ad: string; astrolog_ad: string; tur: HizmetTuru; sure: number; baslangic: number; bitis: number; durum: RandevuDurumu; tutar: number; iade: number; deneme: number; sorun_durum: string };
const randevuRozeti = (r: { durum: RandevuDurumu; sorun_durum: string }) => (r.sorun_durum === 'acik' ? '<span class="rozet taslak">Sorun bildirildi</span>' : `<span class="rozet ${r.durum === 'onaylandi' || r.durum === 'tamamlandi' ? 'yayinda' : 'taslak'}">${RANDEVU_DURUM[r.durum]}</span>`);
async function randevulariAl() {
  const v = await api<{ bagli: boolean; acik: boolean; liste: RandevuSatiri[] }>('/api/randevular');
  const n = v.liste.filter((r) => r.sorun_durum === 'acik').length, s = $('#randevu-sayac');
  s.textContent = String(n); s.hidden = !n;
  return v;
}
let randevuSekmesi = 'yaklasan';
async function randevuListe() {
  const v = await randevulariAl();
  if (!v.bagli) { ana().innerHTML = '<div class="ust"><h1>Randevular</h1></div><div class="kart">Veritabanı henüz bağlanmadı.</div>'; return; }
  const SEKME: Record<string, [string, RandevuSatiri[]]> = {
    yaklasan: ['Yaklaşan', v.liste.filter((r) => ['onaylandi', 'odeme_bekliyor'].includes(r.durum)).sort((a, b) => a.baslangic - b.baslangic)],
    sorun: ['Sorun bildirilen', v.liste.filter((r) => r.sorun_durum === 'acik')],
    gecmis: ['Geçmiş', v.liste.filter((r) => ['tamamlandi', 'gelmedi_danisan', 'gelmedi_astrolog'].includes(r.durum))],
    iptal: ['İptal', v.liste.filter((r) => r.durum.startsWith('iptal'))],
  };
  const ciz = () => {
    ana().innerHTML = `<div class="ust"><div><h1>Randevular</h1><div class="etk">Randevu alma ${v.acik ? 'açık' : 'kapalı'}. <a href="#ayarlar">Ayarlardan değiştir</a></div></div></div>
      <div class="sekmeler">${Object.entries(SEKME).map(([a, [ad, l]]) => `<button data-sekme="${a}" class="${a === randevuSekmesi ? 'aktif' : ''}" aria-pressed="${a === randevuSekmesi}">${ad} (${l.length})</button>`).join('')}</div>
      <div class="kart tablo-kap"><table><thead><tr><th>Zaman</th><th>Danışan</th><th>Astrolog</th><th>Hizmet</th><th>Ücret</th><th>Durum</th><th></th></tr></thead><tbody>
      ${SEKME[randevuSekmesi][1].map((r) => `<tr class="tik" data-id="${kacis(r.id)}"><td><b>${zaman(r.baslangic)}</b></td><td>${kacis(r.danisan_ad)}</td><td>${kacis(r.astrolog_ad)}</td><td>${HIZMET[r.tur].ad}, ${r.sure} dk</td><td>${para(r.tutar)}</td><td>${randevuRozeti(r)}</td><td style="text-align:right"><a href="#randevu/${kacis(r.id)}">Aç</a></td></tr>`).join('') || '<tr><td class="etk" colspan="7">Bu bölümde randevu yok.</td></tr>'}
      </tbody></table></div>`;
    $$('[data-sekme]').forEach((d) => d.addEventListener('click', () => { randevuSekmesi = d.dataset.sekme!; ciz(); }));
    $$('tr.tik').forEach((tr) => tr.addEventListener('click', () => (location.hash = `randevu/${tr.dataset.id}`)));
  };
  ciz();
}
type RandevuDetayi = RandevuSatiri & {
  danisan_email: string; astrolog_email: string; komisyon: number; iptal_saat: number; gec_iade: number; itiraz_gun: number; odeme_zaman: number | null; aktarim: number | null;
  aciklama: string; sorun: string; sorun_kim: string; surum: number; kayitlar: { zaman: number; kim: string; eylem: string }[]; katilim: { kim: string; giris: number; son: number }[];
};
async function randevuDetay(id: string) {
  const r = await api<RandevuDetayi>(`/api/randevu/${encodeURIComponent(id)}`), basladi = r.baslangic * 1000 <= Date.now(), degisir = !r.aktarim;
  const satir = (ad: string, icerik: string) => (icerik ? `<div><dt>${ad}</dt><dd>${icerik}</dd></div>` : ''), pay = kesinti(r.tutar, r.iade, r.komisyon);
  const dugme = (eylem: string, ad: string, tur = 'ikinci') => `<button class="btn ${tur}" data-eylem="${eylem}">${ad}</button>`;
  const gecmis = basladi && ['onaylandi', 'tamamlandi'].includes(r.durum);
  const islemler = [
    r.sorun_durum === 'acik' ? dugme('sorun_kapat', 'Sorunu iadesiz kapat') : '',
    degisir && gecmis && !r.iade ? dugme('danisan_gelmedi', 'Danışan gelmedi, iade yok') : '',
    degisir && gecmis ? dugme('astrolog_gelmedi', 'Astrolog gelmedi, tam iade') : '',
    degisir && r.odeme_zaman && r.durum !== 'onaylandi' && r.iade < r.tutar ? `<label for="r-yuzde">İade oranı (%)</label><input id="r-yuzde" type="number" min="1" max="100" value="100">${dugme('iade', 'Bu oranda iade et')}` : '',
    r.durum === 'onaylandi' && !basladi ? dugme('iptal', 'Randevuyu iptal et, tam iade', 'tehlike') : '',
  ].join('');
  ana().innerHTML = `<div class="ust"><div><a href="#randevular">Tüm randevular</a><h1>${kacis(r.danisan_ad)} ve ${kacis(r.astrolog_ad)}</h1><div class="etk" style="margin-top:8px">${randevuRozeti(r)} ${zaman(r.baslangic)}</div></div></div>
    <div class="basvuru-izgara"><div>
      ${r.sorun ? `<div class="kart"><h2>${r.sorun_kim === 'astrolog' ? 'Astroloğun' : 'Danışanın'} bildirdiği sorun</h2><p style="white-space:pre-line;margin:0">${kacis(r.sorun)}</p></div>` : ''}
      <div class="kart"><h2>Randevu</h2><dl class="bilgi-liste">${satir('Hizmet', `${HIZMET[r.tur].ad}, ${r.sure} dakika`)}${satir('Danışan', `${kacis(r.danisan_ad)} ${kacis(r.danisan_email)}`)}${satir('Astrolog', `${kacis(r.astrolog_ad)} ${kacis(r.astrolog_email)}`)}${r.baslangic * 1000 - 600_000 <= Date.now() && ['onaylandi', 'tamamlandi', 'gelmedi_danisan', 'gelmedi_astrolog'].includes(r.durum) ? satir('Odaya giriş', [['danisan', 'Danışan'], ['astrolog', 'Astrolog']].map(([k, ad]) => { const g = r.katilim.find((x) => x.kim === k); return `${ad}: ${g ? `${zaman(g.giris)}, son görülme ${zaman(g.son)}` : 'girmedi'}`; }).join('\n')) : ''}${satir('Son açıklama', kacis(r.aciklama))}</dl><p class="etk" style="margin-bottom:0">Doğum bilgilerini, danışanın notunu ve yazışmayı sen görmezsin; yalnızca danışan ile astroloğu görür.</p></div>
      <div class="kart"><h2>Ücret</h2><dl class="bilgi-liste">${satir('Ödeme', r.odeme_zaman ? `${para(r.tutar)}${r.deneme ? ' (deneme, para çekilmedi)' : ''}` : 'Henüz yapılmadı')}${satir('İade', r.iade ? para(r.iade) : '')}${r.odeme_zaman ? satir('Platform payı', `${para(pay)} (%${r.komisyon})`) + satir('Astroloğa kalan', para(r.tutar - r.iade - pay)) + satir('Aktarım', r.aktarim ? zaman(r.aktarim) : 'Yapılmadı') : ''}${satir('İptal kuralı', `${r.iptal_saat} saat öncesine kadar tam iade, sonra %${r.gec_iade}`)}</dl></div>
    </div><div>
      ${islemler ? `<div class="kart"><h2>İşlem</h2><label for="r-mesaj" style="margin-top:0">Açıklama</label><textarea id="r-mesaj" maxlength="1000" placeholder="Zorunlu. Danışan ve astrolog görür."></textarea><div class="islemler">${islemler}</div></div>` : ''}
      <div class="kart"><h2>Geçmiş</h2><ul class="liste">${r.kayitlar.map((x) => `<li><span>${kacis(x.eylem)}</span><span class="etk" style="margin-left:auto">${zaman(x.zaman)}</span></li>`).join('') || '<li class="etk">Kayıt yok</li>'}</ul></div>
    </div></div>`;
  $$<HTMLButtonElement>('[data-eylem]', ana()).forEach((d) => d.addEventListener('click', async () => {
    if (!confirm(`${d.textContent}: onaylıyor musun?`)) return;
    d.disabled = true;
    try {
      await api(`/api/randevu/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ eylem: d.dataset.eylem, surum: r.surum, mesaj: $<HTMLTextAreaElement>('#r-mesaj').value, yuzde: Number($<HTMLInputElement>('#r-yuzde')?.value) }) });
      bildir('Kaydedildi.'); await randevuDetay(id); randevulariAl().catch(() => {});
    } catch (err) { bildir((err as Error).message, true); d.disabled = false; }
  }));
}

// ---------- ödemeler ----------
type Hareket = { id: string; danisan_ad: string; astrolog_ad: string; baslangic: number; durum: RandevuDurumu; tutar: number; iade: number; net: number; pay: number; aktarim: number | null; deneme: number };
async function havaleleriAl() {
  const v = await api<{ bagli: boolean; liste: HavaleSatiri[] }>('/api/havaleler'), n = kontrolBekleyen(v.liste).length + iadeBekleyen(v.liste).length, s = $('#odeme-sayac');
  s.textContent = String(n); s.hidden = !n;
  return v.liste;
}
const havaleAraclari = { ana, api, bildir, kacis, zaman, sayac: () => { havaleleriAl().catch(() => {}); } };
async function odemeler() {
  const havaleler = await havaleleriAl();
  const v = await api<{ bagli: boolean; ozet: { tahsilat: number; iade: number; platform: number; aktarilan: number; reklam: number; gercek: number }; astrologlar: { id: string; ad: string; hazir: number; hazirAdet: number; bekleyen: number; iban: string | null; ibanAd: string; ibanZaman: number; ibanOnceki: string }[]; hareketler: Hareket[] }>('/api/odemeler');
  if (!v.bagli) { ana().innerHTML = '<div class="ust"><h1>Ödemeler</h1></div><div class="kart">Veritabanı henüz bağlanmadı.</div>'; return; }
  const o = v.ozet;
  ana().innerHTML = `<div class="ust"><h1>Ödemeler</h1></div>
    <div class="bilgi"><div>Para bu siteden geçmez: danışan senin banka hesabına havale yapar, iadeyi ve astrolog payını sen bankandan gönderirsin. Buradaki düğmeler yalnızca kaydı günceller. <a href="#ayarlar">Hesap bilgini değiştir</a></div></div>
    <div class="tutarlar">${[['Alınan', o.tahsilat], ['İade edilen', o.iade], ['Platform payı', o.platform], ['Astrologlara aktarılan', o.aktarilan], ['Video reklamları', o.reklam]].map(([a, t]) => `<div class="kart"><span class="etk">${a}</span><b>${para(t as number)}</b></div>`).join('')}</div>
    ${havaleKutusu(havaleler, havaleAraclari)}
    <div class="kart tablo-kap" style="margin-bottom:16px"><h2>Astrologlara ödenecek</h2><table><thead><tr><th>Astrolog ve hesabı</th><th>Ödenmeye hazır</th><th>Süresi dolmayan</th><th></th></tr></thead><tbody>
      ${v.astrologlar.map((a, i) => `<tr><td><b>${kacis(a.ad)}</b><br><span class="etk">${a.iban ? `${ibanYaz(kacis(a.iban))}<br>${kacis(a.ibanAd)}` : 'Henüz IBAN eklemedi'}</span>${a.iban && a.ibanOnceki ? `<br><b class="iban-uyari">IBAN ${zaman(a.ibanZaman)} tarihinde değişti (eskisi …${kacis(a.ibanOnceki.slice(-4))}). Göndermeden önce astrologla doğrula.</b>` : ''}</td><td>${para(a.hazir)}${a.hazirAdet ? ` <span class="etk">(${a.hazirAdet} randevu)</span>` : ''}</td><td>${para(a.bekleyen)}</td><td style="text-align:right">${a.hazir && a.iban ? `<button class="btn ikinci" data-aktar="${i}">Gönderdim</button>` : ''}</td></tr>`).join('') || '<tr><td class="etk" colspan="4">Bekleyen ödeme yok.</td></tr>'}
      </tbody></table><p class="etk" style="margin-bottom:0">Görüşme bitip sorun bildirme süresi dolunca tutar ödenmeye hazır olur. Açık sorunu olan randevu bekletilir.</p></div>
    <div class="kart tablo-kap"><h2>Hareketler</h2><table><thead><tr><th>Randevu</th><th>Danışan</th><th>Astrolog</th><th>Ücret</th><th>İade</th><th>Platform</th><th>Astroloğa</th><th></th></tr></thead><tbody>
      ${v.hareketler.map((h) => `<tr class="tik" data-id="${kacis(h.id)}"><td>${zaman(h.baslangic)}<br><span class="etk">${RANDEVU_DURUM[h.durum]}</span></td><td>${kacis(h.danisan_ad)}</td><td>${kacis(h.astrolog_ad)}</td><td>${para(h.tutar)}</td><td>${h.iade ? para(h.iade) : ''}</td><td>${para(h.pay)}</td><td>${para(h.net)}${h.aktarim ? '<br><span class="etk">aktarıldı</span>' : ''}</td><td style="text-align:right"><a href="#randevu/${kacis(h.id)}">Aç</a></td></tr>`).join('') || '<tr><td class="etk" colspan="8">Henüz ödeme yok.</td></tr>'}
      </tbody></table></div>`;
  $$('tr.tik').forEach((tr) => tr.addEventListener('click', () => (location.hash = tr.dataset.havale ? `havale/${tr.dataset.havale}` : `randevu/${tr.dataset.id}`)));
  $<HTMLInputElement>('#h-ara').addEventListener('input', (e) => { const q = (e.target as HTMLInputElement).value.trim().toLocaleLowerCase('tr'); $$('tr[data-ara]', (e.target as HTMLElement).closest('.kart')!).forEach((tr) => (tr.hidden = !tr.dataset.ara!.includes(q))); });
  $$<HTMLButtonElement>('[data-aktar]').forEach((d) => d.addEventListener('click', async () => {
    const a = v.astrologlar[Number(d.dataset.aktar)];
    if (!confirm(`${a.ad} için ${para(a.hazir)} gönderildi olarak işaretlensin mi? Bu düğme para göndermez, havaleyi bankandan yapmış olmalısın.`)) return;
    d.disabled = true;
    try { await api('/api/odemeler', { method: 'POST', body: JSON.stringify({ astrolog: a.id, toplam: a.hazir, iban: a.iban }) }); bildir('İşaretlendi.'); await odemeler(); } catch (err) { bildir((err as Error).message, true); d.disabled = false; }
  }));
}

// ---------- video reklamları ----------
type ReklamSatiri = { id: string; ad: string; video: string; site: string; baglantilar: Record<string, string>; durum: ReklamDurumu; tutar: number; gun: number; odeme_zaman: number; deneme: number; iade: number; baslangic: number | null; bitis: number | null; mesaj: string; surum: number };
async function reklamlariAl() {
  const v = await api<{ bagli: boolean; acik: boolean; enCok: number; liste: ReklamSatiri[] }>('/api/reklamlar');
  const n = v.liste.filter((r) => r.durum === 'incelemede').length, s = $('#reklam-sayac');
  s.textContent = String(n); s.hidden = !n;
  return v;
}
async function reklamListe() {
  const v = await reklamlariAl();
  if (!v.bagli) { ana().innerHTML = '<div class="ust"><h1>Video reklamları</h1></div><div class="kart">Veritabanı henüz bağlanmadı.</div>'; return; }
  const bekleyen = v.liste.filter((r) => r.durum === 'incelemede'), yayin = v.liste.filter((r) => r.durum === 'yayinda'), eski = v.liste.filter((r) => !['incelemede', 'yayinda'].includes(r.durum));
  const bag = (u: string) => (/^https?:\/\//.test(u) ? `<a href="${kacis(u)}" target="_blank" rel="noopener noreferrer">${kacis(u)}</a>` : '');
  const kart = (r: ReklamSatiri) => `<div class="kart reklam" data-id="${kacis(r.id)}"><video src="/api/belge/${kacis(r.video)}" controls playsinline preload="metadata"></video><div>
      <h2>${kacis(r.ad)}</h2><p class="etk">${para(r.tutar)}${r.deneme ? ' (deneme)' : ''}, ${r.durum === 'yayinda' ? `${zaman(r.bitis!)} tarihine kadar yayında` : `${r.gun} gün, ${zaman(r.odeme_zaman)} tarihinde gönderildi`}</p>
      <dl class="bilgi-liste">${[...Object.values(r.baglantilar), r.site].filter(Boolean).map((u) => `<dd>${bag(u)}</dd>`).join('') || '<dd class="etk">Bağlantı eklenmemiş</dd>'}</dl>
      <label for="n-${kacis(r.id)}">Astroloğa not</label><textarea id="n-${kacis(r.id)}" maxlength="1000" placeholder="${r.durum === 'yayinda' ? 'Kaldırırken' : 'Reddederken'} zorunlu"></textarea>
      ${r.durum === 'yayinda' ? `<label for="y-${kacis(r.id)}">İade oranı (%)</label><input id="y-${kacis(r.id)}" type="number" min="0" max="100" value="0">` : ''}
      <div class="islemler">${r.durum === 'yayinda' ? '<button class="btn tehlike" data-eylem="kaldir">Yayından kaldır</button>' : '<button class="btn ana" data-eylem="onayla">Onayla ve yayınla</button><button class="btn tehlike" data-eylem="reddet">Reddet, tam iade</button>'}</div></div></div>`;
  ana().innerHTML = `<div class="ust"><div><h1>Video reklamları</h1><div class="etk">Reklam alma ${v.acik ? 'açık' : 'kapalı'}, ana sayfada ${yayin.length} / ${v.enCok} yer dolu. <a href="#ayarlar">Ücreti ve süreyi değiştir</a></div></div></div>
    <h2>Onay bekleyen</h2>${bekleyen.length ? `<div class="reklam-izgara">${bekleyen.map(kart).join('')}</div>` : '<div class="kart etk">Bekleyen video yok.</div>'}
    <h2 style="margin-top:28px">Yayında</h2>${yayin.length ? `<div class="reklam-izgara">${yayin.map(kart).join('')}</div>` : '<div class="kart etk">Yayında video yok.</div>'}
    ${eski.length ? `<h2 style="margin-top:28px">Önceki</h2><div class="kart tablo-kap"><table><thead><tr><th>Astrolog</th><th>Ödeme</th><th>Ücret</th><th>İade</th><th>Durum</th></tr></thead><tbody>${eski.map((r) => `<tr><td><b>${kacis(r.ad)}</b></td><td>${zaman(r.odeme_zaman)}</td><td>${para(r.tutar)}</td><td>${r.iade ? para(r.iade) : ''}</td><td>${REKLAM_DURUM[r.durum]}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  $$<HTMLButtonElement>('.reklam [data-eylem]', ana()).forEach((d) => d.addEventListener('click', async () => {
    const k = d.closest<HTMLElement>('.reklam')!, r = v.liste.find((x) => x.id === k.dataset.id)!;
    if (!confirm(`${r.ad}, ${d.textContent}: onaylıyor musun?`)) return;
    d.disabled = true;
    try { await api(`/api/reklam/${r.id}`, { method: 'POST', body: JSON.stringify({ eylem: d.dataset.eylem, surum: r.surum, mesaj: $<HTMLTextAreaElement>('textarea', k).value, yuzde: Number($<HTMLInputElement>('input', k)?.value) }) }); bildir('Kaydedildi.'); await reklamListe(); } catch (err) { bildir((err as Error).message, true); d.disabled = false; }
  }));
}

// ---------- danışan değerlendirmeleri ----------
type YorumSatiri = { id: string; danisan_ad: string; astrolog_ad: string; durum: RandevuDurumu; puan: number; metin: string; yanit: string; gizli: number; gizli_neden: string; zaman: number };
async function yorumListe() {
  const v = await api<{ bagli: boolean; liste: YorumSatiri[] }>('/api/yorumlar');
  ana().innerHTML = `<div class="ust"><div><h1>Değerlendirmeler</h1><div class="etk">Yalnızca görüşmesi tamamlanan danışan yazabilir. Yorumu değiştiremezsin; kurallara aykırıysa nedenini yazıp gizleyebilirsin.</div></div></div>
    ${v.liste.map((y) => `<div class="kart" style="margin-bottom:14px" data-id="${kacis(y.id)}"><h2>${kacis(y.astrolog_ad)}: ${yildizlar(y.puan)}</h2>
      <p class="etk">${kacis(y.danisan_ad)}, ${zaman(y.zaman)}. <a href="#randevu/${kacis(y.id)}">Randevuyu aç</a>${y.gizli ? `<br><b>Gizli:</b> ${kacis(y.gizli_neden)}` : y.durum !== 'tamamlandi' ? '<br>Randevu tamamlanmış sayılmadığı için sitede görünmüyor.' : ''}</p>
      ${y.metin ? `<p style="white-space:pre-line">${kacis(y.metin)}</p>` : ''}${y.yanit ? `<p style="white-space:pre-line"><b>Astroloğun yanıtı:</b> ${kacis(y.yanit)}</p>` : ''}
      ${y.gizli ? '<button class="btn ikinci" data-goster>Yeniden göster</button>' : `<label for="g-${kacis(y.id)}">Gizleme nedeni</label><div class="dugmeler"><input id="g-${kacis(y.id)}" maxlength="300" style="flex:1 1 240px"><button class="btn tehlike" data-gizle>Gizle</button></div>`}</div>`).join('') || `<div class="kart etk">${v.bagli ? 'Henüz değerlendirme yok.' : 'Veritabanı henüz bağlanmadı.'}</div>`}`;
  $$<HTMLButtonElement>('[data-gizle],[data-goster]', ana()).forEach((d) => d.addEventListener('click', async () => {
    const k = d.closest<HTMLElement>('[data-id]')!, gizli = d.dataset.gizle !== undefined;
    d.disabled = true;
    try { await api('/api/yorumlar', { method: 'POST', body: JSON.stringify({ id: k.dataset.id, gizli, neden: $<HTMLInputElement>('input', k)?.value }) }); bildir('Kaydedildi.'); await yorumListe(); } catch (err) { bildir((err as Error).message, true); d.disabled = false; }
  }));
}

// ---------- kurallar ve ayarlar ----------
async function ayarlarSayfasi() {
  const v = await api<{ bagli: boolean; eposta: boolean; aktarma: boolean; uyelikAcik: boolean; basvuruAcik: boolean; randevuAcik: boolean; reklamAcik: boolean; kurallar: Kurallar; havale: HavaleAyari }>('/api/ayarlar');
  if (!v.bagli) { ana().innerHTML = '<div class="ust"><h1>Kurallar ve ayarlar</h1></div><div class="kart">Veritabanı henüz bağlanmadı.</div>'; return; }
  const k = v.kurallar;
  const alan = (ad: string, etiket: string, deger: unknown, ek = 'type="number" min="0"') => `<div><label for="k-${ad}">${etiket}</label><input id="k-${ad}" name="${ad}" value="${kacis(deger)}" ${ek} required></div>`;
  const kutu = (ad: string, etiket: string, not: string, acik: boolean) => `<label class="onay"><input type="checkbox" name="${ad}" ${acik ? 'checked' : ''}><span><b>${etiket}</b>${not ? `<br><span class="etk">${not}</span>` : ''}</span></label>`;
  const eksik = [METIN_SURUMU.endsWith('taslak') && 'Aydınlatma metni ve üyelik koşulları hâlâ taslak.', !v.eposta && 'E-posta gönderimi kurulmadı. Şifresini unutan üye yenileyemez, kimseye bildirim gitmez.'].filter(Boolean);
  ana().innerHTML = `<div class="ust"><h1>Kurallar ve ayarlar</h1></div>${eksik.length ? `<div class="bilgi"><div><b>Gerçek üyelere açmadan önce</b><br>${eksik.join('<br>')}</div></div>` : ''}
    <form id="ayar-form" style="display:grid;gap:16px;max-width:760px">
      <div class="kart"><h2>Üyelik</h2>${kutu('uyelikAcik', 'Üyelik açık', 'Kapalıyken yeni hesap açılamaz, var olan üyeler girebilir.', v.uyelikAcik)}${kutu('basvuruAcik', 'Astrolog başvuruları açık', 'Üyelik de açık olmalı.', v.basvuruAcik)}</div>
      <div class="kart"><h2>Randevu</h2>${kutu('randevuAcik', 'Randevu alma açık', `Ödeme havale iledir. ${v.aktarma ? 'Görüntülü görüşmede Cloudflare aktarma sunucusu bağlı.' : 'Görüntülü görüşme doğrudan bağlanır; bazı ağlarda görüntü kurulamayabilir, o zaman yazışma kullanılır.'}`, v.randevuAcik)}</div>
      <div class="kart"><h2>Havale hesabı</h2>${kutu('havaleDeneme', 'Deneme: örnek hesap göster', 'Açıkken üyeler gerçek IBAN’ı görmez ve para göndermemeleri yazılır. Kapatınca aşağıdaki hesap, yalnızca siparişi olan üyeye gösterilir.', v.havale.deneme)}
        <label for="k-iban">IBAN</label><input id="k-iban" name="iban" autocomplete="off" maxlength="40" value="${kacis(ibanYaz(v.havale.iban))}">
        <div class="satir2"><div><label for="k-alici">Alıcı adı soyadı</label><input id="k-alici" name="alici" autocomplete="off" maxlength="100" value="${kacis(v.havale.ad)}"></div><div><label for="k-banka">Banka</label><input id="k-banka" name="banka" maxlength="60" value="${kacis(v.havale.banka)}"></div>${alan('havaleSaat', 'Ödeme için süre (saat)', v.havale.saat, 'type="number" min="1" max="72"')}</div></div>
      <div class="kart"><h2>Video reklamları</h2>${kutu('reklamAcik', 'Reklam alma açık', 'Onaylı astrologlar ana sayfa için 1 dakikalık video gönderebilir. Komisyon kesilmez.', v.reklamAcik)}
        <div class="satir">${alan('reklamFiyat', 'Ücret (TL)', k.reklamFiyat)}${alan('reklamGun', 'Yayın süresi (gün)', k.reklamGun)}${alan('reklamEnCok', 'Aynı anda en çok video', k.reklamEnCok)}</div></div>
      <div class="kart"><h2>Hizmetler</h2>${HIZMET_TURLERI.map((t) => kutu(`t-${t}`, HIZMET[t].ad, '', k.acikHizmetler.includes(t))).join('')}
        ${alan('sureler', 'Süre seçenekleri (dakika, virgülle ayır)', k.sureler.join(', '), 'inputmode="numeric"')}<p class="etk">Astrolog her süre için ayrı fiyat yazar. Bir süreyi değiştirirsen astrologların yeni süreye fiyat vermesi gerekir.</p>
        <div class="satir2">${alan('fiyatMin', 'En düşük fiyat (TL)', k.fiyatMin)}${alan('fiyatMax', 'En yüksek fiyat (TL)', k.fiyatMax)}</div></div>
      <div class="kart"><h2>Komisyon ve iptal</h2><p class="etk" style="margin-top:-8px">Değişiklik yalnızca yeni randevulara uygulanır.</p><div class="satir2">${alan('komisyon', 'Platform payı (%)', k.komisyon)}${alan('iptalSaat', 'Ücretsiz iptal (saat)', k.iptalSaat)}${alan('gecIptalIade', 'Geç iptalde iade (%)', k.gecIptalIade)}${alan('itirazGun', 'Sorun bildirme süresi (gün)', k.itirazGun)}</div></div>
      <div><button class="btn ana">Ayarları kaydet</button></div></form>`;
  const f = $<HTMLFormElement>('#ayar-form');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(f), acik = d.has('uyelikAcik');
    if (acik && !v.uyelikAcik && !confirm(`Üyelik herkese açılsın mı?${eksik.length ? `\n\n${eksik.join('\n')}` : ''}`)) return;
    if (d.has('randevuAcik') && !v.randevuAcik && !confirm(`Randevu alma açılsın mı? ${d.has('havaleDeneme') ? 'Havale deneme açık, gerçek ödeme alınmaz.' : 'Üyeler gerçek havale yapacak.'}`)) return;
    if (v.havale.deneme && !d.has('havaleDeneme') && !confirm('Gerçek havale açılsın mı? Üyeler yazdığın IBAN’a para göndermeye başlar.')) return;
    await meşgul($<HTMLButtonElement>('button', f), async () => {
      try {
        await api('/api/ayarlar', { method: 'PUT', body: JSON.stringify({ uyelikAcik: acik, basvuruAcik: d.has('basvuruAcik'), randevuAcik: d.has('randevuAcik'), reklamAcik: d.has('reklamAcik'), havale: { iban: d.get('iban'), ad: d.get('alici'), banka: d.get('banka'), deneme: d.has('havaleDeneme'), saat: Number(d.get('havaleSaat')) }, kurallar: {
          ...Object.fromEntries(['komisyon', 'iptalSaat', 'gecIptalIade', 'itirazGun', 'reklamFiyat', 'reklamGun', 'reklamEnCok', 'fiyatMin', 'fiyatMax'].map((x) => [x, Number(d.get(x))])),
          sureler: String(d.get('sureler')).split(',').map((x) => x.trim()).filter(Boolean).map(Number), acikHizmetler: HIZMET_TURLERI.filter((t) => d.has(`t-${t}`)),
        } }) });
        v.uyelikAcik = acik; v.randevuAcik = d.has('randevuAcik'); bildir('Ayarlar kaydedildi.');
      } catch (err) { bildir((err as Error).message, true); }
    });
  });
}

// ---------- medya ----------
async function gorselGonder(f: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) throw new Error('Sadece PNG, JPG, WEBP veya GIF yüklenebilir.');
  const kucuk = await kucult(f);
  const uzanti = kucuk.type === 'image/jpeg' ? 'jpg' : kucuk.type.split('/')[1];
  const ad = `${kisaAd(f.name.replace(/\.[^.]+$/, '')) || 'gorsel'}-${Date.now().toString(36)}.${uzanti}`;
  const b64 = await new Promise<string>((ok, red) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = red; r.readAsDataURL(kucuk); });
  bildir('Görsel yükleniyor…');
  await yazB64(`${KLASOR.gorsel}/${ad}`, b64);
  return `/images/${ad}`;
}
// Büyük fotoğrafları 1600px genişliğe indirip JPEG'e çevirir (site hızlı kalsın)
async function kucult(f: File): Promise<Blob> {
  if (f.type === 'image/gif' || f.size < 400_000) return f;
  const bmp = await createImageBitmap(f); const o = Math.min(1, 1600 / bmp.width);
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * o); c.height = Math.round(bmp.height * o);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b || f), 'image/jpeg', 0.85));
}
async function medya() {
  const dosyalar = (await listele(KLASOR.gorsel)).filter((d) => /\.(png|jpe?g|webp|gif)$/i.test(d.ad)).reverse();
  ana().innerHTML = `<div class="ust"><h1>Medya</h1></div>
    <div class="surukle" id="medya-yukle" tabindex="0" style="margin-bottom:16px">Görselleri buraya sürükle ya da tıklayıp seç</div>
    <input type="file" id="medya-dosya" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden>
    <p class="etk">Yeni yüklenen görseller 1–2 dakika sonra sitede görünür. Görsel adresini kopyalayıp yazılarda kullanabilirsin.</p>
    <div class="gorsel-izgara">${dosyalar.map((d) => `<div class="kart"><img src="/images/${kacis(d.ad)}" alt="" loading="lazy">${kacis(d.ad)}<br><button class="btn ikinci" data-kopya="/images/${kacis(d.ad)}" style="margin-top:6px;min-height:32px;padding:4px 10px;font-size:12px">Adresi kopyala</button></div>`).join('') || '<p class="etk">Henüz görsel yok.</p>'}</div>`;
  const alan = $('#medya-yukle'); const sec = $<HTMLInputElement>('#medya-dosya');
  const yukle = async (fl: FileList | File[]) => { try { for (const f of fl) await gorselGonder(f); bildir('Yüklendi.'); medya(); } catch (err) { bildir((err as Error).message, true); } };
  alan.addEventListener('click', () => sec.click());
  alan.addEventListener('keydown', (e) => { if (e.key === 'Enter') sec.click(); });
  alan.addEventListener('dragover', (e) => { e.preventDefault(); alan.classList.add('uzerinde'); });
  alan.addEventListener('dragleave', () => alan.classList.remove('uzerinde'));
  alan.addEventListener('drop', (e) => { e.preventDefault(); alan.classList.remove('uzerinde'); if (e.dataTransfer?.files.length) yukle(e.dataTransfer.files); });
  sec.addEventListener('change', () => sec.files?.length && yukle(sec.files));
  $$<HTMLButtonElement>('[data-kopya]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.kopya!); bildir('Adres kopyalandı.'); } catch { bildir(b.dataset.kopya!); } }));
}

baslat();
