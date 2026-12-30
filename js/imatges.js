// Posar imatges en una àrea de text: amb el botó, enganxant-les o arrossegant-les. Al text hi queda [imatge:abc…]; en fa
// una imatge text.js. Abans de pujar-la, es torna a dibuixar aquí: surt més petita i sense les dades amagades de les fotos (lloc, aparell…).
import { h } from './dom.js';
import * as dades from './dades.js';

const COSTAT = 1600;                                                        // el costat llarg, en píxels
export const MARCA = /\[imatge:[a-z2-7]{12}(?: (?:petita|gran))?\]/g;

const enBlob = (llenç, tipus, qualitat) => new Promise((r) => llenç.toBlob(r, tipus, qualitat));

async function prepara(fitxer) {
  const url = URL.createObjectURL(fitxer), img = new Image();
  try {
    img.src = url;
    try { await img.decode(); } catch { throw new Error(`No s'ha pogut obrir «${fitxer.name || 'la imatge'}». Prova-ho amb una captura, un PNG o un JPG.`); }
    const w = img.naturalWidth || 800, a = img.naturalHeight || 600, e = Math.min(1, COSTAT / Math.max(w, a));
    const llenç = h('canvas', { width: Math.max(1, Math.round(w * e)), height: Math.max(1, Math.round(a * e)) }), c = llenç.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, llenç.width, llenç.height); c.drawImage(img, 0, 0, llenç.width, llenç.height);      // fons blanc: un dibuix transparent no es veuria en mode fosc
    const webp = await enBlob(llenç, 'image/webp', 0.88);
    if (webp?.type === 'image/webp') return webp;
    const png = await enBlob(llenç, 'image/png');                             // Safari no sap escriure WebP: PNG per a un dibuix, JPEG per a una foto
    return png && png.size < 600000 ? png : enBlob(llenç, 'image/jpeg', 0.88);
  } finally { URL.revokeObjectURL(url); }
}

const pujant = new Set();
export const acabades = () => Promise.allSettled([...pujant]);               // abans d'enviar res, cal que hi siguin totes

export function ambImatges(area, ctx) {
  const tria = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => { posa([...tria.files]); tria.value = ''; } });
  const boto = h('button', { type: 'button', class: 'enllac', onclick: () => tria.click() }, 'Afegeix una imatge');
  const estat = h('span', { class: 'ajuda', role: 'status' });
  const ajuda = () => { estat.textContent = pujant.size ? 'Pujant la imatge…' : MARCA.test(area.value) ? 'Per canviar-ne la mida, escriu «petita» o «gran» al final: [imatge:abc petita].' : 'També la pots enganxar o arrossegar aquí dins.'; MARCA.lastIndex = 0; };

  function escriu(marca) {
    const { selectionStart: i, selectionEnd: j, value } = area;
    const abans = i && value[i - 1] !== '\n' ? '\n' : '', despres = value[j] === '\n' ? '' : '\n';
    area.setRangeText(abans + marca + despres, i, j, 'end'); area.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function posa(fitxers) {
    const feina = (async () => {
      for (const f of fitxers) {
        try { escriu(`[imatge:${await dades.pujaImatge(await prepara(f))}]`); } catch (e) { ctx.avisa(e.message, { mal: true }); }
      }
    })();
    pujant.add(feina); ajuda(); feina.finally(() => { pujant.delete(feina); ajuda(); });
  }

  const deFitxer = (d) => [...(d?.files || [])].filter((f) => f.type.startsWith('image/'));
  area.addEventListener('paste', (e) => {
    const f = deFitxer(e.clipboardData);
    if (!f.length || e.clipboardData.getData('text/plain').trim()) return;    // el Word i l'Excel hi posen el text i, a més, una foto del text
    e.preventDefault(); posa(f);
  });
  area.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); area.classList.add('deixa-ho'); } });
  area.addEventListener('dragleave', () => area.classList.remove('deixa-ho'));
  area.addEventListener('drop', (e) => {
    area.classList.remove('deixa-ho'); if (!e.dataTransfer?.files.length) return;
    e.preventDefault(); const f = deFitxer(e.dataTransfer);
    if (f.length) posa(f); else ctx.avisa('Aquí només hi pots deixar imatges.', { mal: true });
  });
  area.addEventListener('input', ajuda); ajuda();
  return h('p', { class: 'accions posa-imatge' }, boto, tria, estat);
}
