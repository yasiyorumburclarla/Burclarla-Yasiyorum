import { type Env, ayarlar, IZINLI_KLASORLER, gh, hata, json } from '../_lib/ortak';

// GET /api/liste?klasor=src/content/blog  -> [{ad, yol, sha, boyut}]
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const klasor = new URL(request.url).searchParams.get('klasor') || '';
  if (!IZINLI_KLASORLER.includes(klasor)) return hata('Bu klasöre erişim yok', 403);
  const r = await gh(env, `/contents/${klasor}?ref=${ayarlar(env).dal}`);
  if (r.status === 404) return json([]);
  if (r.status === 401) return hata('GitHub anahtarı geçersiz. Cloudflare > Settings > GITHUB_TOKEN değerini yenile.', 502);
  if (!r.ok) return hata(`GitHub hatası (${r.status})`, 502);
  const liste = (await r.json()) as { name: string; path: string; sha: string; size: number; type: string }[];
  return json(liste.filter((d) => d.type === 'file').map((d) => ({ ad: d.name, yol: d.path, sha: d.sha, boyut: d.size })));
};
