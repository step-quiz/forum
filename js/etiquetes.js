// Els dos camps de l'editor que trien etiquetes: els cursos (caselles) i els temes (cercador amb suggeriments).
// Tots dos es fan servir com un camp normal: tenen .value, .focus() i avisen amb «input».
import { h, buida, nouId } from './dom.js';
import { CURSOS, ETAPES, SENTITS, TEMES, ajunta, cerca, igual, separa, sentitsDe, triaCurs } from './temes.js';

const MAXIM = 5;
const avisa = (e) => e.dispatchEvent(new Event('input', { bubbles: true }));
const comCamp = (e, llegeix, focus) => { Object.defineProperty(e, 'value', { get: llegeix }); e.focus = focus; return e; };

export function campCursos(valor) {
  let triats = separa(valor);
  const caselles = CURSOS.map((c) => h('input', { type: 'checkbox', value: c, onchange: (e) => { triats = triaCurs(triats, c, e.target.checked); pinta(); avisa(grup); } }));
  const pinta = () => caselles.forEach((x) => { x.checked = triats.includes(x.value); x.parentNode?.classList.toggle('si', x.checked); });
  const fila = (etapa) => h('div', { class: 'tries' }, caselles.filter((x) => x.value === etapa || ETAPES[etapa].includes(x.value)).map((x) => h('label', {}, x, x.value)));
  const grup = h('fieldset', { class: 'camp' }, h('legend', {}, 'Cursos'), Object.keys(ETAPES).map(fila));
  // El requadre del focus, amb una classe: els iPad vells no entenen :has()
  for (const x of caselles) { x.addEventListener('focus', () => x.parentNode.classList.toggle('focus', x.matches(':focus-visible'))); x.addEventListener('blur', () => x.parentNode.classList.remove('focus')); }
  pinta();
  return comCamp(grup, () => ajunta(triats), () => caselles[0].focus());
}

export function campTemes(valor) {
  let triats = separa(valor), opcions = [], actiu = -1, altres = [];
  const id = nouId('temes');
  const entrada = h('input', { type: 'text', id, maxlength: '40', autocomplete: 'off', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id + '-ll', 'aria-describedby': id + '-ajuda' });
  const llista = h('ul', { id: id + '-ll', class: 'suggeriments', role: 'listbox', 'aria-label': 'Temes', hidden: true });
  const fitxes = h('span', { class: 'fitxes' }), ajuda = h('p', { class: 'ajuda', id: id + '-ajuda', role: 'status' });
  const grup = h('div', { class: 'camp temes' }, h('label', { for: id }, 'Temes'), h('div', { class: 'caixa', onclick: (e) => { if (e.target === e.currentTarget) entrada.focus(); } }, fitxes, entrada, llista), ajuda);
  const diu = (t) => { ajuda.textContent = t || 'Escriu-ne el començament i tria. Amb un o dos n\'hi ha prou.'; };

  function pintaFitxes() {
    buida(fitxes, triats.map((t) => h('span', { class: 'etiqueta tema' }, t, h('button', { type: 'button', 'aria-label': `Elimina ${t}`, onclick: () => { treu(t); entrada.focus(); } }, '×'))));
    entrada.hidden = triats.length >= MAXIM;
  }
  const treu = (t) => { triats = triats.filter((x) => x !== t); pintaFitxes(); diu(); avisa(grup); };
  function posa(t) {
    if (!triats.includes(t)) triats = [...triats, t];
    entrada.value = ''; pintaFitxes(); tanca(); diu(); avisa(grup);
  }

  // Sense escriure res surten els sis sentits o, si ja se n'ha triat un, els seus temes
  function busca() {
    const text = entrada.value.trim().replace(/\s+/g, ' ');
    if (text) {
      const trobats = cerca(text, altres).filter((t) => !triats.includes(t)), ja = igual(text, altres);
      opcions = trobats.map((t) => ({ t }));
      if (!ja) opcions.push({ t: text[0].toUpperCase() + text.slice(1), nou: true });
    } else {
      const sentit = triats.find((t) => SENTITS.includes(t)), seus = sentit ? TEMES.filter(([, s]) => s.includes(sentit)).map(([t]) => t) : [];
      opcions = (seus.length ? seus : SENTITS).filter((t) => !triats.includes(t)).map((t) => ({ t }));
    }
    actiu = text && opcions.length ? 0 : -1; pinta();
  }
  function pinta() {
    buida(llista, opcions.map((o, i) => h('li', { role: 'option', id: `${id}-${i}`, 'aria-selected': String(i === actiu), class: o.nou ? 'nova' : null, onclick: () => { posa(o.t); entrada.focus(); busca(); } },
      o.nou ? (opcions.length > 1 ? `Cap d'aquests: crea «${o.t}»` : `Crea l'etiqueta «${o.t}»`) : [h('span', {}, o.t), !SENTITS.includes(o.t) && h('small', {}, sentitsDe(o.t).map((s) => s.replace(/^Sentit (de la )?/, '')).join(', '))])));
    llista.hidden = !opcions.length; entrada.setAttribute('aria-expanded', String(!llista.hidden));
    if (actiu >= 0) { entrada.setAttribute('aria-activedescendant', `${id}-${actiu}`); llista.children[actiu].scrollIntoView({ block: 'nearest' }); } else entrada.removeAttribute('aria-activedescendant');
  }
  const tanca = () => { opcions = []; actiu = -1; pinta(); };

  llista.addEventListener('pointerdown', (e) => e.preventDefault());         // que clicar una opció no tregui el focus del camp
  entrada.addEventListener('input', () => { diu(); busca(); });
  entrada.addEventListener('focus', busca);
  entrada.addEventListener('blur', () => {
    const ja = entrada.value.trim() && igual(entrada.value, altres);
    if (ja) posa(ja); else { tanca(); if (entrada.value.trim()) diu('Encara no has triat cap tema per al que has escrit.'); }
  });
  entrada.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && opcions.length) { e.preventDefault(); actiu = (actiu + (e.key === 'ArrowDown' ? 1 : actiu < 0 ? 0 : -1) + opcions.length) % opcions.length; pinta(); }
    else if ((e.key === 'Enter' || e.key === ',') && !e.isComposing) { e.preventDefault(); if (actiu >= 0) { posa(opcions[actiu].t); busca(); } }
    else if (e.key === 'Escape' && opcions.length) { e.preventDefault(); tanca(); }
    else if (e.key === 'Backspace' && !entrada.value && triats.length) { treu(triats.at(-1)); busca(); }
  });
  pintaFitxes(); diu();
  comCamp(grup, () => ajunta(triats), () => entrada.focus());
  // Les etiquetes que ja fa servir algú, encara que no siguin a la llista, també es suggereixen: així no se'n fan dues d'iguals
  grup.coneix = (t) => { altres = t.filter((x) => !SENTITS.includes(x) && !TEMES.some(([nom]) => nom === x)); };
  grup.aMitges = () => !!entrada.value.trim();
  return grup;
}
