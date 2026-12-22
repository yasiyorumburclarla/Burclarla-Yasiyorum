import { VARSAYILAN_KURALLAR } from '../../src/uye/ortak';
import { json } from '../_lib/ortak';
import { ayarlariOku, bagliMi, type UyeIslev } from '../_lib/uyelik';

export const onRequestGet: UyeIslev = async ({ env, data }) => {
  if (!bagliMi(env)) return json({ uyelikAcik: false, basvuruAcik: false, randevuAcik: false, reklamAcik: false, kurallar: VARSAYILAN_KURALLAR, eposta: false, uye: null });
  const u = data.uye;
  return json({
    ...(await ayarlariOku(env)), eposta: Boolean(env.RESEND_API_KEY),
    uye: u && { ad: u.ad, email: u.email, dogrulandi: Boolean(u.dogrulandi), rol: u.rol, dogumTarihi: u.dogum_tarihi, dogumSaati: u.dogum_saati, dogumYeri: u.dogum_yeri },
  });
};
