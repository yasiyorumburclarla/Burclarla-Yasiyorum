# Burçlarla Yaşıyorum – site

Astro 7 statik sitesi. Cloudflare Pages `main` dalından otomatik yayınlar (build: `npm run build`, çıktı: `dist`).

## Haftalık güncelleme (her pazartesi)
1. `src/content/haftalik/YYYY-MM-DD.md` oluştur (dosya adı haftanın pazartesisi). Şablon: en son haftanın dosyası.
2. Ön bilgi alanları: `baslik`, `baslangic`, `bitis`, `ozet` ve `burclar` altında 12 burcun (koc, boga, ikizler, yengec, aslan, basak, terazi, akrep, yay, oglak, kova, balik) her biri için `genel`, `ask`, `kariyer`, `saglik`, `sansliGun`, `puan` (1–5).
3. Gökyüzü olaylarını (Güneş/Ay burçları, retrolar, dolunay/yeni ay) güncel kaynaktan doğrula; uydurma tarih verme.
4. `npm run build` başarılı olmadan push etme.

## Blog
`src/content/blog/<kisa-ad>.md`: `baslik`, `aciklama`, `tarih`, `etiketler`, isteğe bağlı `taslak: true`. Türkçe, samimi dil.

## Kurallar
- `.env` ve gizli anahtarları asla commit etme.
- Yorumlar eğlence amaçlıdır; sağlık/finans tavsiyesi verme.

## Yönetim paneli (/admin)
- Arayüz: `src/pages/admin/index.astro`, `src/admin/admin.ts`, `src/admin/admin.css` (bağımlılık: `yaml`, `marked`).
- Sunucu: Cloudflare Pages Functions `functions/api/*` (giriş, dosya oku/yaz/sil, liste, durum). Panel içerikleri GitHub API ile doğrudan repoya commit eder.
- Cloudflare ortam değişkenleri (Secret): `ADMIN_PASSWORD`, `GITHUB_TOKEN` (yalnızca bu repo, Contents: Read and write). İsteğe bağlı: `ADMIN_EMAIL`, `SESSION_SECRET`, `GITHUB_REPO`, `GITHUB_BRANCH`.
- Panelin yazabildiği yollar `functions/_lib/ortak.ts` içindeki `IZINLI_YOLLAR` listesinde. Yeni bölüm eklerken oraya ve `admin.ts` içindeki `BOLUMLER`'e ekle.
- Yerel test: `.dev.vars` dosyası (commit etme) + `npx astro build && npx wrangler pages dev dist`.
- Panelin yapılacaklar listesi: `admin-veri/yapilacaklar.json`.
- Video planı (24 burç uyumu videosu): `admin-veri/video-plani.json`. `durum`: `sirada`, `ses`, `hazir`, `paylasildi`; `tarih` paylaşım günü ya da boş. Video üretilince `hazir` yap; `paylasildi` durumunu yalnızca kullanıcı işaretler. Kayıtlar `[CF-Pages-Skip]` ile siteyi yeniden yayınlatmaz.
- Panelin Instagram bölümü: `functions/api/instagram.ts` (sitedeki videolar + bağlantı durumu).

## Instagram videoları (ana sayfa)
- Bölüm: `src/components/Instagram.astro`. Sunucu: `functions/instagram/*` + `functions/_lib/instagram.ts` (herkese açık, `/api` girişinin dışında).
- Son 10 video saatte bir Instagram API'den alınır. Ayar yoksa bölüm yalnızca takip çağrısı gösterir.
- Cloudflare: Secret `INSTAGRAM_TOKEN` + KV bağlantısı `INSTAGRAM_KV`. Anahtar Meta uygulama panelindeki "Birleşik giriş ile API kurulumu" sayfasında üretilir (graph.facebook.com; graph.instagram.com bu anahtarı kabul etmez).

## Görünüm ve astrolog vitrini
- Tema: açık lila, mor ve altın; koyu/siyah zemin yok. Renkler `src/styles/global.css` ve `src/admin/admin.css` başındaki değişkenlerde. Yazı tipi: Red Hat Display (başlık) + Red Hat Text. İkon ve burç sembolleri: `src/data/ikonlar.ts` (`<Ikon ad="..." />`, `<Ikon burc="koc" />`); emoji kullanma.
- Astrologlar: `admin-veri/astrologlar.json`, görsel `public/images/astrologlar/<id>.jpg`. `goster: false` profili siteden kaldırır (panelde Astrologlar bölümü). `ornek: true` profiller etiketlidir, satın alınamaz; bunlara puan veya yorum yazma.

## İletişim bilgileri
- E-posta, şehir ve Instagram `src/site.config.ts` içinde; alt bilgi ve `/iletisim/` oradan okur. Alan adına ait e-posta alınınca yalnızca `eposta` değişir.

## Reklam bölümü (ana sayfa)
- `src/components/Reklamlar.astro` + `src/data/reklam.ts` (`reklamHtml`). Videolar `public/videolar/`. Örnek reklamı kaldırmak için `ORNEK_REKLAMLAR` listesini boşalt.
- Her kartta "Reklam" etiketi olur; gerçek olmayan kişiler ayrıca "Örnek profil" etiketi taşır ve bağlantıları kapalıdır.
