// La pantalla d'entrada, la petició de l'enllaç i la de posar-se la contrasenya.
import { h, buida, camp } from '../dom.js';
import { posaText } from '../text.js';
import * as dades from '../dades.js';

// Un problema cada dia, compost com la resta. Són clàssics, amb enunciats nostres
const DEL_DIA = [
  'Quants quadrats, de totes les mides, hi ha en un tauler d\'escacs de $8\\times 8$?',
  'Quina és la darrera xifra de $7^{2027}$?',
  'En una festa, tothom ha encaixat la mà amb tothom una sola vegada. Hi ha hagut $66$ encaixades. Quanta gent hi havia?',
  'Quin angle formen les agulles d\'un rellotge a un quart de quatre?',
  'En quants zeros acaba $100!$?',
  'Un quadrat i un triangle equilàter tenen el mateix perímetre. Quin dels dos té més àrea?',
  'Quant val $\\sqrt{2+\\sqrt{2+\\sqrt{2+\\cdots}}}$?',
];
const delDia = () => DEL_DIA[Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000) % DEL_DIA.length];

// Un formulari que diu què passa i no es pot enviar dues vegades
function formulari(fills, boto, envia) {
  const avis = h('p', { class: 'missatge', role: 'alert' });
  const b = h('button', { type: 'submit', class: 'principal' }, boto);
  const f = h('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault(); if (b.disabled) return;
    b.disabled = true; avis.textContent = ''; avis.className = 'missatge';
    try { const t = await envia(); if (t) { avis.textContent = t; avis.className = 'missatge be'; } }
    catch (err) { avis.textContent = err.message; avis.className = 'missatge mal'; }
    b.disabled = false;
  } }, fills, b, avis);
  return f;
}

const plantilla = (arrel, titol, ...fills) => {
  const problema = h('div', { class: 'enunciat' });
  posaText(problema, delDia());
  buida(arrel, h('div', { class: 'entrada' },
    h('section', { class: 'porta' }, h('h1', { tabindex: '-1' }, titol), fills),
    h('aside', { class: 'pissarra', 'aria-label': 'El problema d\'avui' }, h('h2', {}, 'El problema d\'avui'), problema)));
};

export function entrada(arrel, { avis, portes } = {}) {
  const ambGoogle = portes?.google !== false, ambContrasenya = portes?.contrasenya !== false;
  const correu = h('input', { type: 'email', name: 'email', autocomplete: 'username', required: true, inputmode: 'email', autocapitalize: 'none', spellcheck: 'false' });
  const clau = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });

  const google = ambGoogle && h('div', { class: 'amb-google' },
    formulari([], 'Entra amb Google', async () => { await dades.entraAmbGoogle(); return 'Obrint Google…'; }));

  const contrasenya = ambContrasenya && [
    ambGoogle && h('p', { class: 'o' }, 'o amb contrasenya'),
    formulari([camp('Correu', correu), camp('Contrasenya', clau)], 'Entra', async () => {
      if (!correu.value.trim() || !clau.value) { (correu.value.trim() ? clau : correu).focus(); throw new Error('Escriu el correu i la contrasenya.'); }
      await dades.entra(correu.value, clau.value);
    }),
    h('p', {}, h('button', { type: 'button', class: 'enllac', onclick: () => oblit(arrel, correu.value, portes) }, 'És el primer cop o he oblidat la contrasenya')),
  ];
  if (google && contrasenya) google.querySelector('button').classList.replace('principal', 'secundari');

  plantilla(arrel, 'Fòrum de problemes', h('p', {}, 'Per a docents de matemàtiques. Només hi pot entrar qui hi està registrat.'),
    avis && h('p', { class: 'missatge mal', role: 'alert' }, avis), google, contrasenya);
}

function oblit(arrel, inicial = '', portes) {
  const correu = h('input', { type: 'email', name: 'email', autocomplete: 'username', required: true, value: inicial, inputmode: 'email', autocapitalize: 'none', spellcheck: 'false' });
  plantilla(arrel, 'Posa\'t una contrasenya',
    h('p', {}, 'Escriu el teu correu i t\'hi enviarem un enllaç per triar-la.'),
    formulari([camp('Correu', correu)], 'Envia\'m l\'enllaç', async () => {
      if (!/^\S+@\S+\.\S+$/.test(correu.value.trim())) { correu.focus(); throw new Error('Escriu una adreça de correu.'); }
      await dades.demanaEnllac(correu.value);
      return 'Si aquest correu està registrat, d\'aquí a un minut hi trobaràs l\'enllaç. Mira també la carpeta de correu brossa.';
    }),
    h('p', {}, h('button', { type: 'button', class: 'enllac', onclick: () => { entrada(arrel, { portes }); arrel.querySelector('h1').focus(); } }, 'Torna a l\'entrada')));
  correu.focus();
}

// S'hi arriba des de l'enllaç del correu. L'enllaç només es gasta en clicar «Desa»: alguns programes de correu
// obren sols els enllaços per revisar-los i, si es gastés en obrir la pàgina, ja no serviria.
// Sense testimoni, la sessió ja és oberta.
export function contrasenyaNova(arrel, testimoni, { fet }) {
  const clau = h('input', { type: 'password', name: 'new-password', autocomplete: 'new-password', minlength: '8', required: true });
  let obert = !testimoni;
  plantilla(arrel, 'Tria la contrasenya',
    formulari([camp('Contrasenya nova', clau, 'Com a mínim, 8 caràcters.'), mostra(clau)], 'Desa la contrasenya', async () => {
      if (clau.value.length < 8) { clau.focus(); throw new Error('La contrasenya ha de tenir com a mínim 8 caràcters.'); }
      if (!obert) { await dades.obreEnllac(testimoni); obert = true; }
      try { await dades.posaContrasenya(clau.value); } catch (e) { if (e.codi !== 'same_password') throw e; }      // si ja tenia aquesta, també val
      fet();
    }),
    h('p', {}, h('button', { type: 'button', class: 'enllac', onclick: () => { history.replaceState(null, '', dades.adreca()); oblit(arrel); } }, 'Demana un altre enllaç')));
  clau.focus();
}

export function mostra(...camps) {
  const c = h('input', { type: 'checkbox', onchange: () => { for (const x of camps) x.type = c.checked ? 'text' : 'password'; } });
  return h('label', { class: 'casella' }, c, 'Mostra-la');
}
