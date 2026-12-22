// Tanıtım videosunu yüklemeye hazırlar. Telefon videoları depolama sınırını (24 MB) aştığı için tarayıcıda yeniden kaydedilir.
import { VIDEO_EN_UZUN } from './ortak';

const OLDUGU_GIBI = 20 * 1024 * 1024;
const TUR = 'video/mp4;codecs=avc1.42E01F,mp4a.40.2'; // tüm telefon ve tarayıcılarda oynar

export async function videoHazirla(f: File, ilerleme: (yuzde: number) => void): Promise<Blob> {
  const adres = URL.createObjectURL(f), v = document.createElement('video');
  let ses: AudioContext | null = null;
  try {
    v.playsInline = true; v.preload = 'auto';
    // Ses, dosya seçiminin kullanıcı izniyle yalnızca kayda gider; hoparlöre verilmez.
    await new Promise<void>((ok, red) => { v.onloadeddata = () => ok(); v.onerror = () => red(new Error('Video açılamadı. MP4 olarak kaydedip tekrar dene.')); v.src = adres; });
    if (v.duration > VIDEO_EN_UZUN + 1.5) throw new Error('Video en fazla 1 dakika olabilir.');
    if (v.videoWidth >= v.videoHeight) throw new Error('Video dikey olmalı.');
    if (f.size <= OLDUGU_GIBI && f.type === 'video/mp4') return f;
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported(TUR)) throw new Error('Bu tarayıcı videoyu küçültemiyor. Chrome ile dene ya da 20 MB’tan küçük bir MP4 yükle.');
    const o = Math.min(1, 720 / v.videoWidth), c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * o / 2) * 2; c.height = Math.round(v.videoHeight * o / 2) * 2;
    const x = c.getContext('2d', { alpha: false })!, akis = c.captureStream(30);
    ses = new AudioContext(); await ses.resume();
    const cikis = ses.createMediaStreamDestination(); ses.createMediaElementSource(v).connect(cikis);
    cikis.stream.getAudioTracks().forEach((t) => akis.addTrack(t));
    const kayit = new MediaRecorder(akis, { mimeType: TUR, videoBitsPerSecond: 2_000_000, audioBitsPerSecond: 96_000 }), parcalar: Blob[] = [];
    kayit.ondataavailable = (e) => e.data.size && parcalar.push(e.data);
    const bitti = new Promise<void>((ok, red) => {
      kayit.onstop = () => ok(); kayit.onerror = () => red(new Error('Video hazırlanamadı.')); v.onended = () => kayit.stop();
      // Sekme arka plana alınırsa kareler durur ve kayıt bozulur.
      document.addEventListener('visibilitychange', () => { if (document.hidden && kayit.state === 'recording') { v.onended = null; v.pause(); kayit.stop(); red(new Error('Hazırlık yarıda kaldı. Bitene kadar bu sayfada kal ve tekrar dene.')); } }, { once: true });
    });
    const ciz = () => { x.drawImage(v, 0, 0, c.width, c.height); ilerleme(Math.round(v.currentTime / v.duration * 100)); if (kayit.state !== 'inactive') requestAnimationFrame(ciz); };
    kayit.start(1000); ciz();
    await v.play().catch(() => { kayit.stop(); throw new Error('Video oynatılamadı. Tekrar dene.'); });
    await bitti;
    return new Blob(parcalar, { type: 'video/mp4' });
  } finally { v.removeAttribute('src'); URL.revokeObjectURL(adres); ses?.close(); }
}
