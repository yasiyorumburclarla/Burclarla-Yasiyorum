// D1 tabloları. İlk istekte kendiliğinden kurulur. Yeni sürüm eklerken var olan adımı değiştirme, listenin sonuna ekle.
const SURUMLER: string[][] = [[
  `CREATE TABLE IF NOT EXISTS uyeler (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, ad TEXT NOT NULL, tuz TEXT NOT NULL, sifre TEXT NOT NULL,
    dogrulandi INTEGER NOT NULL DEFAULT 0, rol TEXT NOT NULL, dogum_tarihi TEXT, dogum_saati TEXT, dogum_yeri TEXT,
    metin_surumu TEXT NOT NULL, olusturma INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS oturumlar (ozet TEXT PRIMARY KEY, uye_id TEXT NOT NULL, bitis INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS oturum_uye ON oturumlar (uye_id)`,
  `CREATE INDEX IF NOT EXISTS oturum_bitis ON oturumlar (bitis)`,
  `CREATE TABLE IF NOT EXISTS jetonlar (ozet TEXT PRIMARY KEY, uye_id TEXT NOT NULL, tur TEXT NOT NULL, bitis INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS jeton_uye ON jetonlar (uye_id)`,
  `CREATE TABLE IF NOT EXISTS denemeler (anahtar TEXT PRIMARY KEY, sayi INTEGER NOT NULL, bitis INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS basvurular (
    id TEXT PRIMARY KEY, uye_id TEXT NOT NULL UNIQUE, durum TEXT NOT NULL, alanlar TEXT NOT NULL,
    degisiklik INTEGER NOT NULL DEFAULT 0, mesaj TEXT NOT NULL DEFAULT '', ic_not TEXT NOT NULL DEFAULT '',
    kontroller TEXT NOT NULL DEFAULT '{}', beyan TEXT, gonderme INTEGER, guncelleme INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS basvuru_durum ON basvurular (durum, guncelleme)`,
  `CREATE TABLE IF NOT EXISTS belgeler (
    id TEXT PRIMARY KEY, uye_id TEXT NOT NULL, tur TEXT NOT NULL, ad TEXT NOT NULL, mime TEXT NOT NULL,
    boyut INTEGER NOT NULL, olusturma INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS belge_uye ON belgeler (uye_id)`,
  `CREATE TABLE IF NOT EXISTS profiller (
    uye_id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, ad TEXT NOT NULL, alan TEXT NOT NULL, kategori TEXT NOT NULL,
    etiketler TEXT NOT NULL, hakkinda TEXT NOT NULL, deneyim INTEGER, hizmetler TEXT NOT NULL, foto TEXT NOT NULL, video TEXT, baglantilar TEXT NOT NULL DEFAULT '{}',
    goster INTEGER NOT NULL DEFAULT 1, olusturma INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ayarlar (anahtar TEXT PRIMARY KEY, deger TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS kayitlar (id INTEGER PRIMARY KEY AUTOINCREMENT, zaman INTEGER NOT NULL, kim TEXT NOT NULL, eylem TEXT NOT NULL, hedef TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS kayit_hedef ON kayitlar (hedef)`,
], [
  `CREATE TABLE IF NOT EXISTS takvimler (uye_id TEXT PRIMARY KEY, alim INTEGER NOT NULL DEFAULT 1, saatler TEXT NOT NULL, kapali TEXT NOT NULL)`,
  // Bir randevu bir ödemedir. Tutarlar kuruş; komisyon ve iptal kuralı randevu alındığı andaki hâliyle saklanır.
  `CREATE TABLE IF NOT EXISTS randevular (
    id TEXT PRIMARY KEY, danisan_id TEXT NOT NULL, astrolog_id TEXT NOT NULL, danisan_ad TEXT NOT NULL, astrolog_ad TEXT NOT NULL,
    tur TEXT NOT NULL, sure INTEGER NOT NULL, baslangic INTEGER NOT NULL, bitis INTEGER NOT NULL, durum TEXT NOT NULL, konu TEXT NOT NULL DEFAULT '',
    tutma INTEGER NOT NULL, tutar INTEGER NOT NULL, komisyon INTEGER NOT NULL, iptal_saat INTEGER NOT NULL, gec_iade INTEGER NOT NULL, itiraz_gun INTEGER NOT NULL,
    odeme_zaman INTEGER, deneme INTEGER NOT NULL DEFAULT 1, iade INTEGER NOT NULL DEFAULT 0, aktarim INTEGER, aciklama TEXT NOT NULL DEFAULT '',
    sorun TEXT NOT NULL DEFAULT '', sorun_kim TEXT NOT NULL DEFAULT '', sorun_durum TEXT NOT NULL DEFAULT '', surum INTEGER NOT NULL DEFAULT 1, olusturma INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS randevu_astrolog ON randevular (astrolog_id, baslangic)`,
  `CREATE INDEX IF NOT EXISTS randevu_danisan ON randevular (danisan_id, baslangic)`,
  `CREATE INDEX IF NOT EXISTS randevu_durum ON randevular (durum, bitis)`,
], [
  `CREATE TABLE IF NOT EXISTS mesajlar (id INTEGER PRIMARY KEY AUTOINCREMENT, randevu_id TEXT NOT NULL, kim TEXT NOT NULL, metin TEXT NOT NULL, zaman INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS mesaj_randevu ON mesajlar (randevu_id, id)`,
  // Görüşme odasına kim, ne zaman girdi; son: en son ne zaman oradaydı
  `CREATE TABLE IF NOT EXISTS katilimlar (randevu_id TEXT NOT NULL, kim TEXT NOT NULL, giris INTEGER NOT NULL, son INTEGER NOT NULL, PRIMARY KEY (randevu_id, kim))`,
], [
  // Astroloğun ana sayfadaki ücretli tanıtım videosu. Tutarlar kuruş, komisyon yok.
  `CREATE TABLE IF NOT EXISTS reklamlar (
    id TEXT PRIMARY KEY, uye_id TEXT NOT NULL, ad TEXT NOT NULL, video TEXT NOT NULL, site TEXT NOT NULL DEFAULT '', baglantilar TEXT NOT NULL DEFAULT '{}', durum TEXT NOT NULL,
    tutma INTEGER NOT NULL, tutar INTEGER NOT NULL, gun INTEGER NOT NULL, odeme_zaman INTEGER, deneme INTEGER NOT NULL DEFAULT 1, iade INTEGER NOT NULL DEFAULT 0,
    baslangic INTEGER, bitis INTEGER, mesaj TEXT NOT NULL DEFAULT '', beyan TEXT NOT NULL, surum INTEGER NOT NULL DEFAULT 1, olusturma INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS reklam_durum ON reklamlar (durum, bitis)`,
  `CREATE INDEX IF NOT EXISTS reklam_uye ON reklamlar (uye_id, olusturma)`,
], [
  // Danışan değerlendirmesi: randevu başına bir tane. ad: herkese görünen kısaltılmış ad
  `CREATE TABLE IF NOT EXISTS yorumlar (
    randevu_id TEXT PRIMARY KEY, danisan_id TEXT NOT NULL, astrolog_id TEXT NOT NULL, ad TEXT NOT NULL, puan INTEGER NOT NULL, metin TEXT NOT NULL DEFAULT '', yanit TEXT NOT NULL DEFAULT '',
    gizli INTEGER NOT NULL DEFAULT 0, gizli_neden TEXT NOT NULL DEFAULT '', zaman INTEGER NOT NULL, yanit_zaman INTEGER)`,
  `CREATE INDEX IF NOT EXISTS yorum_astrolog ON yorumlar (astrolog_id, zaman)`,
  `CREATE INDEX IF NOT EXISTS yorum_danisan ON yorumlar (danisan_id)`,
  // Havale siparişi: her randevu ve reklam için bir tane. hedef: randevunun ya da reklamın kimliği
  `CREATE TABLE IF NOT EXISTS havaleler (
    id TEXT PRIMARY KEY, kod TEXT NOT NULL UNIQUE, tur TEXT NOT NULL, hedef TEXT NOT NULL UNIQUE, uye_id TEXT NOT NULL, ad TEXT NOT NULL, tutar INTEGER NOT NULL, durum TEXT NOT NULL,
    bildirim INTEGER, onay INTEGER, iade_gonderilen INTEGER NOT NULL DEFAULT 0, deneme INTEGER NOT NULL, olusturma INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS havale_durum ON havaleler (durum, olusturma)`,
  `CREATE INDEX IF NOT EXISTS havale_uye ON havaleler (uye_id)`,
  `CREATE TABLE IF NOT EXISTS ibanlar (uye_id TEXT PRIMARY KEY, iban TEXT NOT NULL, ad TEXT NOT NULL, zaman INTEGER NOT NULL, onceki TEXT NOT NULL DEFAULT '')`,
], [
  // Görüntülü görüşmede her tarafın son bağlantı notu. Görüşme bitince silinir.
  `CREATE TABLE IF NOT EXISTS sinyaller (randevu_id TEXT NOT NULL, kim TEXT NOT NULL, oturum TEXT NOT NULL, metin TEXT NOT NULL, surum INTEGER NOT NULL, PRIMARY KEY (randevu_id, kim))`,
], [
  // Astroloğun web sitesi kampanyası talebi, üye başına bir tane. fiyat TL, talep anındaki hâliyle saklanır.
  `CREATE TABLE IF NOT EXISTS site_talepleri (
    uye_id TEXT PRIMARY KEY, telefon TEXT NOT NULL, alan_adi TEXT NOT NULL, mesaj TEXT NOT NULL DEFAULT '', fiyat INTEGER NOT NULL, durum TEXT NOT NULL, olusturma INTEGER NOT NULL)`,
]];
// Yönetim panelinin tabloları. Ayrı numaralanır; böylece üyelik tarafıyla aynı anda geliştirilirken adımlar çakışmaz.
const PANEL: string[][] = [[
  // Yöneticinin astroloğa özel ayarları. komisyon boşsa genel oran geçerlidir.
  `CREATE TABLE IF NOT EXISTS astrolog_ayar (uye_id TEXT PRIMARY KEY, one_cikan INTEGER NOT NULL DEFAULT 0, randevu INTEGER NOT NULL DEFAULT 1, komisyon INTEGER)`,
  // Girişi kapatılan üyeler
  `CREATE TABLE IF NOT EXISTS dondurulan (uye_id TEXT PRIMARY KEY, neden TEXT NOT NULL, zaman INTEGER NOT NULL)`,
  // Sorun bildirimine karşı tarafın yanıtı
  `CREATE TABLE IF NOT EXISTS sorun_yanit (randevu_id TEXT PRIMARY KEY, metin TEXT NOT NULL, zaman INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS randevu_sorun ON randevular (sorun_durum)`,
], [
  // Satılık reklam alanları (marka görseli ve bağlantısı). burc boşsa bütün burç sayfaları. ucret kuruş, yalnızca yöneticinin notu.
  `CREATE TABLE IF NOT EXISTS mecralar (
    id TEXT PRIMARY KEY, marka TEXT NOT NULL, yazi TEXT NOT NULL, adres TEXT NOT NULL, yer TEXT NOT NULL, burc TEXT NOT NULL DEFAULT '', gorsel TEXT NOT NULL, baslangic INTEGER NOT NULL, bitis INTEGER NOT NULL,
    ucret INTEGER, taslak INTEGER NOT NULL DEFAULT 1, gosterim INTEGER NOT NULL DEFAULT 0, tiklama INTEGER NOT NULL DEFAULT 0, olusturma INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS mecra_yer ON mecralar (yer, burc, bitis)`,
]];
// Telefon uygulaması: bildirim izinleri ve gönderimler. Diğer listelerle çakışmasın diye ayrı numaralanır.
const UYGULAMA: string[][] = [[
  // Bir telefonun bildirim izni. adres ve anahtarlar tarayıcıdan gelir; uye_id üye girişi yoksa boştur. oturum: çıkışta bağı kesmek için
  `CREATE TABLE IF NOT EXISTS aboneler (
    no INTEGER PRIMARY KEY AUTOINCREMENT, adres TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, uye_id TEXT, oturum TEXT,
    randevu INTEGER NOT NULL, mesaj INTEGER NOT NULL, haftalik INTEGER NOT NULL, tanitim INTEGER NOT NULL, burc TEXT NOT NULL DEFAULT '', olusturma INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS abone_uye ON aboneler (uye_id)`,
  // Gönderilmiş randevu hatırlatmaları. Saat değişirse başlangıç da değiştiği için yeniden hatırlatılır.
  `CREATE TABLE IF NOT EXISTS hatirlatmalar (randevu_id TEXT NOT NULL, baslangic INTEGER NOT NULL, an TEXT NOT NULL, PRIMARY KEY (randevu_id, baslangic, an))`,
  // son: en son gönderilen abone no; bitis_no: gönderim başladığındaki son abone
  `CREATE TABLE IF NOT EXISTS duyurular (
    id TEXT PRIMARY KEY, tur TEXT NOT NULL, burc TEXT NOT NULL, baslik TEXT NOT NULL, metin TEXT NOT NULL, adres TEXT NOT NULL, durum TEXT NOT NULL,
    son INTEGER NOT NULL, bitis_no INTEGER NOT NULL, hedef INTEGER NOT NULL, giden INTEGER NOT NULL, olusturma INTEGER NOT NULL)`,
]];

let hazir: Promise<void> | null = null;
export function semaHazirla(db: D1Database) {
  hazir ||= kur(db).catch((e) => { hazir = null; throw e; });
  return hazir;
}
async function kur(db: D1Database) {
  const kayit = await db.prepare(`SELECT anahtar, deger FROM ayarlar WHERE anahtar IN ('sema', 'sema_panel', 'sema_uygulama')`).all<{ anahtar: string; deger: string }>().catch((e) => {
    if (/no such table/i.test(String(e))) return null;
    throw e;
  });
  const isler: D1PreparedStatement[] = [];
  for (const [anahtar, adimlar] of [['sema', SURUMLER], ['sema_panel', PANEL], ['sema_uygulama', UYGULAMA]] as const) {
    const su = Number(kayit?.results.find((x) => x.anahtar === anahtar)?.deger || 0);
    if (su >= adimlar.length) continue;
    isler.push(...adimlar.slice(su).flat().map((s) => db.prepare(s)), db.prepare('INSERT INTO ayarlar VALUES (?1, ?2) ON CONFLICT (anahtar) DO UPDATE SET deger = ?2').bind(anahtar, String(adimlar.length)));
  }
  if (isler.length) await db.batch(isler);
}
