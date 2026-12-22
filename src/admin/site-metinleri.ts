// SSS, duyuru şeridi, ana sayfa başlığı ve iletişim bilgileri. Repodaki iki JSON dosyasını düzenler; site yeniden yayınlanınca görünür.
import { EPOSTA_KALIBI } from '../uye/ortak';
import { $, $$, ana, bildir, kacis, kayitsiz, meşgul, oku, yaz } from './ortak';

type Soru = { id: string; soru: string; bolum: string; yanit: string; yayinda: boolean };
type Metinler = { duyuru: { acik: boolean; metin: string; adres: string }; anasayfa: { baslik: string; aciklama: string }; iletisim: { eposta: string; sehir: string; instagram: string } };
const SSS_YOLU = 'admin-veri/sss.json', METIN_YOLU = 'admin-veri/site-metinleri.json';
const SEKMELER: [string, string][] = [['sss', 'Sık sorulan sorular'], ['duyuru', 'Duyuru şeridi'], ['anasayfa', 'Ana sayfa metinleri'], ['iletisim', 'İletişim bilgileri']];
const yerelAdres = (s: string) => /^(\/(?!\/)|https:\/\/)\S*$/.test(s);
let sekme = 'sss';

export async function siteMetinleri() {
  const [s, m] = await Promise.all([oku(SSS_YOLU), oku(METIN_YOLU)]);
  let sorular: Soru[] = JSON.parse(s.icerik).liste, metinler: Metinler = JSON.parse(m.icerik), sssSha = s.sha, metinSha = m.sha, secili: string | null = null; // 'yeni' ya da soru kimliği
  const vazgec = () => { if (kayitsiz.var && !confirm('Kaydedilmemiş değişiklikler var. Çıkılsın mı?')) return false; kayitsiz.var = false; return true; };
  const alan = (id: string, ad: string, deger: string, cok: number, tur = 'text', ek = '') => `<label for="m-${id}">${ad}</label><input id="m-${id}" type="${tur}" value="${kacis(deger)}" maxlength="${cok}" ${ek}>`;
  const deger = (id: string) => $<HTMLInputElement>(`#m-${id}`).value.trim();

  const sssKaydet = (dugme: HTMLButtonElement | null, yeni: Soru[], mesaj: string, sonra: string | null) => meşgul(dugme, async () => {
    try {
      sssSha = (await yaz(SSS_YOLU, JSON.stringify({ liste: yeni }, null, 2) + '\n', sssSha, `Panel: ${mesaj}`)).sha;
      sorular = yeni; secili = sonra; kayitsiz.var = false; ciz(); bildir('Kaydedildi. 1–2 dakika içinde siteye yansır.');
    } catch (e) { bildir((e as Error).message, true); }
  });
  const metinKaydet = (dugme: HTMLButtonElement, yeni: Partial<Metinler>, mesaj: string) => meşgul(dugme, async () => {
    try {
      const v = { ...metinler, ...yeni };
      metinSha = (await yaz(METIN_YOLU, JSON.stringify(v, null, 2) + '\n', metinSha, `Panel: ${mesaj}`)).sha;
      metinler = v; kayitsiz.var = false; bildir('Kaydedildi. 1–2 dakika içinde siteye yansır.');
    } catch (e) { bildir((e as Error).message, true); }
  });

  const BOLUM: Record<string, () => string> = {
    sss: () => {
      const q = secili === 'yeni' ? { id: '', soru: '', bolum: '', yanit: '', yayinda: false } : sorular.find((x) => x.id === secili), yayinda = sorular.filter((x) => x.yayinda).length;
      return `${yayinda ? '' : '<div class="bilgi"><div>Şu an yayında soru yok, bu yüzden sitede SSS sayfası görünmüyor. Bir soruyu yayına alınca sayfa ve alt menüdeki bağlantısı kendiliğinden açılır.</div></div>'}
        <div class="liste-detay ${secili ? 'secili' : ''}"><div class="kart"><ul class="liste">${sorular.map((x, i) => `<li class="soru ${x.id === secili ? 'aktif' : ''}"><button class="is-yazi" data-soru="${kacis(x.id)}"><b>${kacis(x.soru)}</b><span class="etk">${kacis(x.bolum)}</span></button><span class="rozet ${x.yayinda ? 'yayinda">Yayında' : 'taslak">Taslak'}</span><button class="btn ikinci yukari" data-yukari="${i}" ${i ? '' : 'disabled'} aria-label="${kacis(x.soru)} sorusunu yukarı taşı">↑</button></li>`).join('') || '<li class="etk">Henüz soru yok</li>'}</ul></div>
        <div>${q ? `<button class="btn ikinci geri" type="button">Listeye dön</button><form class="kart" id="m-form"><h2>${secili === 'yeni' ? 'Yeni soru' : 'Soruyu düzenle'}</h2>${alan('soru', 'Soru', q.soru, 160, 'text', 'required')}${alan('bolum', 'Bölüm', q.bolum, 60, 'text', 'required list="bolumler"')}<datalist id="bolumler">${[...new Set(sorular.map((x) => x.bolum))].map((b) => `<option value="${kacis(b)}">`).join('')}</datalist>
          <label for="m-yanit">Yanıt</label><textarea id="m-yanit" maxlength="2000" required style="min-height:170px">${kacis(q.yanit)}</textarea><label class="onay"><input type="checkbox" id="m-yayin" ${q.yayinda ? 'checked' : ''}><span><b>Sitede yayınla</b><br><span class="etk">Kapalıyken taslak olarak kalır.</span></span></label>
          <div class="dugmeler"><button class="btn ana">Kaydet</button>${secili === 'yeni' ? '' : '<button class="btn tehlike" type="button" id="m-sil">Sil</button>'}</div></form>` : '<div class="kart masaustu"><p class="etk" style="margin:0">Düzenlemek için listeden bir soru seç.</p></div>'}</div></div>`;
    },
    duyuru: () => `<form class="kart orta" id="m-form"><h2>Duyuru şeridi</h2><p class="etk" style="margin-top:-8px">Her sayfanın en üstünde görünen tek satırlık duyuru.</p>${alan('metin', 'Duyuru', metinler.duyuru.metin, 140)}${alan('adres', 'Bağlantı (isteğe bağlı)', metinler.duyuru.adres, 200, 'text', 'placeholder="/astrologlar/"')}
      <label class="onay"><input type="checkbox" id="m-acik" ${metinler.duyuru.acik ? 'checked' : ''}><span><b>Sitede göster</b></span></label><button class="btn ana">Kaydet</button></form>`,
    anasayfa: () => `<form class="kart orta" id="m-form"><h2>Ana sayfa metinleri</h2>${alan('baslik', 'Büyük başlık', metinler.anasayfa.baslik, 80, 'text', 'required')}<label for="m-aciklama">Açıklama</label><textarea id="m-aciklama" maxlength="300" required>${kacis(metinler.anasayfa.aciklama)}</textarea><button class="btn ana" style="margin-top:14px">Kaydet</button></form>`,
    iletisim: () => `<form class="kart orta" id="m-form"><h2>İletişim bilgileri</h2><p class="etk" style="margin-top:-8px">Sitenin altında ve İletişim sayfasında görünür. Yalnızca çalışan bir e-posta yaz.</p>${alan('eposta', 'E-posta', metinler.iletisim.eposta, 100, 'email', 'required')}${alan('sehir', 'Şehir', metinler.iletisim.sehir, 60)}${alan('instagram', 'Instagram adresi', metinler.iletisim.instagram, 200, 'url', 'required')}<button class="btn ana" style="margin-top:14px">Kaydet</button></form>`,
  };
  const ciz = () => {
    ana().innerHTML = `<div class="ust"><div><h1>SSS ve site metinleri</h1><div class="etk">Kaydettiğin değişiklik 1–2 dakika içinde siteye yansır.</div></div>${sekme === 'sss' ? '<button class="btn ana" id="yeni">+ Yeni soru</button>' : ''}</div>
      <div class="sekmeler">${SEKMELER.map(([a, ad]) => `<button data-sekme="${a}" class="${a === sekme ? 'aktif' : ''}" aria-pressed="${a === sekme}">${ad}</button>`).join('')}</div>${BOLUM[sekme]()}`;
    $$('[data-sekme]').forEach((d) => d.addEventListener('click', () => { if (vazgec()) { sekme = d.dataset.sekme!; secili = null; ciz(); } }));
    $('#yeni')?.addEventListener('click', () => { if (vazgec()) { secili = 'yeni'; ciz(); $('#m-soru').focus(); } });
    $$('[data-soru]').forEach((d) => d.addEventListener('click', () => { if (vazgec()) { secili = d.dataset.soru!; ciz(); } }));
    $('.geri')?.addEventListener('click', () => { if (vazgec()) { secili = null; ciz(); } });
    $$('[data-yukari]').forEach((d) => d.addEventListener('click', () => {
      if (!vazgec()) return;
      const i = Number(d.dataset.yukari), y = [...sorular]; [y[i - 1], y[i]] = [y[i], y[i - 1]];
      $$<HTMLButtonElement>('[data-yukari]').forEach((x) => { x.disabled = true; });
      sssKaydet(null, y, 'SSS sırası değişti', secili).then(() => { if (sorular !== y) ciz(); });
    }));
    $('#m-sil')?.addEventListener('click', (e) => { if (confirm('Bu soru silinsin mi?')) sssKaydet(e.currentTarget as HTMLButtonElement, sorular.filter((x) => x.id !== secili), 'SSS sorusu silindi', null); });
    const f = $<HTMLFormElement>('#m-form');
    f?.addEventListener('input', () => { kayitsiz.var = true; });
    f?.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = $<HTMLButtonElement>('.btn.ana', f);
      if (sekme === 'sss') {
        const yeni = secili === 'yeni', q: Soru = { id: yeni ? `s-${Date.now().toString(36)}` : secili!, soru: deger('soru'), bolum: deger('bolum'), yanit: deger('yanit'), yayinda: $<HTMLInputElement>('#m-yayin').checked };
        if (!q.soru || !q.bolum || !q.yanit) return bildir('Soru, bölüm ve yanıt boş olamaz', true);
        return void sssKaydet(d, yeni ? [...sorular, q] : sorular.map((x) => (x.id === q.id ? q : x)), yeni ? 'SSS sorusu eklendi' : 'SSS sorusu güncellendi', q.id);
      }
      if (sekme === 'duyuru') {
        const v = { acik: $<HTMLInputElement>('#m-acik').checked, metin: deger('metin'), adres: deger('adres') };
        if (v.acik && !v.metin) return bildir('Göstermek için duyuruyu yaz', true);
        if (v.adres && !yerelAdres(v.adres)) return bildir('Bağlantı / ya da https:// ile başlamalı', true);
        return void metinKaydet(d, { duyuru: v }, 'duyuru şeridi güncellendi');
      }
      if (sekme === 'anasayfa') return void metinKaydet(d, { anasayfa: { baslik: deger('baslik'), aciklama: deger('aciklama') } }, 'ana sayfa metinleri güncellendi');
      const v = { eposta: deger('eposta'), sehir: deger('sehir'), instagram: deger('instagram') };
      if (!EPOSTA_KALIBI.test(v.eposta)) return bildir('E-posta adresini kontrol et', true);
      if (!/^https:\/\/(www\.)?instagram\.com\/\S+$/.test(v.instagram)) return bildir('Instagram adresi https://www.instagram.com/ ile başlamalı', true);
      metinKaydet(d, { iletisim: v }, 'iletişim bilgileri güncellendi');
    });
  };
  ciz();
}
