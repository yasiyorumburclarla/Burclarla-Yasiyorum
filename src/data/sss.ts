// Sitede görünen sorular (admin-veri/sss.json, panel: SSS ve metinler). Yalnızca derleme sırasında kullanılır.
import veri from '../../admin-veri/sss.json';
// Cloudflare önizlemelerinde (main dışındaki dallar) taslaklar da görünür; canlı site etkilenmez.
const dal = process.env.CF_PAGES_BRANCH;
export const SSS_ONIZLEME = !!dal && dal !== 'main';
// Hiçbir soru yayında değilse /sss/ sayfası, bağlantısı ve ana sayfa bölümü oluşmaz.
export const SSS = veri.liste.filter((s) => s.yayinda || SSS_ONIZLEME);
