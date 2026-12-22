// Görüntülü görüşme: iki tarayıcı arasında doğrudan WebRTC bağlantısı.
// Teklifi hep astrolog yapar, danışan yanıtlar; bağlantı notları oda yoklamasıyla taşınır (functions/uye/oda/*).
import { IKON, svg } from '../data/ikonlar';
import { $, bildir, kacis } from './arayuz';
import { api } from './istemci';

export type Sinyal = { no: number; oturum: string; tip: 'hazir' | 'teklif' | 'cevap' | 'ayrildi'; hedef: string; sdp: string };
const BAGLANMA_SURESI = 45_000, ADAY_SURESI = 3000, EN_COK_DENEME = 5;
const EN_COK_HIZ = 1_500_000; // bit/sn. Mobil interneti ve aktarma kotasını yormaz.
const IZIN: Record<string, string> = {
  NotAllowedError: 'Kamera ve mikrofon izni verilmedi. Adres çubuğundaki simgeden izin verip yeniden dene.',
  NotFoundError: 'Mikrofon bulunamadı. Bir mikrofon bağlayıp yeniden dene.',
  NotReadableError: 'Kamera ya da mikrofonu başka bir uygulama kullanıyor. Onu kapatıp yeniden dene.',
};

async function kameraAc() {
  const ses = { echoCancellation: true, noiseSuppression: true };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: ses, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (e) {
    // Kamera yoksa ya da meşgulse sesle katılmayı dene.
    if ((e as Error).name === 'NotAllowedError') throw e;
    return navigator.mediaDevices.getUserMedia({ audio: ses });
  }
}

const hizSinirla = (p: RTCPeerConnection) => p.getSenders().filter((s) => s.track?.kind === 'video').forEach((s) => {
  const a = s.getParameters();
  if (!a.encodings?.length) return;
  a.encodings[0].maxBitrate = EN_COK_HIZ;
  s.setParameters(a).catch(() => {});
});

export function goruntuKur(kutu: HTMLElement, o: { yol: string; astrolog: boolean; kisi: string; basladi: () => boolean; yokla: () => void }) {
  let akis: MediaStream | null = null, pc: RTCPeerConnection | null = null, kanal: RTCDataChannel | null = null;
  let oturum = '', goruldu = false, karsi = '', sonNot: Sinyal | null = null, sunucular: RTCIceServer[] = [], deneme = 0, bekci = 0, bagli = false, aciliyor = false;
  const kisi = kacis(o.kisi);
  kutu.innerHTML = `<div class="sahne"><video id="uzak" autoplay playsinline aria-label="${kisi}" hidden></video><video id="yerel" autoplay playsinline muted aria-label="Senin görüntün" hidden></video><p id="g-durum" role="status"></p></div>
    <div class="kumanda"><button class="btn ana" id="g-katil" type="button">${svg(IKON.kamera)}Kamerayı aç ve katıl</button>
      <button class="btn ikinci" id="g-mik" type="button" hidden></button><button class="btn ikinci" id="g-kam" type="button" hidden></button>
      <button class="btn ikinci" id="g-tekrar" type="button" hidden>Yeniden bağlan</button><button class="btn tehlike" id="g-ayril" type="button" hidden>Ayrıl</button></div>`;
  const uzak = $<HTMLVideoElement>('#uzak', kutu), yerel = $<HTMLVideoElement>('#yerel', kutu), katil = $<HTMLButtonElement>('#g-katil', kutu), mik = $('#g-mik', kutu), kam = $('#g-kam', kutu), tekrar = $('#g-tekrar', kutu), ayril = $('#g-ayril', kutu);
  const yaz = (m: string) => { $('#g-durum', kutu).textContent = m; };
  const BASLA = 'Kameran ve mikrofonun yalnızca sen katılınca açılır. Görüşme kaydedilmez.';
  const gonder = (tip: Sinyal['tip'], ek: object = {}) => api<{ sunucular?: RTCIceServer[] }>(o.yol, 'POST', { oturum, tip, ...ek });

  const cizDugmeler = () => {
    const ses = akis?.getAudioTracks()[0], goruntu = akis?.getVideoTracks()[0];
    katil.hidden = Boolean(akis); mik.hidden = !ses; kam.hidden = !goruntu; ayril.hidden = !akis;
    mik.textContent = ses?.enabled ? 'Mikrofonu kapat' : 'Mikrofonu aç';
    kam.textContent = goruntu?.enabled ? 'Kamerayı kapat' : 'Kamerayı aç';
    yerel.hidden = !goruntu?.enabled;
  };
  const durumSoyle = () => {
    const goruntu = akis?.getVideoTracks()[0], ses = akis?.getAudioTracks()[0];
    if (kanal?.readyState === 'open') kanal.send(JSON.stringify({ kamera: Boolean(goruntu?.enabled), mikrofon: Boolean(ses?.enabled) }));
  };
  const kapat = () => {
    clearTimeout(bekci); bagli = false;
    const eski = pc; pc = null; kanal = null; eski?.close();
    uzak.srcObject = null; uzak.hidden = true; tekrar.hidden = true;
  };
  const olmadi = () => { kapat(); tekrar.hidden = false; yaz('Görüntü bağlantısı kurulamadı. Yeniden bağlanmayı ya da başka bir internet bağlantısını dene. Bu sırada aşağıdan yazışabilirsiniz.'); };
  const hataOldu = (e: unknown) => { if (!akis) return; olmadi(); bildir((e as Error).message, true); };

  const baglantiKur = () => {
    kapat();
    const p = pc = new RTCPeerConnection({ iceServers: sunucular }), gelen = new MediaStream();
    yaz(`${o.kisi} ile bağlantı kuruluyor…`);
    bekci = window.setTimeout(() => pc === p && olmadi(), BAGLANMA_SURESI);
    p.ontrack = (e) => { gelen.addTrack(e.track); if (uzak.srcObject !== gelen) uzak.srcObject = gelen; uzak.play().catch(() => {}); };
    akis!.getTracks().forEach((t) => p.addTrack(t, akis!));
    // Kendi kamerası olmayan astrolog da danışanı görebilsin.
    if (o.astrolog && !akis!.getVideoTracks().length) p.addTransceiver('video', { direction: 'recvonly' });
    const k = kanal = p.createDataChannel('durum', { negotiated: true, id: 1 });
    k.onopen = durumSoyle;
    k.onmessage = (e) => {
      if (pc !== p) return;
      const d = JSON.parse(e.data);
      uzak.hidden = !d.kamera;
      yaz([!d.kamera && `${o.kisi} şu an yalnızca sesle katılıyor.`, !d.mikrofon && `${o.kisi} mikrofonunu kapattı.`].filter(Boolean).join(' '));
    };
    p.onconnectionstatechange = () => {
      if (pc !== p) return;
      if (p.connectionState === 'connected') { clearTimeout(bekci); bagli = true; deneme = 0; hizSinirla(p); uzak.hidden = false; yaz(''); durumSoyle(); }
      if (p.connectionState === 'disconnected') yaz('Bağlantı zayıfladı, bekleniyor…');
      if (p.connectionState === 'failed') {
        if (o.astrolog && deneme < EN_COK_DENEME) { deneme++; teklifEt().catch(hataOldu); }
        else if (o.astrolog) olmadi();
        else { bagli = false; uzak.hidden = true; yaz('Bağlantı koptu, yeniden kuruluyor…'); bekci = window.setTimeout(() => pc === p && olmadi(), BAGLANMA_SURESI); o.yokla(); }
      }
    };
    return p;
  };
  // Ağ adresleri tek seferde gönderilsin diye toplanmaları kısa süre beklenir.
  const adaylariBekle = (p: RTCPeerConnection) => new Promise<void>((tamam) => {
    if (p.iceGatheringState === 'complete') return tamam();
    const s = setTimeout(tamam, ADAY_SURESI);
    p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(s); tamam(); } });
  });
  const teklifEt = async () => {
    const p = baglantiKur(), hedef = karsi;
    await p.setLocalDescription(await p.createOffer());
    await adaylariBekle(p);
    if (pc === p) await gonder('teklif', { hedef, sdp: p.localDescription!.sdp });
  };
  const cevapla = async (n: Sinyal) => {
    const p = baglantiKur();
    await p.setRemoteDescription({ type: 'offer', sdp: n.sdp });
    await p.setLocalDescription(await p.createAnswer());
    await adaylariBekle(p);
    if (pc === p) await gonder('cevap', { hedef: n.oturum, sdp: p.localDescription!.sdp });
  };
  const isle = async (n: Sinyal) => {
    if (n.tip === 'ayrildi') { if (n.oturum === karsi) { karsi = ''; kapat(); yaz(`${o.kisi} görüntülü görüşmeden ayrıldı.`); } return; }
    if (o.astrolog) {
      if (n.oturum !== karsi) { karsi = n.oturum; deneme = 0; await teklifEt(); }
      else if (n.tip === 'cevap' && n.hedef === oturum && pc?.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type: 'answer', sdp: n.sdp });
    } else if (n.tip === 'teklif' && n.hedef === oturum) { karsi = n.oturum; await cevapla(n); }
  };
  const hazirOl = async () => {
    kapat(); karsi = ''; goruldu = false; deneme = 0; oturum = crypto.randomUUID();
    const benim = oturum;
    yaz(`${o.kisi} bekleniyor…`);
    try {
      const r = await gonder('hazir');
      if (oturum !== benim || !akis) return;
      sunucular = r.sunucular || [];
      if (sonNot) await isle(sonNot);
      o.yokla();
    } catch (e) { if (oturum === benim) hataOldu(e); }
  };
  const birak = (metin = BASLA) => {
    if (akis && oturum) fetch(`/uye/${o.yol}`, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ oturum, tip: 'ayrildi' }) }).catch(() => {});
    kapat(); akis?.getTracks().forEach((t) => t.stop());
    akis = null; yerel.srcObject = null; oturum = ''; karsi = '';
    cizDugmeler(); yaz(metin);
  };

  katil.addEventListener('click', async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return yaz('Bu tarayıcı görüntülü görüşmeyi desteklemiyor. Chrome, Safari ya da Edge’in güncel sürümünü dene.');
    katil.disabled = true; aciliyor = true; yaz('Kamera ve mikrofon izni bekleniyor…');
    try {
      const a = await kameraAc();
      if (!kutu.isConnected || !aciliyor) return a.getTracks().forEach((t) => t.stop());
      akis = a; yerel.srcObject = a;
      a.getTracks().forEach((t) => { t.onended = () => akis === a && birak('Kamera ya da mikrofon bağlantısı kesildi. Yeniden katılabilirsin.'); });
      cizDugmeler();
      if (o.basladi()) await hazirOl(); else yaz('Hazırsın. Randevu saati gelince görüntü kendiliğinden bağlanır.');
    } catch (e) { yaz(IZIN[(e as Error).name] || 'Kamera ya da mikrofon açılamadı. Yeniden dene.'); } finally { katil.disabled = false; aciliyor = false; }
  });
  const cevir = (tur: 'getAudioTracks' | 'getVideoTracks') => () => { akis?.[tur]().forEach((t) => (t.enabled = !t.enabled)); cizDugmeler(); durumSoyle(); };
  mik.addEventListener('click', cevir('getAudioTracks'));
  kam.addEventListener('click', cevir('getVideoTracks'));
  tekrar.addEventListener('click', hazirOl);
  ayril.addEventListener('click', () => birak('Görüntülü görüşmeden ayrıldın. Süre dolana kadar yeniden katılabilirsin.'));
  const gidis = () => { if (akis) birak(); };
  window.addEventListener('pagehide', gidis);
  yaz(BASLA);

  return {
    // Oda her yoklandığında çağrılır.
    sinyal(n: Sinyal | null, benimOturum: string | null) {
      if (oturum && benimOturum === oturum) goruldu = true;
      else if (akis && goruldu) { oturum = ''; birak('Görüşmeyi başka bir sekmede ya da cihazda açtın. Buradan sürdürmek için yeniden katıl.'); }
      if (!n) return;
      sonNot = n;
      if (akis && oturum) isle(n).catch(hataOldu);
    },
    basla() { if (akis && !oturum) hazirOl(); },
    // Bağlantı kurulurken oda daha sık yoklanır.
    acele: () => Boolean(akis && oturum && !bagli),
    icerde: () => Boolean(akis),
    dur() { window.removeEventListener('pagehide', gidis); aciliyor = false; birak(); kutu.hidden = true; },
  };
}
