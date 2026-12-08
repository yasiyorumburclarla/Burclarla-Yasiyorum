import { cerezYaz, json } from '../_lib/ortak';
export const onRequestPost: PagesFunction = async () => json({ tamam: true }, 200, { 'set-cookie': cerezYaz('', 0) });
