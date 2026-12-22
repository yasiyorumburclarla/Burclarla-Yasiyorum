// Üye panelinde para: danışanın havale kartı ve astroloğun "Ödemelerim" sayfası.
import { $, ana, bildir, form as durumu, hataBildir, kacis, tarih } from './arayuz';
import { type HavaleBilgi, ibanYaz } from './havale';
import { api, formBagla } from './istemci';
import { para, trSaat, trTarih, zamanYaz } from './randevu';

const an = (t: number) => `${tarih(trTarih(t))} ${trSaat(t)}`;
const satir = (ad: string, deger: string, kopya?: string) => `<div class="satir-bilgi"><span class="etk">${ad}</span><span class="kopya"><b>${kacis(deger)}</b>${kopya ? `<button type="button" class="btn ikinci" data-kopya="${kacis(kopya)}" aria-label="${ad} kopyala">Kopyala</button>` : ''}</span></div>`;

// son: saatin ya da yerin ayrılı kaldığı an. Süre dolduysa yalnızca geç bildirim yapılabilir.
export function havaleKarti(h: HavaleBilgi | null | undefined, son: number, ayrili: boolean, ne: string) {
  if (!h) return '';
  if (h.durum === 'bekliyor' && h.bildirim) return `<div class="kart vurgu"><h2>Ödemen kontrol ediliyor</h2><p>${an(h.bildirim)} bildirdin. ${ayrili ? `Para hesabımızda görününce ${ne} kesinleşir.` : 'Ayrılan süre dolduğu için sana yeni bir saat önerebilir ya da paranı iade edebiliriz.'}</p>${satir('Sipariş kodu', h.kod)}${satir('Tutar', para(h.tutar))}</div>`;
  if (h.durum === 'gelmedi') return `<div class="kart uyari"><b>Ödemen hesabımızda bulunamadı.</b><p>Gönderdiysen dekontunla <a href="/iletisim/">bize yaz</a>. Sipariş kodun: <b>${kacis(h.kod)}</b></p></div>`;
  if (h.durum === 'iade') return `<div class="kart uyari"><b>${h.iade_gonderilen ? 'Ödemen iade edildi.' : 'Ödemen iade edilecek.'}</b><p>${para(h.tutar)}, paranın geldiği hesaba ${h.iade_gonderilen ? 'gönderildi' : 'gönderilecek'}.</p></div>`;
  if (h.durum !== 'bekliyor' || !h.hesap) return '';
  return `<div class="kart vurgu" id="havale"><h2>${ayrili ? 'Havale ile öde' : 'Ödemeyi yaptıysan bildir'}</h2>
    ${h.deneme ? '<p class="deneme-uyari"><b>Deneme: para gönderme.</b> Aşağıdaki hesap gerçek değildir. Devam etmek için yalnızca düğmeye bas.</p>' : ''}
    ${ayrili ? `<p>Sana ayrılan süre ${an(son)} dolar. Tutarı bu hesaba gönder, açıklamaya yalnızca sipariş kodunu yaz.</p>
    ${satir('IBAN', ibanYaz(h.hesap.iban), h.hesap.iban)}${satir('Alıcı', h.hesap.ad, h.hesap.ad)}${h.hesap.banka ? satir('Banka', h.hesap.banka) : ''}` : '<p>Süre doldu, yeni ödeme gönderme. Parayı daha önce gönderdiysen bize bildir.</p>'}
    ${satir('Tutar', para(h.tutar), ayrili ? String(h.tutar / 100) : '')}${satir('Açıklama (sipariş kodu)', h.kod, h.kod)}
    <div class="dugmeler" style="margin-top:16px"><button class="btn ana" id="odedim">Ödemeyi yaptım</button>${ayrili ? '<button class="btn ikinci" id="vazgec">Vazgeç</button>' : ''}</div></div>`;
}
export function havaleBagla(h: HavaleBilgi | null | undefined, bitince: (m: string) => Promise<void>, vazgec: () => Promise<void>) {
  document.querySelectorAll<HTMLButtonElement>('#havale [data-kopya]').forEach((d) => d.addEventListener('click', () => {
    navigator.clipboard.writeText(d.dataset.kopya!).then(() => bildir('Kopyalandı.'), () => bildir('Kopyalanamadı, elle seç.', true));
  }));
  const dugme = (s: string, is: () => Promise<void>) => $(s)?.addEventListener('click', async (e) => {
    const d = e.currentTarget as HTMLButtonElement; d.disabled = true;
    try { await is(); } catch (x) { hataBildir(x); d.disabled = false; }
  });
  dugme('#odedim', async () => { await api(`havale/${h!.id}`, 'POST', {}); await bitince('Bildirimin ulaştı, ödemeni kontrol ediyoruz.'); });
  dugme('#vazgec', vazgec);
}

type Kazanc = {
  hesap: { iban: string; ad: string } | null; ozet: { hazir: number; bekleyen: number; gonderilen: number };
  liste: { id: string; danisan_ad: string; baslangic: number; gun: number; tutar: number; iade: number; komisyon: number; deneme: number; aktarim: number | null; sorunlu: number; net: number; yaklasan: number; hazir: number }[];
};
export async function kazancSayfasi() {
  const v = await api<Kazanc>('kazanc'), o = v.ozet;
  const ne = (r: Kazanc['liste'][number]) => (r.aktarim ? `${tarih(trTarih(r.aktarim))} günü gönderildi` : r.sorunlu ? 'Sorun bildirimi sonuçlanınca' : r.hazir ? 'Gönderilmeye hazır' : r.yaklasan ? 'Görüşme yapılmadı' : `${tarih(trTarih(r.gun))} gününden sonra`);
  ana().innerHTML = `<div class="ust"><div><h1>Ödemelerim</h1><div class="etk">Danışan ücreti bize öder. Görüşmeden sonraki sorun bildirme süresi dolunca payın hesabına gönderilir.</div></div></div>
    <div class="tutarlar">${[['Bekleyen', o.bekleyen], ['Gönderilmeye hazır', o.hazir], ['Gönderilen', o.gonderilen]].map(([a, t]) => `<div class="kart"><span class="etk">${a}</span><b>${para(t as number)}</b></div>`).join('')}</div>
    <form class="kart ${v.hesap ? '' : 'uyari'}" id="iban-form"><h2>Paranın yatacağı hesap</h2>${v.hesap ? '' : '<p>Kazancının gönderilebilmesi için hesabını ekle.</p>'}
      <label for="b-iban">IBAN</label><input id="b-iban" name="iban" required autocomplete="off" maxlength="40" placeholder="TR" value="${kacis(ibanYaz(v.hesap?.iban || ''))}">
      <label for="b-ad">Hesap sahibinin adı soyadı</label><input id="b-ad" name="ad" required maxlength="100" value="${kacis(v.hesap?.ad)}"><p class="not">Bu bilgiyi yalnızca sen ve site yönetimi görür.</p>
      <button class="btn ana" style="margin-top:14px">Hesabı kaydet</button><div class="hata-metni" role="alert"></div></form>
    <div class="kart" style="margin-top:16px"><h2>Görüşmelerin</h2>${v.liste.map((r) => `<a class="randevu" href="#randevu/${kacis(r.id)}"><span><b>${zamanYaz(r.baslangic)}</b><br><span class="etk">${kacis(r.danisan_ad)}. Ücret ${para(r.tutar)}${r.iade ? `, iade ${para(r.iade)}` : ''}, komisyon %${r.komisyon} (${para(r.tutar - r.iade - r.net)})${r.deneme ? ', deneme' : ''}</span></span><span class="sag"><b>${para(r.net)}</b><br><span class="etk">${ne(r)}</span></span></a>`).join('') || '<p>Ödemesi alınmış görüşmen yok.</p>'}</div>`;
  formBagla($('#iban-form'), async (g) => {
    await api('kazanc', 'PUT', { iban: g.get('iban'), ad: g.get('ad') });
    durumu.degisti = false; bildir('Hesabın kaydedildi.'); await kazancSayfasi();
  });
}
