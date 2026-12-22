// Onaylanmış astrologların herkese açık bilgileri. Buradan yalnızca vitrin alanları çıkar.
import { type BaglantiTuru, gecerliHizmetler, type Kurallar } from '../../src/uye/ortak';
import { puanlar } from './yorum';
import { ayarlariOku, bagliMi, semaHazirla, type UyeEnv } from './uyelik';

export type Profil = { uye_id: string; slug: string; ad: string; alan: string; kategori: string; etiketler: string; hakkinda: string; deneyim: number | null; hizmetler: string; foto: string; video: string | null; baglantilar: string; goster: number };
export const profilAc = (p: Profil, k: Kurallar) => ({
  id: p.slug, ad: p.ad, alan: p.alan, kategori: p.kategori, etiketler: JSON.parse(p.etiketler) as string[], hakkinda: p.hakkinda, deneyim: p.deneyim,
  hizmetler: gecerliHizmetler(JSON.parse(p.hizmetler), k), foto: `/vitrin/dosya/${p.foto}`, video: p.video && `/vitrin/dosya/${p.video}`, baglantilar: JSON.parse(p.baglantilar) as Partial<Record<BaglantiTuru, string>>,
});
export async function yayindakiler(env: UyeEnv) {
  if (!bagliMi(env)) return [];
  await semaHazirla(env.DB);
  const [{ kurallar }, r, puan] = await Promise.all([ayarlariOku(env), env.DB.prepare('SELECT p.* FROM profiller p LEFT JOIN astrolog_ayar a ON a.uye_id = p.uye_id WHERE p.goster = 1 ORDER BY COALESCE(a.one_cikan, 0) DESC, p.olusturma DESC LIMIT 60').all<Profil>(), puanlar(env)]);
  return r.results.map((p) => ({ ...profilAc(p, kurallar), puan: puan.get(p.uye_id) ?? null })).filter((p) => p.hizmetler.length);
}
