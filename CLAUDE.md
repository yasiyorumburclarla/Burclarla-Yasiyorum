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
