import { BELGE_EN_COK, BELGE_TURLERI, DUZENLENEBILIR, type Durum, enBuyuk, TEK_DOSYA } from '../../../src/uye/ortak';
import { hata, json } from '../../_lib/ortak';
import { reklamdaMi } from '../../_lib/reklam';
import { ayarlariOku, belgeleriAl, belgeSil, COK_DENEME, cokDeneme, simdi, turBul, type UyeIslev } from '../../_lib/uyelik';

// POST /uye/belge?tur=sertifika&ad=dosya.pdf  gövde: dosyanın kendisi
export const onRequestPost: UyeIslev = async ({ request, env, data }) => {
  const uyeId = data.uye!.id, p = new URL(request.url).searchParams;
  const tur = p.get('tur') || '', ad = (p.get('ad') || 'belge').replace(/[\x00-\x1f"\\/]/g, '').slice(0, 100) || 'belge';
  if (!Object.hasOwn(BELGE_TURLERI, tur)) return hata('Belge türü geçersiz');
  const sinir = enBuyuk(tur), buyuk = () => hata(`Dosya en fazla ${sinir / 1024 / 1024} MB olabilir`, 413);
  if (Number(request.headers.get('content-length')) > sinir) return buyuk();
  if (tur === 'reklam') {
    if (!(await ayarlariOku(env)).reklamAcik) return hata('Video reklamları şu an kapalı', 403);
    if (!(await env.DB.prepare('SELECT 1 FROM profiller WHERE uye_id = ? AND goster = 1').bind(uyeId).first())) return hata('Reklam vermek için profilinin onaylı ve vitrinde olması gerekir', 403);
  } else {
    const b = await env.DB.prepare('SELECT durum FROM basvurular WHERE uye_id = ?').bind(uyeId).first<{ durum: Durum }>();
    if (b && !DUZENLENEBILIR.includes(b.durum)) return hata('Başvurun incelenirken belge eklenemez', 409);
    if (!b && !(await ayarlariOku(env)).basvuruAcik) return hata('Astrolog başvuruları şu an kapalı', 403);
  }
  if (await cokDeneme(env, `belge:${uyeId}`, 30, 3600)) return COK_DENEME();
  const eskiler = await belgeleriAl(env, uyeId);
  if (!TEK_DOSYA.includes(tur) && eskiler.filter((x) => !TEK_DOSYA.includes(x.tur)).length >= BELGE_EN_COK) return hata(`En fazla ${BELGE_EN_COK} belge yükleyebilirsin`);
  const icerik = await request.arrayBuffer();
  if (!icerik.byteLength || icerik.byteLength > sinir) return buyuk();
  const mime = turBul(new Uint8Array(icerik, 0, Math.min(16, icerik.byteLength)));
  const uygun = mime && (tur === 'video' || tur === 'reklam' ? mime === 'video/mp4' : tur === 'foto' ? mime.startsWith('image/') : mime !== 'video/mp4');
  if (!uygun) return hata(tur === 'video' || tur === 'reklam' ? 'Video MP4 olmalı' : tur === 'foto' ? 'Fotoğraf JPG, PNG veya WEBP olmalı' : 'Belge PDF, JPG, PNG veya WEBP olmalı', 415);
  const id = crypto.randomUUID();
  await env.BELGELER.put(id, icerik);
  await env.DB.prepare('INSERT INTO belgeler VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, uyeId, tur, ad, mime, icerik.byteLength, simdi()).run();
  if (TEK_DOSYA.includes(tur)) {
    const yayinda = await env.DB.prepare('SELECT foto, video FROM profiller WHERE uye_id = ?').bind(uyeId).first<{ foto: string; video: string | null }>();
    for (const x of eskiler) if (x.tur === tur && x.id !== yayinda?.foto && x.id !== yayinda?.video && !(await reklamdaMi(env, x.id))) await belgeSil(env, x);
  }
  return json({ id, tur, ad, mime, boyut: icerik.byteLength }, 201);
};
