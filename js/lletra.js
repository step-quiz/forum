// La mida de lletra de cadascú: un pas més petita (-1), normal (0) o un pas més gran (1). El CSS suma a cada mida --petit, si és de menys de
// 17 px, o --gran. Es desa en aquest navegador, per persona, i no s'esborra en sortir: no diu res de ningú.
const CLAU = (id) => 'lletra:' + id;
export const pasDe = (id) => { try { const n = Number(localStorage.getItem(CLAU(id))); return [-1, 0, 1].includes(n) ? n : 0; } catch { return 0; } };
export const posaPas = (n) => { document.documentElement.style.setProperty('--pas', n); };
export function desaPas(id, n) { posaPas(n); try { if (n) localStorage.setItem(CLAU(id), n); else localStorage.removeItem(CLAU(id)); } catch { /* només durarà fins que es tanqui la pàgina */ } }
