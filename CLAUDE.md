# Burçlarla Yaşıyorum – site

Astro 7 statik sitesi. Cloudflare Pages `main` dalından otomatik yayınlar (build: `npm run build`, çıktı: `dist`).

## Haftalık güncelleme (her pazartesi)
1. `src/content/haftalik/YYYY-MM-DD.md` oluştur (dosya adı haftanın pazartesisi). Şablon: en son haftanın dosyası.
2. Ön bilgi alanları: `baslik`, `baslangic`, `bitis`, `ozet` ve `burclar` altında 12 burcun (koc, boga, ikizler, yengec, aslan, basak, terazi, akrep, yay, oglak, kova, balik) her biri için `genel`, `ask`, `kariyer`, `saglik`, `sansliGun`, `puan` (1–5).
3. Gökyüzü olaylarını (Güneş/Ay burçları, retrolar, dolunay/yeni ay) güncel kaynaktan doğrula; uydurma tarih verme.
4. `npm run build` başarılı olmadan push etme.

## Blog
`src/content/blog/<kisa-ad>.md`: `baslik`, `aciklama`, `tarih`, `etiketler`, isteğe bağlı `taslak: true`. Türkçe, samimi dil.

## Meta başlık ve açıklama
- Her sayfaya kendine özgü `baslik` ve `aciklama` ver (`Ana.astro`). Başlık site adıyla en fazla 60, açıklama 70–160 karakter. `src/data/meta.ts` uzun başlıktan site adını atar, uzun açıklamayı 160'ta keser; yine de kısa yaz. Hizmet sayfalarınınki `hizmet-sayfalari.ts` içindeki `meta` alanında. Blog `aciklama` ve haftalık `ozet` de en fazla 160 karakter.

## Kurallar
- `.env` ve gizli anahtarları asla commit etme.
- Yorumlar eğlence amaçlıdır; sağlık/finans tavsiyesi verme.

## Yönetim paneli (/admin)
- Arayüz: `src/pages/admin/index.astro`, `src/admin/admin.ts`, `src/admin/admin.css` (bağımlılık: `yaml`, `marked`).
- Sunucu: Cloudflare Pages Functions `functions/api/*` (giriş, dosya oku/yaz/sil, liste, durum). Panel içerikleri GitHub API ile doğrudan repoya commit eder.
- Cloudflare ortam değişkenleri (Secret): `ADMIN_PASSWORD`, `GITHUB_TOKEN` (yalnızca bu repo, Contents: Read and write). İsteğe bağlı: `ADMIN_EMAIL`, `SESSION_SECRET`, `GITHUB_REPO`, `GITHUB_BRANCH`.
- Panelin yazabildiği yollar `functions/_lib/ortak.ts` içindeki `IZINLI_YOLLAR` listesinde. Yeni bölüm eklerken oraya ve `admin.ts` içindeki `BOLUMLER`'e ekle.
- Yerel test: `.dev.vars` dosyası (commit etme) + `npx astro build && npx wrangler pages dev dist`.
- Ortak panel yardımcıları `src/admin/ortak.ts`. Bölümler: `pazaryeri.ts` (genel bakış, sorunlar, danışanlar, astrolog sayfası), `raporlar.ts` (gelir, işlem geçmişi), `site-metinleri.ts` (SSS, duyuru şeridi, ana sayfa ve iletişim metinleri), `arama.ts`. Sunucu: `functions/api/{ozet,sorunlar,ara,uyeler,uye,astrolog,gelir,gecmis}`; ortak rapor sorguları `functions/_lib/rapor.ts`.
- Yeni veritabanı uçları `functions/api/_middleware.ts` içindeki `VERITABANLI` listesine eklenir. Panelin tabloları `sema.ts` içindeki `PANEL` listesinde ayrı numaralanır (`sema_panel`).
- Yönetici uçları doğum bilgisi, danışan notu ve yazışma döndürmez.
- Astroloğa özel komisyon `astrolog_ayar` tablosunda durur ve randevu alınırken `randevular.komisyon` alanına yazılır; eski randevular değişmez.
- Hesap silme kuralları `functions/_lib/hesap.ts` içinde; üye ve yönetici aynı kuralları kullanır.
- SSS: `admin-veri/sss.json`. Yalnızca `yayinda: true` sorular görünür; hiçbiri yayında değilse `/sss/` sayfası oluşmaz. Metni kullanıcı onaylamadan yayına alma. İlk altısı ana sayfada da görünür (`src/components/Sss.astro`). Cloudflare önizlemelerinde taslaklar da gösterilir.
- Panelin yapılacaklar listesi: `admin-veri/yapilacaklar.json`.
- Video planı (24 burç uyumu videosu): `admin-veri/video-plani.json`. `durum`: `sirada`, `ses`, `hazir`, `paylasildi`; `tarih` paylaşım günü ya da boş. Video üretilince `hazir` yap; `paylasildi` durumunu yalnızca kullanıcı işaretler. Kayıtlar `[CF-Pages-Skip]` ile siteyi yeniden yayınlatmaz.
- Panelin Instagram bölümü: `functions/api/instagram.ts` (sitedeki videolar + bağlantı durumu).

## Instagram videoları (ana sayfa)
- Bölüm: `src/components/Instagram.astro`. Sunucu: `functions/instagram/*` + `functions/_lib/instagram.ts` (herkese açık, `/api` girişinin dışında).
- Instagram bağlantısı çalışmazken yeni videolar `admin-veri/instagram-elle.json` ile eklenir (kapak: `public/images/instagram/<gönderi kodu>.jpg`). Bağlantı düzelince aynı gönderiler iki kez görünmez, dosya boşaltılabilir (`[]`).
- Son 10 video saatte bir Instagram API'den alınır. Ayar yoksa bölüm yalnızca takip çağrısı gösterir.
- Cloudflare: Secret `INSTAGRAM_TOKEN` + KV bağlantısı `INSTAGRAM_KV`. Anahtar Meta uygulama panelindeki "Birleşik giriş ile API kurulumu" sayfasında üretilir (graph.facebook.com; graph.instagram.com bu anahtarı kabul etmez).

## Görünüm ve astrolog vitrini
- Ana sayfa sırası (kullanıcı belirledi): giriş (burç çarkı), çark videosu, astrologlar, reklamlar, dört adım, SSS, Instagram, satılık reklam alanı, haftalık yorum, blog, "Astrolog musun?".
- Tema: açık lila, mor ve altın; koyu/siyah zemin yok. Renkler `src/styles/global.css` ve `src/admin/admin.css` başındaki değişkenlerde. Yazı tipi: Red Hat Display (başlık) + Red Hat Text. İkon ve burç sembolleri: `src/data/ikonlar.ts` (`<Ikon ad="..." />`, `<Ikon burc="koc" />`); emoji kullanma.
- Örnek astrologlar: `admin-veri/astrologlar.json`, görsel `public/images/astrologlar/<id>.jpg`. `goster: false` profili siteden kaldırır (panelde Astrologlar bölümü). `ornek: true` profiller etiketlidir, satın alınamaz; bunlara puan veya yorum yazma.

## Üyelik ve astrolog başvurusu
- Kişisel veri ve belgeler ASLA repoya yazılmaz. Veri Cloudflare D1'de (`DB`), dosyalar özel KV'de (`BELGELER`). İkisi de ücretsiz planda.
- Üye sunucusu `functions/uye/*`, herkese açık vitrin `functions/vitrin/*` ve `functions/astrologlar/[id].ts`, yönetici uçları `functions/api/{basvurular,basvuru,belge,ayarlar}`. Tablolar `functions/_lib/sema.ts` içinde, ilk istekte kendiliğinden kurulur; yayınlanmış adımı değiştirme, sona yeni adım ekle.
- Ortak kurallar ve doğrulama: `src/uye/ortak.ts`. Üye paneli: `src/pages/hesabim.astro` + `src/uye/hesabim.ts`.
- Şifre tarayıcıda türetilir (PBKDF2, 600.000 tur); sunucuya düz şifre gelmez. Türetmeyi değiştirmek var olan şifreleri bozar.
- Üyelik ve başvurular panelden açılır (Kurallar ve ayarlar), varsayılan kapalıdır. Hizmet türü, süre, fiyat aralığı ve komisyon da oradadır.
- İsteğe bağlı Secret: `RESEND_API_KEY` (doğrulama, şifre yenileme ve sonuç e-postaları; ücretsiz plan günde 100). Gönderen `bildirim@burclarlayasiyorum.com`, yanıtlar yönetici adresine gider. Anahtar girilince yeni üye, randevu almadan önce e-postasını doğrulamak zorundadır. Deneme: panel > Kurallar ve ayarlar > E-posta. Metinler (`/kvkk`, `/uyelik-kosullari`) değişince `METIN_SURUMU`'nu güncelle.
- Yerel test: `npx wrangler pages dev dist --d1 DB --kv BELGELER --kv INSTAGRAM_KV`.

## Randevular ve ödemeler
- Ortak kurallar: `src/uye/randevu.ts` (Türkiye saati, boş saat hesabı, iade). Sunucu: `functions/_lib/randevu.ts`, `functions/uye/{takvim,randevular,randevu/[id]}`, `functions/vitrin/musaitlik.ts`, `functions/api/{randevular,randevu/[id],odemeler}`. Randevu alma sayfası `/randevu/?astrolog=<ad>`.
- Bir randevu bir ödemedir; tutarlar kuruş. Komisyon ve iptal kuralı randevu anındaki hâliyle saklanır. Güncellemeler `surum` koşuluyla yapılır.
- Ödeme yalnızca havale/EFT. Randevu ve reklam için `havaleler` tablosunda bir sipariş açılır (`functions/_lib/havale.ts`, `src/uye/havale.ts`); üye "Ödemeyi yaptım" der (`functions/uye/havale/[id].ts`), yönetici bankada görünce onaylar (`functions/api/{havaleler,havale/[id]}`, `src/admin/havale.ts`). Randevu ancak o zaman kesinleşir. Süre dolduktan sonra gelen para için yeni saat seçilir ya da iade edilir.
- Yöneticinin IBAN'ı `ayarlar` tablosunda (panelden girilir); koda, repoya veya günlüğe ASLA yazma, yalnızca ödemesi beklenen siparişin sahibine gönder. Havale denemesi varsayılan açıktır: örnek hesap gösterilir, `deneme = 1`.
- Astrolog payı: görüşme bitip sorun bildirme süresi dolunca hazır olur. Astroloğun IBAN'ı `ibanlar` tablosunda, yalnızca kendisi (`functions/uye/kazanc.ts`, `src/uye/odemelerim.ts`) ve yönetici görür. Site para göndermez, yalnızca "gönderildi" kaydı tutar.
- Danışanın doğum bilgisi ve notu yönetici uçlarından dönmez, yalnızca randevunun astroloğuna gider.
- Randevu alma varsayılan kapalıdır (Kurallar ve ayarlar).
- Görüşme odası: `src/uye/oda.ts` + `functions/uye/oda/[id].ts`. Randevudan 10 dakika önce açılır, süre dolunca kapanır. Yazışma 3 saniyede bir yoklanır, sorun bildirme süresi dolunca silinir, yöneticiye hiçbir uçtan dönmez.
- Görüntülü görüşme: `src/uye/goruntu.ts`, `functions/uye/oda/sinyal/[id].ts`, `functions/_lib/goruntu.ts`. İki tarayıcı arasında doğrudan WebRTC; teklifi astrolog yapar, bağlantı notları `sinyaller` tablosu ve oda yoklamasıyla taşınır, görüşme bitince silinir. Kayıt yok. İsteğe bağlı Cloudflare TURN (zor ağlar için, ödeme kartı ister): Secret `TURN_KEY_ID` + `TURN_API_TOKEN`; yoksa yalnızca ücretsiz STUN kullanılır. Panelde Kurallar ve ayarlar > Randevu > "Görüntülü bağlantıyı dene" aktarmayı gerçekten dener (`functions/api/goruntu.ts`, `src/admin/goruntu-dene.ts`).

## Değerlendirmeler
- Tablo `yorumlar`, ortak SQL `functions/_lib/yorum.ts`. Tamamlanan randevunun danışanı 14 gün içinde bir kez 1–5 yıldız + yorum yazar; astrolog bir kez yanıtlar, silemez. Yönetici yalnızca gerekçeyle gizler (`functions/api/yorumlar.ts`).
- Deneme ödemeli görüşmenin yorumu profilde "deneme görüşmesi" etiketi taşır. Gerçek ödeme açılınca bunları puana katma. Örnek profillere puan ve yorum yazılmaz.

## Astrologların video reklamı
- Astrolog panelinden (`src/uye/reklamim.ts`, `functions/uye/reklam/*`) 1 dakikalık video + sosyal medya + web sitesi; tek ücret (1.500 TL), komisyon yok, ödeme havale ile. Yönetici onayı: `functions/api/{reklamlar,reklam/[id]}`. Yayındakiler: `GET /vitrin/reklamlar`. Ücret, süre ve yer sayısı panelden değişir; varsayılan kapalı.
- DİKKAT: Ticari Reklam Yönetmeliği md. 27/3 astrolog hizmet reklamını yasaklar. Hukuki görüş alınmadan gerçek reklam açma.

## Astrologlara web sitesi kampanyası
- Yalnızca astrologlar görür (kullanıcı kararı): herkese açık sayfalara, duyurulara ve danışan paneline ekleme. Sunucu danışana kampanyayı döndürmez (`astrologMu`, `functions/_lib/site-kampanyasi.ts`).
- Fiyat, son gün ve açık/kapalı panelden değişir (Web siteleri, `src/admin/siteler.ts`, `functions/api/site-talepleri.ts`); varsayılanlar `src/uye/site-kampanyasi.ts`: 2.500 TL, 31 Ocak 2027, 45 saniyelik video hediye. normal fiyat 5.000 TL. Kampanyanın adı son günün ayından gelir. Kampanya uzatılabilir: “Kampanya bitince 5.000 TL” yaz, “son şans” deme. Paket içeriği `PAKET` listesinde (alan adı, hosting ve SSL ilk yıl dahil).
- Astrolog tarafı `src/uye/sitem.ts` (kayıttan sonra bir kez açılan pencere, genel bakış kartı, `#site`), uç `functions/uye/site-talebi.ts`, tablo `site_talepleri`. Ödeme siteden alınmaz, yönetici arar.

## İletişim bilgileri
- E-posta, şehir ve Instagram `admin-veri/site-metinleri.json` içinde (panel: SSS ve metinler); `src/site.config.ts` oradan okur, alt bilgi ve `/iletisim/` oradan okur. Alan adına ait e-posta alınınca yalnızca `eposta` değişir.

## Reklam bölümü (ana sayfa)
- `src/components/Reklamlar.astro` + `src/data/reklam.ts` (`reklamHtml`). Videolar `public/videolar/`. Örnek reklamı kaldırmak için `ORNEK_REKLAMLAR` listesini boşalt. Gerçek reklamlar tarayıcıda `GET /vitrin/reklamlar` ucundan eklenir.
- Her kartta "Reklam" etiketi olur; gerçek olmayan kişiler ayrıca "Örnek profil" etiketi taşır ve bağlantıları kapalıdır.

## Tanıtım videoları
- `src/components/TanitimVideo.astro` (`ad="danisan"` ya da `"astrolog"`), dosyalar `public/videolar/{danisan,astrolog}.{mp4,jpg}` (720x900, 30 sn). Ana sayfada `#nasil` ve `#astrolog-ol`, ayrıca `/astrolog-basvurusu/`. Komisyon, süre veya ödeme kuralı değişirse videolar da yenilenmeli.
- Aynı bileşenle: `uygulama` (`/uygulama/` sayfasının altı) ve seslendirmeli reklam filmi `film-yatay` + `film-dikey` (ana sayfada astrologlardan önce; 640 pikselden dar ekranda dikey sürüm).
- `cark` (720x1280, 29 sn): burç uyum çarkı videosu, ana sayfada çarkın hemen altında. `sessiz` özelliğiyle ekrana gelince sessiz oynar, düğme sesli başlatır.

## Burç, uyum ve hizmet sayfaları
- Giriş çarkı: `src/components/UyumCarki.astro` (başlık ve açıklama panelden, `site-metinleri.json`). Stiller `src/styles/dolgun.css`.
- 12 burcun kalıcı metni `src/data/burc-bilgi.ts`; 78 ikilinin metni `src/data/uyum.ts` (anahtar her zaman zodyak sırasıyla, ör. `koc-aslan`); sayfalar `/burc-uyumu/<ikili>/`. Hizmet sayfaları `src/data/hizmet-sayfalari.ts`.
- `/astrologlar/?alan=<kategori>` ilgili uzmanlık filtresini açar.

## Satılık reklam alanları (marka görselleri)
- Astrologların video reklamından ayrıdır. Yerler `src/data/mecra.ts` (`MECRA_YER`: ana, burc, haftalik, blog), bileşen `src/components/Mecra.astro`. Yayında reklam yoksa alan hiç görünmez; yalnızca Cloudflare önizlemesinde örnek kart çıkar.
- Tablo `mecralar`, görsel KV `BELGELER` içinde `mecra:<kimlik>`. Sunucu: `functions/api/{alanlar,alan/[id]}`, `functions/vitrin/alan/*` (gösterim ve tıklama sayacı). Panel: `src/admin/alanlar.ts`. Aynı yerde aynı günlerde tek reklam; tek burca verilen reklam genelden önce gelir.
- Adres ve sınıf adlarında "reklam" kullanma: reklam engelleyiciler gizler. Kartta "Reklam" etiketi hep kalır. `/reklam-ver/` sayfasında fiyat yazmaz.

## Telefon uygulaması ve bildirimler
- Site telefona yüklenebilir (PWA): `public/manifest.webmanifest`, `public/sw.js`, simgeler `public/uygulama/`, `<head>` etiketleri `src/components/UygulamaBasi.astro`, alt menü `AltMenu.astro`, davet `YukleSeridi.astro`, stil `src/styles/uygulama.css`, tarayıcı kodu `src/uygulama/`. Sayfalar: `/uygulama/` (yükleme), `/burcum/` (seçim yalnızca telefonda durur), `/bildirimler/`, `/cevrimdisi/`.
- iPhone'da siteden tek dokunuşla yükleme yoktur. `/uygulama/#yukle` tam ekran anlatımı açar; ilk adım Safari sürümüne göre değişir (`iphoneYolu`, `src/uygulama/ortak.ts`). Yeni iOS çıkınca menü yerlerini güncel kaynaktan doğrula. Adım simgelerini düğme gibi gösterme, kullanıcılar basmaya çalışıyor.
- `sw.js` yalnızca `ACIK_SAYFA` listesindeki sayfaları saklar. Üyelik, ödeme, randevu, görüşme ve yönetim adreslerini ASLA bu listeye ekleme. Saklananları sıfırlamak için `SURUM`'u artır.
- Bildirim türleri `src/uygulama/bildirim-turleri.ts`; her biri ayrı izindir, `tanitim` kendiliğinden açılmaz. Gönderme `functions/_lib/itme.ts` (Web Push, aracı hizmet yok; anahtar çifti ilk kullanımda üretilip `ayarlar.vapid` içinde durur, silme ve hiçbir uçtan gizli kısmı döndürme). Üyeye bildirim için `uyeyeBildir`. Kilit ekranında görünebileceği için ad, mesaj içeriği ve doğum bilgisi yazma.
- İzinler `aboneler` tablosunda (`functions/bildirim/abone.ts`); çıkışta, şifre değişiminde ve dondurmada üyeyle bağı kesilir. Tablolar `sema.ts` içindeki `UYGULAMA` listesinde (`sema_uygulama`).
- Panelden duyuru: `src/admin/duyurular.ts`, `functions/api/duyurular.ts`, `functions/_lib/duyuru.ts` (15'er telefonluk parçalar). Kullanıcı istemeden duyuru gönderme.
- Hatırlatmalar `POST /bildirim/zaman` ile gider (1 saat ve 10 dakika kala). Bunu ayrı bir Cloudflare Worker beş dakikada bir çağırır: `isci/hatirlatma`. Pages kendi başına zamanlanmış iş çalıştıramaz.
