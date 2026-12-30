// El que s'està escrivint es desa en aquest navegador: si la sessió caduca o es tanca la pestanya, no es perd.
const CLAU = 'forum:esborrany:';
export function llegeix(nom) { try { return JSON.parse(localStorage.getItem(CLAU + nom)); } catch { return null; } }
export function desa(nom, valor) {
  try { if (valor) localStorage.setItem(CLAU + nom, JSON.stringify(valor)); else localStorage.removeItem(CLAU + nom); } catch { /* sense espai o sense permís: es continua igual */ }
}
// En sortir no en queda cap: a la sala de professorat l'ordinador és de tothom
export function esborraTots() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('forum:')) localStorage.removeItem(k); } catch { /* res */ }
}
