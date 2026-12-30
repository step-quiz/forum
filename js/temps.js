// Dates com les diria una persona: «fa 5 minuts», «ahir a les 18:14», «28 de des. a les 20:30».
const HORA = new Intl.DateTimeFormat('ca', { hour: 'numeric', minute: '2-digit' });
const DIA = new Intl.DateTimeFormat('ca', { day: 'numeric', month: 'short' });
const DIA_ANY = new Intl.DateTimeFormat('ca', { day: 'numeric', month: 'short', year: 'numeric' });
const SENCERA = new Intl.DateTimeFormat('ca', { dateStyle: 'full', timeStyle: 'short' });

export function quan(iso, ara = new Date()) {
  const d = new Date(iso), minuts = Math.floor((ara - d) / 60000);
  if (minuts < 1) return 'ara mateix';
  if (minuts < 60) return minuts === 1 ? 'fa 1 minut' : `fa ${minuts} minuts`;
  const inici = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const dies = Math.round((inici(ara) - inici(d)) / 86400000), hora = HORA.format(d);
  const alHora = /^1:/.test(hora) ? 'a la ' : 'a les ';
  if (dies === 0) return `avui ${alHora}${hora}`;
  if (dies === 1) return `ahir ${alHora}${hora}`;
  return (d.getFullYear() === ara.getFullYear() ? `${DIA.format(d)} ${alHora}${hora}` : DIA_ANY.format(d));
}
export const sencera = (iso) => SENCERA.format(new Date(iso));
