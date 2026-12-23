// Telefon uygulaması: yükleme durumu ve arka plan betiğinin kaydı.
type YuklemeIstegi = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
declare global { interface Window { yuklemeIstegi?: YuklemeIstegi } interface Navigator { standalone?: boolean } }

export const uygulamada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export type Cihaz = 'iphone' | 'android' | 'bilgisayar';
export const cihaz = (): Cihaz => (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'bilgisayar');
// Instagram, Facebook gibi uygulamaların kendi tarayıcısından uygulama yüklenemez. iPhone'da gerçek tarayıcılar kendini adıyla tanıtır.
export const gomuluTarayici = () => /Instagram|Barcelona|FBAN|FBAV|FB_IAB/.test(navigator.userAgent)
  || (cihaz() === 'iphone' && !uygulamada() && !/Version\/|CriOS|FxiOS|EdgiOS|GSA\//.test(navigator.userAgent));

// iPhone'da yüklemenin ilk düğmesi Safari sürümüne göre yer değiştirir (27: solda üç çizgi, 26: sağda üç nokta, öncesi: altta Paylaş).
// iOS sürümü 26'dan beri "iPhone OS" kısmında sabit kaldığı için "Version/" okunur.
export type IphoneYolu = 'gomulu' | 'safari27' | 'safari26' | 'safari18' | 'ipad' | 'chrome' | 'diger';
export const iphoneYolu = (): IphoneYolu => {
  const u = navigator.userAgent;
  if (gomuluTarayici()) return 'gomulu';
  if (/CriOS/.test(u)) return 'chrome';
  if (/FxiOS|EdgiOS|GSA\//.test(u)) return 'diger';
  if (!/iPhone|iPod/.test(u)) return 'ipad';
  const s = Number(/Version\/(\d+)/.exec(u)?.[1]);
  return s >= 27 ? 'safari27' : s === 26 ? 'safari26' : 'safari18';
};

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
