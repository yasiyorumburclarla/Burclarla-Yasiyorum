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
]];

let hazir: Promise<void> | null = null;
export function semaHazirla(db: D1Database) {
  hazir ||= kur(db).catch((e) => { hazir = null; throw e; });
  return hazir;
}
async function kur(db: D1Database) {
  const surum = await db.prepare(`SELECT deger FROM ayarlar WHERE anahtar = 'sema'`).first<{ deger: string }>().catch((e) => {
    if (/no such table/i.test(String(e))) return null;
    throw e;
  });
  const su = Number(surum?.deger || 0);
  if (su >= SURUMLER.length) return;
  await db.batch([
    ...SURUMLER.slice(su).flat().map((s) => db.prepare(s)),
    db.prepare(`INSERT INTO ayarlar VALUES ('sema', ?1) ON CONFLICT (anahtar) DO UPDATE SET deger = ?1`).bind(String(SURUMLER.length)),
  ]);
}
