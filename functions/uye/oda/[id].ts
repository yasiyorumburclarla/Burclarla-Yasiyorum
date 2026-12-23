import { MESAJ_EN_UZUN } from '../../../src/uye/randevu';
import { uyeyeBildir } from '../../_lib/itme';
import { hata, json } from '../../_lib/ortak';
import { odaDurumu, type Randevu } from '../../_lib/randevu';
import { COK_DENEME, cokDeneme, govde, simdi, type UyeEnv, type UyeIslev } from '../../_lib/uyelik';

const oku = async (env: UyeEnv, id: unknown, uyeId: string) => {
  const r = await env.DB.prepare('SELECT * FROM randevular WHERE id = ?1 AND (danisan_id = ?2 OR astrolog_id = ?2)').bind(String(id), uyeId).first<Randevu>();
  return r && { r, ben: r.astrolog_id === uyeId ? 'astrolog' : 'danisan', oda: odaDurumu(r, simdi()) };
};
const KAPALI = () => hata('Görüşme odası şu an açık değil', 409);

// GET ?sonra=<son mesaj no>&sinyal=<son not no> -> yeni mesajlar ve karşı tarafın odada olup olmadığı. Oda açıkken birkaç saniyede bir çağrılır.
export const onRequestGet: UyeIslev = async ({ request, env, data, params }) => {
  const o = await oku(env, params.id, data.uye!.id);
  if (!o) return hata('Randevu bulunamadı', 404);
  const { r, ben, oda } = o, t = simdi();
  if (oda === 'kapali') return KAPALI();
  const q = new URL(request.url).searchParams, sonra = Number(q.get('sonra')) || 0, sinyalNo = Number(q.get('sinyal')) || 0;
  const [m, k, s] = await env.DB.batch<any>([
    env.DB.prepare('SELECT id, kim, metin, zaman FROM mesajlar WHERE randevu_id = ? AND id > ? ORDER BY id LIMIT 500').bind(r.id, sonra),
    env.DB.prepare('SELECT kim, son FROM katilimlar WHERE randevu_id = ?').bind(r.id),
    env.DB.prepare('SELECT kim, oturum, surum, CASE WHEN kim <> ?2 AND surum <> ?3 THEN metin END AS metin FROM sinyaller WHERE randevu_id = ?1').bind(r.id, ben, sinyalNo),
  ]);
  const not = oda === 'acik' ? s.results.find((x) => x.kim !== ben) : null;
  const benim = k.results.find((x) => x.kim === ben), karsi = k.results.find((x) => x.kim !== ben);
  // Ücretsiz yazma sınırını tüketmemek için "burada" bilgisi 20 saniyede bir yazılır.
  if (oda === 'acik' && (!benim || t - benim.son >= 20))
    await env.DB.prepare('INSERT INTO katilimlar VALUES (?1, ?2, ?3, ?3) ON CONFLICT (randevu_id, kim) DO UPDATE SET son = ?3').bind(r.id, ben, t).run();
  return json({
    oda, simdi: t, ben, tur: r.tur, baslangic: r.baslangic, bitis: r.bitis, kisi: ben === 'astrolog' ? r.danisan_ad : r.astrolog_ad,
    karsi: !karsi ? 'gelmedi' : t - karsi.son <= 45 ? 'burada' : 'ayrildi',
    mesajlar: m.results.map(({ kim, ...x }) => ({ ...x, ben: kim === ben })),
    sinyal: not?.metin ? { no: not.surum, ...JSON.parse(not.metin) } : null, oturum: s.results.find((x) => x.kim === ben)?.oturum ?? null,
  });
};

// Karşı taraf odada değilse haber verir. Arka arkaya yazılanlar için iki dakikada en çok bir bildirim gider; mesajın içeriği yazılmaz.
async function mesajHaberi(env: UyeEnv, r: Randevu, ben: string, no: number) {
  const t = simdi(), engel = await env.DB.prepare(`SELECT 1 FROM katilimlar WHERE randevu_id = ?1 AND kim <> ?2 AND son > ?3
    UNION ALL SELECT 1 FROM mesajlar WHERE randevu_id = ?1 AND kim = ?2 AND id < ?4 AND zaman > ?5 LIMIT 1`).bind(r.id, ben, t - 45, no, t - 120).first();
  if (!engel) await uyeyeBildir(env, ben === 'astrolog' ? r.danisan_id : r.astrolog_id, 'mesaj', { baslik: 'Yeni mesajın var', metin: 'Görüşme odanda seni bekliyorlar.', adres: `/hesabim/#oda/${r.id}`, etiket: `mesaj-${r.id}` }, r.bitis - t);
}

// POST { metin } Yalnızca randevu saatinde yazılabilir.
export const onRequestPost: UyeIslev = async ({ request, env, data, params, waitUntil }) => {
  const o = await oku(env, params.id, data.uye!.id);
  if (!o) return hata('Randevu bulunamadı', 404);
  if (o.oda !== 'acik') return KAPALI();
  if (simdi() < o.r.baslangic) return hata('Yazışma randevu saatinde başlar', 409);
  const metin = String((await govde(request)).metin ?? '').trim();
  if (!metin) return hata('Mesaj boş');
  if (metin.length > MESAJ_EN_UZUN) return hata(`Mesaj en fazla ${MESAJ_EN_UZUN} karakter olabilir`);
  if (await cokDeneme(env, `mesaj:${data.uye!.id}`, 40, 60)) return COK_DENEME();
  const m = await env.DB.prepare('INSERT INTO mesajlar (randevu_id, kim, metin, zaman) VALUES (?, ?, ?, ?) RETURNING id, metin, zaman').bind(o.r.id, o.ben, metin, simdi()).first();
  waitUntil(mesajHaberi(env, o.r, o.ben, Number(m!.id)));
  return json({ ...m, ben: true }, 201);
};
