// La llista de problemes, i també la paperera.
import { h, buida, camp } from '../dom.js';
import { posaText, posaTitol, senseFormules } from '../text.js';
import { quan, sencera } from '../temps.js';
import * as dades from '../dades.js';

const pla = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const filtres = { text: '', curs: '', tema: '' };            // es conserven en anar i tornar d'un problema
const TANDA = 25;

export async function llista(arrel, ctx, paperera) {
  let tots = await dades.llistaProblemes(paperera), quants = TANDA;
  const files = h('ol', { class: 'problemes' }), recompte = h('p', { class: 'recompte', role: 'status' }), mes = h('p', {});

  const text = h('input', { type: 'search', value: filtres.text, oninput: () => { filtres.text = text.value; quants = TANDA; pinta(); } });
  const curs = h('select', { onchange: () => { filtres.curs = curs.value; quants = TANDA; pinta(); } });
  const tema = h('select', { onchange: () => { filtres.tema = tema.value; quants = TANDA; pinta(); } });
  const opcions = (s, valors, primera, valor) => { buida(s, h('option', { value: '' }, primera), valors.map((v) => h('option', { value: v }, v))); s.value = valors.includes(valor) ? valor : ''; };
  function posaOpcions() {
    opcions(curs, dades.CURSOS, 'Tots', filtres.curs);
    opcions(tema, [...new Set(tots.map((p) => p.tema).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ca')), 'Tots', filtres.tema);
    filtres.tema = tema.value;
  }

  function fila(p) {
    const enunciat = h('div', { class: 'tast' });
    posaText(enunciat, p.enunciat.length > 900 ? retalla(p.enunciat) : p.enunciat);
    const mogut = p.tocat !== p.creat;
    const meu = p.autor_id === ctx.jo.id || ctx.jo.rol === 'admin';
    return h('li', {},
      h('h2', {}, posaTitol(h('a', { href: '#p/' + p.id }), p.titol)), enunciat,
      h('p', { class: 'dades' },
        h('span', {}, [p.curs, p.tema].filter(Boolean).join(', ') || 'Sense curs'),
        h('span', {}, ctx.nom(p.autor_id)),
        h('span', { title: sencera(p.tocat) }, `${mogut ? 'darrer moviment' : 'publicat'} ${quan(p.tocat)}`),
        h('span', { class: p.comentaris ? 'n' : '' }, p.comentaris === 1 ? '1 comentari' : p.comentaris ? `${p.comentaris} comentaris` : 'Sense comentaris')),
      paperera && meu && h('p', {}, h('button', { type: 'button', class: 'secundari', onclick: async (e) => {
        e.target.disabled = true;
        try { await dades.posaAPaperera(p.id, false); ctx.avisa(`«${senseFormules(p.titol)}» torna a ser a la llista.`); await recarrega(); } catch (err) { ctx.avisa(err.message, { mal: true }); e.target.disabled = false; }
      } }, 'Recupera')));
  }

  // Una fila només es refà si ha canviat alguna cosa del que s'hi veu: escriure a la cerca ha de ser instantani
  const fetes = new Map();
  function feta(p) {
    const marca = JSON.stringify([p.titol, p.curs, p.tema, p.enunciat, p.comentaris, p.tocat, quan(p.tocat), ctx.nom(p.autor_id)]), vella = fetes.get(p.id);
    if (vella?.marca === marca) return vella.li;
    const li = fila(p); fetes.set(p.id, { marca, li });
    return li;
  }

  function pinta() {
    const cerca = pla(filtres.text).split(/\s+/).filter(Boolean);
    const surten = tots.filter((p) => (!filtres.curs || p.curs === filtres.curs) && (!filtres.tema || p.tema === filtres.tema)
      && cerca.every((t) => pla(`${p.titol} ${p.tema} ${p.curs} ${p.enunciat} ${ctx.nom(p.autor_id)}`).includes(t)));
    const noves = surten.slice(0, quants).map(feta);
    if (noves.length !== files.children.length || noves.some((li, i) => li !== files.children[i])) buida(files, noves);
    const filtra = filtres.text || filtres.curs || filtres.tema;
    recompte.textContent = !tots.length ? '' : filtra ? `${surten.length} de ${tots.length}` : tots.length === 1 ? '1 problema' : `${tots.length} problemes`;
    buida(mes, surten.length > quants && h('button', { type: 'button', class: 'secundari', onclick: () => { quants += TANDA; pinta(); } }, `Mostra'n més (${surten.length - quants})`));
    if (!surten.length) {
      files.append(h('li', { class: 'buit' }, paperera ? h('p', {}, 'La paperera és buida.')
        : tots.length ? [h('p', {}, 'Cap problema no coincideix amb la cerca.'), h('p', {}, h('button', { type: 'button', class: 'secundari', onclick: () => { Object.assign(filtres, { text: '', curs: '', tema: '' }); text.value = ''; posaOpcions(); pinta(); text.focus(); } }, 'Treu els filtres'))]
        : [h('p', {}, 'Encara no hi ha cap problema.'), h('p', {}, h('a', { class: 'boto principal', href: '#nou' }, 'Escriu el primer'))]));
    }
  }
  async function recarrega() { tots = await dades.llistaProblemes(paperera); posaOpcions(); pinta(); }

  buida(arrel,
    h('div', { class: 'cap' }, h('h1', { tabindex: '-1' }, paperera ? 'Paperera' : 'Problemes'), recompte),
    paperera ? h('p', {}, 'Aquí no s\'esborra res sol. Cadascú pot recuperar els seus problemes.')
      : h('form', { class: 'filtres', role: 'search', onsubmit: (e) => e.preventDefault() }, camp('Cerca', text), camp('Curs', curs), camp('Tema', tema)),
    files, mes,
    h('p', { class: 'peu' }, paperera ? h('a', { href: '#' }, 'Torna als problemes') : h('a', { href: '#paperera' }, 'Paperera')));
  posaOpcions(); pinta();
  return dades.escolta([{ table: 'problemes' }], () => recarrega().catch(() => {}));
}

// Talla un enunciat llarg sense partir cap fórmula
function retalla(t) {
  let tros = t.slice(0, 850);
  if ((tros.replace(/\\\$/g, '').match(/\$/g) || []).length % 2) tros = tros.slice(0, tros.lastIndexOf('$'));
  return tros.replace(/\s+\S*$/, '') + '…';
}
