import { json } from '../_lib/ortak';
import { cerez, type UyeIslev } from '../_lib/uyelik';
export const onRequestPost: UyeIslev = async ({ env, data }) => {
  if (data.oturum) await env.DB.batch([
    env.DB.prepare('DELETE FROM oturumlar WHERE ozet = ?').bind(data.oturum),
    env.DB.prepare('UPDATE aboneler SET uye_id = NULL, oturum = NULL WHERE oturum = ?').bind(data.oturum), // bu telefona artık randevu bildirimi gitmez
  ]);
  return json({ tamam: true }, 200, { 'set-cookie': cerez('', 0) });
};
