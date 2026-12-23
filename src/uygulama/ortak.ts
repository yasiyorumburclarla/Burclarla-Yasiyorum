// Telefon uygulaması: yükleme durumu ve arka plan betiğinin kaydı.
type YuklemeIstegi = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
declare global { interface Window { yuklemeIstegi?: YuklemeIstegi } interface Navigator { standalone?: boolean } }

export const uygulamada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export type Cihaz = 'iphone' | 'android' | 'bilgisayar';
export const cihaz = (): Cihaz => (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'bilgisayar');
// Instagram ve Facebook'un kendi tarayıcısından uygulama yüklenemez.
export const gomuluTarayici = () => /Instagram|FBAN|FBAV|FB_IAB/.test(navigator.userAgent);

export const betikKaydet = () => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); };

// Telefonun kendi yükleme penceresini açar. Açılamıyorsa null döner, o zaman anlatım gösterilir.
export async function yukle(): Promise<boolean | null> {
  const i = window.yuklemeIstegi;
  if (!i) return null;
  window.yuklemeIstegi = undefined; // bir kez kullanılabilir
  await i.prompt();
  return (await i.userChoice).outcome === 'accepted';
}

export const kayit = {
  al: (a: string) => { try { return localStorage.getItem(a); } catch { return null; } },
  yaz: (a: string, d: string) => { try { localStorage.setItem(a, d); } catch { /* gizli pencere */ } },
};
