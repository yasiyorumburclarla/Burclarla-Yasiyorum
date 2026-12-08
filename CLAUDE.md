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
