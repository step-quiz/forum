// El text dels problemes i dels comentaris: paràgrafs, llistes, **negreta**, *cursiva*, `codi`, enllaços i fórmules.
// analitza() és pura (es prova amb Node, sense navegador); posaText() en fa nodes i mai no toca innerHTML.
// Les expressions regulars no miren enrere, (?<!…): el Safari dels iPad i iPhone vells no obriria la pàgina.

const FORMULES = /\\\$|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\[\s\S]|[^$\\\s])(?:(?:\\[\s\S]|[^$\\])*?(?:\\[\s\S]|[^$\\\s]))?)\$(?!\d)|`([^`\n]+)`/g;
const DINS = /\uE000(\d+)\uE001|\*\*(\S(?:[^\n]*?\S)?)\*\*|(^|[^\w*])\*([^\s*](?:[^*\n]*?[^\s*])?)\*(?![\w*])|(https?:\/\/[^\s<>"«»\uE000]+)|\[imatge:([a-z2-7]{12})(?: (petita|gran))?\]/g;
const FIGURA = /^\s*(?:\[imatge:[a-z2-7]{12}(?: (?:petita|gran))?\]\s*)+$/;                     // una línia que només té imatges

export function analitza(text, titol = false) {
  const peces = [];
  // Primer es guarden les fórmules i el codi: a dins, ni els asteriscos ni els salts de línia no volen dir res
  const net = String(text ?? '').replace(/\r\n?/g, '\n').replace(/[\uE000\uE001]/g, '')
    .replace(FORMULES, (tot, d1, d2, l1, l2, codi) => {
      const inline = l1 ?? l2, display = d1 ?? d2;
      if (tot === '\\$') return '$';
      if (inline !== undefined && /\n\s*\n/.test(inline)) return tot;       // un dòlar solt, i un altre dos paràgrafs més avall
      peces.push(codi !== undefined ? { t: 'codi', v: codi }
        : { t: 'formula', v: (display ?? inline).trim(), gran: display !== undefined });
      return `\uE000${peces.length - 1}\uE001`;
    });

  const linia = (s) => {
    const nodes = []; let i = 0;
    const text = (v) => { if (v) nodes.push({ t: 'text', v }); };
    for (const m of s.matchAll(DINS)) {
      text(s.slice(i, m.index) + (m[3] || '')); i = m.index + m[0].length;
      if (m[1] !== undefined) nodes.push(peces[m[1]]);
      else if (m[2] !== undefined) nodes.push({ t: 'negreta', fills: linia(m[2]) });
      else if (m[4] !== undefined) nodes.push({ t: 'cursiva', fills: linia(m[4]) });
      else if (m[6] !== undefined) nodes.push({ t: 'imatge', v: m[6], mida: m[7] || '' });
      else {
        const url = m[5].replace(/[.,;:!?)\]]+$/, '');                      // la puntuació del final no és de l'adreça
        nodes.push({ t: 'enllac', v: url }); i -= m[5].length - url.length;
      }
    }
    text(s.slice(i));
    // El que toca una fórmula sense cap espai, «($x$),», s'hi queda enganxat: no pot caure sol a una altra línia
    nodes.forEach((n, j) => {
      if (n.t !== 'formula') return;
      const abans = nodes[j - 1], despres = nodes[j + 1];
      if (abans?.t === 'text') { n.abans = abans.v.match(/[([«]*$/)[0]; abans.v = abans.v.slice(0, abans.v.length - n.abans.length); }
      if (despres?.t === 'text') { n.despres = despres.v.match(/^[.,;:!?)\]»…%]*/)[0]; despres.v = despres.v.slice(n.despres.length); }
    });
    return nodes.filter((n) => n.t !== 'text' || n.v);
  };
  if (titol) return linia(net.replace(/\s+/g, ' ').trim());

  const blocs = [];
  for (const tros of net.split(/\n[ \t]*\n+/)) {
    let actual = null;
    for (const l of tros.split('\n')) {
      if (!l.trim()) continue;
      if (FIGURA.test(l)) { blocs.push({ t: 'figura', linies: [linia(l.trim())] }); actual = null; continue; }
      const punt = l.match(/^\s*[-•]\s+(.*)$/), num = l.match(/^\s*(\d{1,3})[.)]\s+(.*)$/);
      const tipus = punt ? 'llista' : num ? 'numerada' : 'paragraf';
      if (!actual || actual.t !== tipus) blocs.push(actual = tipus === 'paragraf' ? { t: tipus, linies: [] } : { t: tipus, items: [], inici: num ? Number(num[1]) : 1 });
      if (tipus === 'paragraf') actual.linies.push(linia(l.trim()));
      else actual.items.push(linia((punt ? punt[1] : num[2]).trim()));
    }
  }
  return blocs;
}

const OPCIONS = { throwOnError: false, strict: 'ignore', trust: false, maxSize: 30, maxExpand: 500, errorColor: 'var(--boli)',
  macros: { '\\Q': '\\mathbb{Q}', '\\C': '\\mathbb{C}', '\\mcd': '\\operatorname{mcd}', '\\mcm': '\\operatorname{mcm}' } };      // KaTeX ja té \N, \Z, \R i \tg
// «2,5» és un nombre decimal i no hi va cap espai; en una llista, «(2, 5)», la coma es deixa com és
export const perKatex = (v) => v.replace(/(\d),(?=\d)/g, '$1{,}');

// Qui sap baixar les imatges ho diu app.js: aquest fitxer no depèn de cap servidor
let baixa = null;
export const usaImatges = (f) => { baixa = f; };
function imatge(n) {
  const a = document.createElement('a'), img = document.createElement('img'); a.className = `imatge ${n.mida}`.trim(); a.target = '_blank'; a.rel = 'noopener'; img.alt = 'Imatge';
  const posa = (u) => { img.src = a.href = u; }, r = baixa?.(n.v);
  if (typeof r === 'string') posa(r);
  else { a.classList.add('ve'); Promise.resolve(r).then((u) => { if (u) posa(u); a.classList.remove('ve'); }, () => { a.replaceWith('[No s\'ha pogut obrir la imatge]'); }); }
  a.append(img); return a;
}

function node(n, titol) {
  if (n.t === 'text') return document.createTextNode(n.v);
  if (n.t === 'imatge') return titol ? document.createTextNode('') : imatge(n);
  if (n.t === 'formula') {
    const s = document.createElement('span'); s.className = n.gran ? 'formula gran' : 'formula';
    try { window.katex.render(titol ? `\\boldsymbol{${perKatex(n.v)}}` : perKatex(n.v), s, { ...OPCIONS, displayMode: n.gran }); } catch { s.textContent = n.v; }
    const trossos = s.querySelectorAll('.base');                             // KaTeX en fa un per a cada lloc on pot partir la línia
    (trossos[0] || s).prepend(n.abans || ''); (trossos[trossos.length - 1] || s).append(n.despres || '');
    return s;
  }
  if (n.t === 'enllac') {
    const a = document.createElement('a'); a.href = n.v; a.textContent = n.v; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  const e = document.createElement(n.t === 'codi' ? 'code' : n.t === 'negreta' ? 'strong' : 'em');
  if (n.t === 'codi') e.textContent = n.v; else e.append(...n.fills.map((f) => node(f, titol)));
  return e;
}

// Una fórmula més ampla que el paràgraf passa a tenir una línia per a ella sola, i es pot desplaçar
function encabeix(desti) {
  for (const f of desti.querySelectorAll('.formula:not(.gran)')) {
    f.classList.remove('ampla');
    const lloc = (f.closest('p, li, h1, h2, th, td') || desti).clientWidth;
    if ([...f.querySelectorAll('.base')].some((b) => b.offsetWidth > lloc)) f.classList.add('ampla');
  }
}
const vigilant = typeof ResizeObserver === 'undefined' ? null
  : new ResizeObserver((canvis) => requestAnimationFrame(() => { for (const c of canvis) encabeix(c.target); }));

export function posaTitol(desti, text) { desti.replaceChildren(...analitza(text, true).map((n) => node(n, true))); vigilant?.observe(desti); return desti; }
export const senseFormules = (text) => String(text).replace(/\$/g, '');       // per a la pestanya i els avisos

export function posaText(desti, text) {
  const blocs = analitza(text).map((b) => {
    if (b.t === 'paragraf' || b.t === 'figura') {
      const p = document.createElement('p'); if (b.t === 'figura') p.className = 'figura';
      b.linies.forEach((l, i) => { if (i) p.append(document.createElement('br')); p.append(...l.map((n) => node(n))); });
      return p;
    }
    const ll = document.createElement(b.t === 'llista' ? 'ul' : 'ol');
    if (b.inici > 1) ll.start = b.inici;
    for (const it of b.items) { const li = document.createElement('li'); li.append(...it.map((n) => node(n))); ll.append(li); }
    return ll;
  });
  desti.replaceChildren(...blocs); vigilant?.observe(desti);
  return desti;
}

// Té res que es vegi diferent de com s'escriu? Serveix per saber quan val la pena la previsualització
export const teFormat = (text) => analitza(text).some((b) => b.t !== 'paragraf' || b.linies.some((l) => l.some((n) => n.t !== 'text')));
