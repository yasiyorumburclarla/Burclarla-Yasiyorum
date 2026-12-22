import ornekler from '../../../admin-veri/astrologlar.json';
import { type BasvuruAlanlari, basvuruEksikleri, type Durum, DURUMLAR, slugYap } from '../../../src/uye/ortak';
import { hata, json } from '../../_lib/ortak';
import { ayarlariOku, bagliMi, belgeleriAl, belgeSil, epostaGonder, govde, kayitYaz, simdi, type UyeEnv } from '../../_lib/uyelik';

type Satir = { id: string; uye_id: string; durum: Durum; alanlar: string; degisiklik: number; mesaj: string; ic_not: string; kontroller: string; gonderme: number | null; guncelleme: number; email: string; dogrulandi: number };
const oku = (env: UyeEnv, id: unknown) =>
  env.DB.prepare(`SELECT b.*, u.email, u.dogrulandi FROM basvurular b JOIN uyeler u ON u.id = b.uye_id WHERE b.id = ? AND b.durum <> 'taslak'`).bind(String(id)).first<Satir>();

export const onRequestGet: PagesFunction<UyeEnv> = async ({ env, params }) => {
  const b = bagliMi(env) ? await oku(env, params.id) : null;
  if (!b) return hata('Başvuru bulunamadı', 404);
  const [belgeler, kayit, profil] = await Promise.all([
    belgeleriAl(env, b.uye_id),
    env.DB.prepare('SELECT zaman, kim, eylem FROM kayitlar WHERE hedef = ? ORDER BY id DESC LIMIT 20').bind(b.uye_id).all(),
    env.DB.prepare('SELECT slug, goster FROM profiller WHERE uye_id = ?').bind(b.uye_id).first(),
  ]);
  const { alanlar, kontroller, uye_id, ...x } = b;
  return json({ ...x, alanlar: JSON.parse(alanlar), kontroller: JSON.parse(kontroller), belgeler: belgeler.filter((x) => x.tur !== 'reklam').map(({ uye_id, ...d }) => d), kayitlar: kayit.results, profil });
};

// Hangi durumdan hangi işlem yapılabilir
const GECIS: Record<string, { kimden: Durum[]; kime: Durum }> = {
  incele: { kimden: ['gonderildi'], kime: 'incelemede' },
  ek_belge: { kimden: ['gonderildi', 'incelemede'], kime: 'ek_belge' },
  onayla: { kimden: ['gonderildi', 'incelemede'], kime: 'onaylandi' },
  reddet: { kimden: ['gonderildi', 'incelemede', 'ek_belge'], kime: 'reddedildi' },
  yayinla: { kimden: ['onaylandi'], kime: 'onaylandi' }, // bekleyen profil değişikliğini yayına alır
  geri_cevir: { kimden: ['onaylandi'], kime: 'onaylandi' }, // bekleyen değişikliği yayına almaz
  gizle: { kimden: ['onaylandi'], kime: 'onaylandi' },
  goster: { kimden: ['onaylandi'], kime: 'onaylandi' },
  askiya: { kimden: ['onaylandi'], kime: 'askida' },
  askidan: { kimden: ['askida'], kime: 'onaylandi' },
};
const HABER: Record<string, [string, string]> = {
  ek_belge: ['Başvurun için ek belge gerekiyor', 'Başvurunu inceledik, tamamlamamız için ek bilgi ya da belge gerekiyor.'],
  onayla: ['Astrolog başvurun onaylandı', 'Başvurun onaylandı ve profilin vitrine eklendi. Aramıza hoş geldin!'],
  reddet: ['Astrolog başvurunun sonucu', 'Başvurunu inceledik. Bu kez olumlu sonuçlanmadı.'],
  yayinla: ['Profil değişikliğin yayında', 'Gönderdiğin profil değişikliği onaylandı ve yayına alındı.'],
  geri_cevir: ['Profil değişikliğin yayına alınmadı', 'Gönderdiğin profil değişikliği yayına alınmadı. Yayındaki profilin aynı kaldı.'],
  askiya: ['Astrolog profilin askıya alındı', 'Profilin geçici olarak vitrinden kaldırıldı.'],
  askidan: ['Astrolog profilin yeniden açıldı', 'Profilin tekrar vitrinde.'],
};

async function slugBul(env: UyeEnv, ad: string, uyeId: string) {
  const kok = slugYap(ad) || 'astrolog', dolu = new Set(ornekler.liste.map((o) => o.id));
  for (let i = 1; i < 20; i++) {
    const s = i === 1 ? kok : `${kok}-${i}`;
    if (!dolu.has(s) && !(await env.DB.prepare('SELECT 1 FROM profiller WHERE slug = ? AND uye_id <> ?').bind(s, uyeId).first())) return s;
  }
  return `${kok}-${uyeId.slice(0, 8)}`;
}

// POST { eylem, mesaj?, icNot?, kontroller?, guncelleme }
export const onRequestPost: PagesFunction<UyeEnv, any, { kullanici?: string }> = async ({ request, env, params, data, waitUntil }) => {
  const b = bagliMi(env) ? await oku(env, params.id) : null;
  if (!b) return hata('Başvuru bulunamadı', 404);
  const g = await govde(request), mesaj = String(g.mesaj ?? '').trim().slice(0, 1000), icNot = String(g.icNot ?? b.ic_not).trim().slice(0, 2000);
  const k = { ...JSON.parse(b.kontroller), ...(g.kontroller || {}) };
  const kontroller = { kimlik: Boolean(k.kimlik), belge: Boolean(k.belge), yeterlilik: Boolean(k.yeterlilik) };
  if (g.guncelleme !== b.guncelleme) return hata('Başvuru bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  const t = Date.now(), DB = env.DB, kim = String(data.kullanici || 'yönetici');
  if (g.eylem === 'not') {
    await DB.prepare('UPDATE basvurular SET ic_not = ?, kontroller = ? WHERE id = ?').bind(icNot, JSON.stringify(kontroller), b.id).run();
    return json({ tamam: true });
  }
  const gecis = Object.hasOwn(GECIS, String(g.eylem)) ? GECIS[g.eylem] : null;
  if (!gecis || !gecis.kimden.includes(b.durum)) return hata(`Bu işlem "${DURUMLAR[b.durum]}" durumunda yapılamaz`, 409);
  if (['ek_belge', 'reddet', 'geri_cevir', 'askiya'].includes(g.eylem) && !mesaj) return hata('Astroloğa nedenini yaz');
  if (['yayinla', 'geri_cevir'].includes(g.eylem) && !b.degisiklik) return hata('Bekleyen değişiklik yok', 409);
  if (g.eylem === 'onayla' && !(kontroller.kimlik && kontroller.belge && kontroller.yeterlilik)) return hata('Onaylamadan önce üç kontrolü de tamamla');

  const isler: D1PreparedStatement[] = [];
  const silinecek: { id: string }[] = [];
  let alanlar = b.alanlar;
  if (g.eylem === 'onayla' || g.eylem === 'yayinla') {
    const a = JSON.parse(b.alanlar) as BasvuruAlanlari, belgeler = await belgeleriAl(env, b.uye_id);
    const eksik = basvuruEksikleri(a, belgeler, (await ayarlariOku(env)).kurallar);
    if (eksik.length) return hata(`Yayınlanamaz: ${eksik.join(' ')}`);
    const [foto, video] = ['foto', 'video'].map((tur) => {
      const hepsi = belgeler.filter((x) => x.tur === tur);
      silinecek.push(...hepsi.slice(0, -1));
      return hepsi[hepsi.length - 1];
    });
    isler.push(DB.prepare(`INSERT INTO profiller VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?12, ?13, 1, ?11) ON CONFLICT (uye_id) DO UPDATE SET
      ad = ?3, alan = ?4, kategori = ?5, etiketler = ?6, hakkinda = ?7, deneyim = ?8, hizmetler = ?9, foto = ?10, video = ?12, baglantilar = ?13${g.eylem === 'onayla' ? ', goster = 1' : ''}`)
      .bind(b.uye_id, await slugBul(env, a.gorunenAd, b.uye_id), a.gorunenAd, a.baslik, a.kategori, JSON.stringify(a.etiketler), a.hakkinda, a.deneyim, JSON.stringify(a.hizmetler), foto.id, simdi(), video?.id ?? null, JSON.stringify(a.baglantilar)));
  }
  if (g.eylem === 'geri_cevir') {
    // Çalışma kopyasını yayındaki profile döndür.
    const p = await DB.prepare('SELECT * FROM profiller WHERE uye_id = ?').bind(b.uye_id).first<any>();
    alanlar = JSON.stringify({ ...JSON.parse(b.alanlar), gorunenAd: p.ad, baslik: p.alan, kategori: p.kategori, etiketler: JSON.parse(p.etiketler), hakkinda: p.hakkinda, deneyim: p.deneyim, hizmetler: JSON.parse(p.hizmetler), baglantilar: JSON.parse(p.baglantilar) });
    silinecek.push(...(await belgeleriAl(env, b.uye_id)).filter((x) => ['foto', 'video'].includes(x.tur) && x.id !== p.foto && x.id !== p.video));
  }
  const goster = { gizle: 0, askiya: 0, goster: 1, askidan: 1 }[g.eylem as string];
  if (goster !== undefined) isler.push(DB.prepare('UPDATE profiller SET goster = ? WHERE uye_id = ?').bind(goster, b.uye_id));
  const degisiklik = ['onayla', 'yayinla', 'geri_cevir'].includes(g.eylem) ? 0 : b.degisiklik;
  // guncelleme koşulu: okuduktan sonra astrolog bir şey değiştirdiyse işlem durur.
  const r = await DB.prepare('UPDATE basvurular SET durum = ?, alanlar = ?, degisiklik = ?, mesaj = ?, ic_not = ?, kontroller = ?, guncelleme = ? WHERE id = ? AND guncelleme = ?')
    .bind(gecis.kime, alanlar, degisiklik, ['gizle', 'goster', 'incele'].includes(g.eylem) ? b.mesaj : mesaj, icNot, JSON.stringify(kontroller), t, b.id, b.guncelleme).run();
  if (!r.meta.changes) return hata('Başvuru bu arada değişti. Sayfayı yenileyip tekrar bak.', 409);
  const EYLEM: Record<string, string> = { incele: 'İncelemeye alındı', ek_belge: 'Ek belge istendi', onayla: 'Onaylandı', reddet: 'Reddedildi', yayinla: 'Değişiklik yayınlandı', geri_cevir: 'Değişiklik geri çevrildi', gizle: 'Vitrinden gizlendi', goster: 'Vitrine alındı', askiya: 'Askıya alındı', askidan: 'Askıdan çıkarıldı' };
  await DB.batch([...isler, kayitYaz(env, kim, EYLEM[g.eylem], b.uye_id)]);
  for (const s of silinecek) await belgeSil(env, s);
  const haber = HABER[g.eylem];
  if (haber) waitUntil(epostaGonder(env, b.email, haber[0], haber[1] + (mesaj ? `\n${mesaj}` : ''), { ad: 'Hesabımı aç', adres: `${new URL(request.url).origin}/hesabim/#basvuru` }));
  return json({ tamam: true });
};
