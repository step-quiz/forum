// Crea elements sense passar mai text per innerHTML: el que escriu la gent entra sempre com a text.
export function h(etiqueta, props = {}, ...fills) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'value') e.value = v;
    else if (k === 'dades') Object.assign(e.dataset, v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  posa(e, ...fills);
  return e;
}

export function posa(e, ...fills) {
  for (const f of fills.flat(3)) {
    if (f === null || f === undefined || f === false) continue;
    e.append(f instanceof Node ? f : String(f));
  }
  return e;
}

export const buida = (e, ...fills) => { e.replaceChildren(); return posa(e, ...fills); };

let comptador = 0;
export const nouId = (arrel) => `${arrel}-${++comptador}`;

// Un camp amb la seva etiqueta. `ajuda` hi queda lligada perquè la llegeixin els lectors de pantalla
export function camp(etiqueta, control, ...sota) {
  const ajuda = sota.find((x) => typeof x === 'string');
  if (!control.id) control.id = nouId('camp');
  const peu = ajuda ? h('p', { class: 'ajuda', id: control.id + '-ajuda' }, ajuda) : null;
  if (peu) control.setAttribute('aria-describedby', peu.id);
  return h('div', { class: 'camp' }, h('label', { for: control.id }, etiqueta), control, sota.filter((x) => x instanceof Node), peu);
}

// L'àrea de text creix amb el que s'hi escriu
export function creix(area) {
  const ajusta = () => {
    const lloc = window.scrollY;                                             // en encongir-la un moment, la pàgina podria saltar
    area.style.height = 'auto'; area.style.height = area.scrollHeight + 3 + 'px';
    if (window.scrollY !== lloc) window.scrollTo(0, lloc);
  };
  area.addEventListener('input', ajusta);
  requestAnimationFrame(ajusta);
  return ajusta;
}
