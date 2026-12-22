import { json } from '../_lib/ortak';
import { cerez, type UyeIslev } from '../_lib/uyelik';
export const onRequestPost: UyeIslev = async ({ env, data }) => {
  if (data.oturum) await env.DB.prepare('DELETE FROM oturumlar WHERE ozet = ?').bind(data.oturum).run();
  return json({ tamam: true }, 200, { 'set-cookie': cerez('', 0) });
};
