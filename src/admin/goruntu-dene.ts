// Aktarma sunucusunu gerçekten dener: bu tarayıcıda iki uç açar ve yalnızca Cloudflare üzerinden bağlanmalarını bekler.
import { api } from './ortak';

export async function aktarmaDene() {
  const { sunucular } = await api<{ sunucular: RTCIceServer[] }>('/api/goruntu');
  const uc = () => new RTCPeerConnection({ iceServers: sunucular, iceTransportPolicy: 'relay' }), a = uc(), b = uc();
  try {
    await new Promise<void>((tamam, red) => {
      const s = setTimeout(() => red(new Error('Anahtar geçerli ama aktarma bağlantısı 20 saniyede kurulamadı. Kullandığın ağ engelliyor olabilir, başka bir ağda dene.')), 20_000);
      a.onicecandidate = (e) => e.candidate && b.addIceCandidate(e.candidate).catch(() => {});
      b.onicecandidate = (e) => e.candidate && a.addIceCandidate(e.candidate).catch(() => {});
      a.createDataChannel('deneme').onopen = () => { clearTimeout(s); tamam(); };
      (async () => {
        await a.setLocalDescription(); await b.setRemoteDescription(a.localDescription!);
        await b.setLocalDescription(); await a.setRemoteDescription(b.localDescription!);
      })().catch(red);
    });
  } finally { a.close(); b.close(); }
}
