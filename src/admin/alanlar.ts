// Satılık reklam alanları: liste, ekleme, düzenleme. Sunucu: functions/api/{alanlar,alan/[id]}
import { BURCLAR } from '../data/burclar';
import { tl } from '../data/hizmetler';
import { MECRA_YER, mecraHtml, type MecraYeri } from '../data/mecra';
import { trTarih } from '../uye/randevu';
import { $, $$, ana, api, bagliDegil, bildir, gunYaz, kacis, kayitsiz, meşgul } from './ortak';

type Satir = { id: string; marka: string; yazi: string; adres: string; yer: MecraYeri; burc: string; gorsel: string; baslangic: number; bitis: number; ucret: number | null; taslak: number; gosterim: number; tiklama: number };
const al = () => api<{ bagli: boolean; simdi: number; liste: Satir[] }>('/api/alanlar');
const yerAdi = (m: Satir) => MECRA_YER[m.yer][0] + (m.burc ? `, ${BURCLAR.find((b) => b.slug === m.burc)?.ad}` : '');
const gorselYolu = (g: string) => (g ? `/vitrin/alan/gorsel/${g}` : '');

export async function alanListe() {
  const v = await al();
  if (!v.bagli) return bagliDegil('Reklam alanları');
  const durum = (m: Satir) => (m.taslak ? ['taslak', 'Taslak'] : m.bitis <= v.simdi ? ['v-sirada', 'Bitti'] : m.baslangic > v.simdi ? ['v-hazir', 'Sırada'] : ['yayinda', 'Yayında']);
  const satir = (m: Satir) => { const [s, d] = durum(m); return `<tr><td><b>${kacis(m.marka)}</b></td><td>${kacis(yerAdi(m))}</td><td>${gunYaz(m.baslangic)} – ${gunYaz(m.bitis - 1)}</td><td class="sayisal">${m.gosterim.toLocaleString('tr-TR')}</td><td class="sayisal">${m.tiklama.toLocaleString('tr-TR')}</td><td class="sayisal">${m.ucret === null ? '' : tl(m.ucret / 100)}</td><td><span class="rozet ${s}">${d}</span></td><td class="sayisal"><a href="#alan/${kacis(m.id)}">Düzenle</a></td></tr>`; };
  const acik = v.liste.filter((m) => m.taslak || m.bitis > v.simdi), biten = v.liste.filter((m) => !m.taslak && m.bitis <= v.simdi);
  const bos = (Object.keys(MECRA_YER) as MecraYeri[]).filter((y) => !v.liste.some((m) => m.yer === y && !m.burc && !m.taslak && m.baslangic <= v.simdi && m.bitis > v.simdi));
  const tablo = (l: Satir[]) => `<div class="kart tablo-kap"><table><thead><tr><th>Marka</th><th>Yer</th><th>Tarih</th><th class="sayisal">Gösterim</th><th class="sayisal">Tıklama</th><th class="sayisal">Ücret</th><th>Durum</th><th></th></tr></thead><tbody>${l.map(satir).join('')}</tbody></table></div>`;
  ana().innerHTML = `<div class="ust"><div><h1>Reklam alanları</h1><div class="etk">Boş alan sitede hiç görünmez. Süresi dolan reklam kendiliğinden kalkar.</div></div><a class="btn ana" href="#alan/yeni">+ Reklam ekle</a></div>
    ${acik.length ? tablo(acik) : '<div class="kart etk">Henüz reklam yok.</div>'}
    ${bos.length ? `<div class="kart" style="margin-top:16px"><h2>Şu an boş yerler</h2><ul class="liste">${bos.map((y) => `<li><span class="is-yazi"><b>${MECRA_YER[y][0]}</b><span class="etk">${MECRA_YER[y][1]}</span></span><a class="btn ikinci" href="#alan/yeni-${y}" aria-label="${MECRA_YER[y][0]} için reklam ekle">Ekle</a></li>`).join('')}</ul></div>` : ''}
    ${biten.length ? `<h2 style="margin-top:28px">Biten reklamlar</h2>${tablo(biten)}` : ''}`;
}

export async function alanDuzenle(id: string) {
  const v = await al();
  if (!v.bagli) return bagliDegil('Reklam alanları');
  const yeni = id.startsWith('yeni'), eski = v.liste.find((m) => m.id === id);
  if (!yeni && !eski) throw new Error('Reklam bulunamadı.');
  const bugun = trTarih(v.simdi);
  const m = eski ?? { marka: '', yazi: '', adres: '', yer: (id.split('-')[1] || 'ana') as MecraYeri, burc: '', gorsel: '', ucret: null, taslak: 1 };
  const bas = eski ? trTarih(eski.baslangic) : bugun, bit = eski ? trTarih(eski.bitis - 1) : trTarih(v.simdi + 29 * 86400);
  const sec = (deger: string, ad: string, secili: string) => `<option value="${deger}" ${deger === secili ? 'selected' : ''}>${ad}</option>`;
  ana().innerHTML = `<div class="ust"><div><h1>${yeni ? 'Yeni reklam' : kacis(m.marka)}</h1><a href="#alanlar">Reklam alanlarına dön</a></div>${eski ? '<button class="btn tehlike" id="a-sil">Sil</button>' : ''}</div>
    <div class="liste-detay"><form class="kart" id="a-form">
      <div class="satir2"><div><label for="a-yer">Yer</label><select id="a-yer" name="yer">${Object.entries(MECRA_YER).map(([k, [ad]]) => sec(k, ad, m.yer)).join('')}</select></div>
        <div id="a-burc-alan"><label for="a-burc">Burç</label><select id="a-burc" name="burc">${sec('', 'Bütün burçlar', m.burc)}${BURCLAR.map((b) => sec(b.slug, b.ad, m.burc)).join('')}</select></div></div>
      <div class="satir2"><div><label for="a-marka">Marka adı</label><input id="a-marka" name="marka" maxlength="60" required value="${kacis(m.marka)}"></div><div><label for="a-adres">Bağlantı</label><input id="a-adres" name="adres" type="url" placeholder="https://" maxlength="500" required value="${kacis(m.adres)}"></div></div>
      <label for="a-yazi">Kısa yazı</label><input id="a-yazi" name="yazi" maxlength="140" required value="${kacis(m.yazi)}">
      <label for="a-gorsel">Görsel (1200 × 800)</label><input id="a-gorsel" type="file" accept="image/png,image/jpeg,image/webp" ${eski ? '' : 'required'}>
      <div class="satir"><div><label for="a-bas">Başlangıç</label><input id="a-bas" name="baslangic" type="date" required value="${bas}"></div><div><label for="a-bit">Son gün</label><input id="a-bit" name="bitis" type="date" required value="${bit}"></div><div><label for="a-ucret">Ücret, TL (yalnızca sen görürsün)</label><input id="a-ucret" name="ucret" type="number" min="0" step="0.01" value="${m.ucret === null ? '' : m.ucret / 100}"></div></div>
      <div class="dugmeler" style="margin-top:20px"><button class="btn ana" value="yayin">${eski && !eski.taslak ? 'Değişikliği yayınla' : 'Yayına al'}</button><button class="btn ikinci" value="taslak">${eski && !eski.taslak ? 'Yayından al, taslak yap' : 'Taslak kaydet'}</button></div>
    </form><div class="kart"><h2>Sitede böyle görünecek</h2><div class="mecra" id="a-onizleme"></div></div></div>`;
  const f = $<HTMLFormElement>('#a-form'), dosya = $<HTMLInputElement>('#a-gorsel');
  let gorsel = gorselYolu(m.gorsel), b64 = '';
  const ciz = () => {
    const d = Object.fromEntries(new FormData(f)) as Record<string, string>;
    $('#a-burc-alan').hidden = d.yer !== 'burc';
    $('#a-onizleme').innerHTML = mecraHtml({ id: '', marka: d.marka || 'Marka adı', yazi: d.yazi || 'Kısa yazı', adres: '#', gorsel });
    $('#a-onizleme a').addEventListener('click', (e) => e.preventDefault());
  };
  ciz();
  f.addEventListener('input', () => { kayitsiz.var = true; ciz(); });
  dosya.addEventListener('change', async () => {
    const d = dosya.files?.[0];
    if (!d) return;
    try { gorsel = await kirp(d); b64 = gorsel.split(',')[1]; ciz(); } catch { dosya.value = ''; bildir('Görsel açılamadı. JPG, PNG ya da WebP seç.', true); }
  });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const dugme = (e as SubmitEvent).submitter as HTMLButtonElement;
    meşgul(dugme, async () => {
      try {
        await api(eski ? `/api/alan/${eski.id}` : '/api/alanlar', { method: eski ? 'PUT' : 'POST', body: JSON.stringify({ ...Object.fromEntries(new FormData(f)), gorsel: b64, taslak: dugme.value === 'taslak' }) });
        kayitsiz.var = false; bildir(dugme.value === 'taslak' ? 'Taslak kaydedildi.' : 'Kaydedildi. Bir dakika içinde sitede görünür.'); location.hash = 'alanlar';
      } catch (err) { bildir((err as Error).message, true); }
    });
  });
  $$<HTMLButtonElement>('#a-sil').forEach((d) => d.addEventListener('click', async () => {
    if (!confirm(`"${m.marka}" reklamı ve sayıları silinsin mi?`)) return;
    try { await api(`/api/alan/${eski!.id}`, { method: 'DELETE' }); kayitsiz.var = false; bildir('Reklam silindi.'); location.hash = 'alanlar'; } catch (err) { bildir((err as Error).message, true); }
  }));
}

// Görseli ortadan 3:2 oranında kırpar, en çok 1200 × 800 JPEG yapar.
async function kirp(d: File) {
  const b = await createImageBitmap(d), en = Math.min(b.width, b.height * 1.5), boy = en / 1.5, w = Math.min(1200, Math.round(en));
  const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w / 1.5);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(b, (b.width - en) / 2, (b.height - boy) / 2, en, boy, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.86);
}
