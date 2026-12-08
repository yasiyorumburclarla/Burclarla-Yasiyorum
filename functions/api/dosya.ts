import { type Env, ayarlar, b64ToUtf8, gh, hata, json, utf8ToB64, yolIzinliMi } from '../_lib/ortak';

const dal = (env: Env) => ayarlar(env).dal;

// GET /api/dosya?yol=...  -> { icerik, sha }
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const yol = new URL(request.url).searchParams.get('yol') || '';
  if (!yolIzinliMi(yol)) return hata('Bu dosyaya erişim yok', 403);
  const r = await gh(env, `/contents/${yol}?ref=${dal(env)}`);
  if (r.status === 404) return hata('Dosya bulunamadı', 404);
  if (!r.ok) return hata(`GitHub hatası (${r.status})`, 502);
  const d = (await r.json()) as { content: string; sha: string };
  return json({ icerik: b64ToUtf8(d.content), sha: d.sha });
};

// PUT /api/dosya  { yol, icerik? | base64?, sha?, mesaj? } -> { sha }
export const onRequestPut: PagesFunction<Env> = async ({ request, env, data }) => {
  const g = (await request.json().catch(() => null)) as { yol?: string; icerik?: string; base64?: string; sha?: string; mesaj?: string } | null;
  if (!g?.yol || !yolIzinliMi(g.yol)) return hata('Bu dosyaya yazma izni yok', 403);
  const icerik = g.base64 ?? (typeof g.icerik === 'string' ? utf8ToB64(g.icerik) : null);
  if (icerik === null) return hata('İçerik boş');
  if (icerik.length > 7_000_000) return hata('Dosya çok büyük (en fazla ~5 MB)');
  const r = await gh(env, `/contents/${g.yol}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: g.mesaj || `Panel: ${g.yol} güncellendi`,
      content: icerik,
      sha: g.sha || undefined,
      branch: dal(env),
      committer: { name: 'Burçlarla Yaşıyorum Panel', email: 'panel@burclarlayasiyorum.com' },
      author: { name: String(data.kullanici || 'panel'), email: 'panel@burclarlayasiyorum.com' },
    }),
  });
  if (r.status === 409 || r.status === 422) return hata('Dosya bu arada başka biri tarafından değişmiş. Sayfayı yenileyip tekrar dene.', 409);
  if (!r.ok) return hata(`GitHub hatası (${r.status})`, 502);
  const d = (await r.json()) as { content: { sha: string } };
  return json({ sha: d.content.sha });
};

// DELETE /api/dosya?yol=...&sha=...
export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const p = new URL(request.url).searchParams;
  const yol = p.get('yol') || '', sha = p.get('sha') || '';
  if (!yolIzinliMi(yol) || !sha) return hata('Bu dosya silinemez', 403);
  const r = await gh(env, `/contents/${yol}`, {
    method: 'DELETE',
    body: JSON.stringify({ message: `Panel: ${yol} silindi`, sha, branch: dal(env) }),
  });
  if (!r.ok) return hata(`GitHub hatası (${r.status})`, 502);
  return json({ tamam: true });
};
