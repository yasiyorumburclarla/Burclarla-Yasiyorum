import { type Env, ayarlar, gh, json } from '../_lib/ortak';

// Son değişiklikler (genel bakış ekranı için)
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const r = await gh(env, `/commits?sha=${ayarlar(env).dal}&per_page=8`);
  if (!r.ok) return json({ commitler: [], githubHata: r.status });
  const c = (await r.json()) as { sha: string; commit: { message: string; author: { name: string; date: string } } }[];
  return json({
    commitler: c.map((x) => ({ sha: x.sha.slice(0, 7), mesaj: x.commit.message.split('\n')[0].replace('[CF-Pages-Skip] ', ''), kim: x.commit.author.name, tarih: x.commit.author.date })),
  });
};
