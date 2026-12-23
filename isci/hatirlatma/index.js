// Cloudflare Worker (ücretsiz plan): beş dakikada bir sitenin zamanlanmış işlerini çalıştırır.
// Siteden ayrı kurulur, çünkü Cloudflare Pages kendi başına zamanlanmış iş çalıştıramaz. Gizli anahtar gerektirmez.
export default {
  async scheduled(olay, env) {
    for (let i = 0; i < 40; i++) {
      const r = await fetch(`${env.SITE}/bildirim/zaman`, { method: 'POST' });
      if (!r.ok) throw new Error(`Site ${r.status} döndü`);
      if (!(await r.json()).devam) return;
    }
  },
};
