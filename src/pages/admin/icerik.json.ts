import { getCollection } from 'astro:content';
// Panelin listeleri için yayınlanan sürümdeki başlıklar (taslaklar dahil).
export async function GET() {
  const blog = (await getCollection('blog')).map((y) => ({ id: y.id, baslik: y.data.baslik, tarih: y.data.tarih, taslak: y.data.taslak }));
  const haftalik = (await getCollection('haftalik')).map((h) => ({ id: h.id, baslik: h.data.baslik, taslak: h.data.taslak }));
  return new Response(JSON.stringify({ blog, haftalik }), { headers: { 'content-type': 'application/json' } });
}
