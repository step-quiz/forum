// Comprovacions ràpides (un segon, sense navegador ni instal·lar res): node proves/comprova.mjs
// Les passa GitHub abans de publicar cada ZIP: si en falla alguna, no es publica res.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const ARREL = path.resolve(import.meta.dirname, '..'), llegeix = (f) => fs.readFileSync(path.join(ARREL, f), 'utf8');
let dolentes = 0;
const prova = (nom, errors) => { console.log(`${errors.length ? '✗' : '✓'} ${nom}${errors.length ? ': ' + errors.join('; ') : ''}`); dolentes += errors.length > 0; };
const fitxers = (dir) => fs.readdirSync(path.join(ARREL, dir), { withFileTypes: true }).flatMap((e) => (/^(\.git|node_modules|_uploads)$/.test(e.name) ? [] : e.isDirectory() ? fitxers(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const tots = fitxers('.'), nostres = tots.filter((f) => /^(js|proves)\/.*\.m?js$/.test(f)), hiEs = (f) => fs.existsSync(path.join(ARREL, f));

// (js/package.json només hi és per això: sense el «type: module», Node dona per bo un mòdul amb errors)
prova('sintaxi', nostres.filter((f) => { try { execFileSync(process.execPath, ['--check', path.join(ARREL, f)], { stdio: 'pipe' }); return false; } catch { return true; } }));

// La funció de Supabase és JavaScript amb extensió .ts: es comprova com a mòdul
prova('sintaxi de la funció de la IA', (() => { try { execFileSync(process.execPath, ['--input-type=module', '--check'], { input: llegeix('supabase/functions/maryam/index.ts'), stdio: 'pipe' }); return []; } catch (e) { return [String(e.stderr).split('\n').find((l) => /Error/.test(l)) || 'no es pot llegir']; } })());

// Un enllaç trencat a la pàgina, als estils o en un import deixaria la web en blanc
const enllacos = [...llegeix('index.html').matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => ['index.html', m[1]])
  .concat([...llegeix('css/estil.css').matchAll(/url\(([^)]+)\)/g)].map((m) => ['css/estil.css', path.join('css', m[1])]))
  .concat(nostres.filter((f) => f.startsWith('js/')).flatMap((f) => [...llegeix(f).matchAll(/from '(\.[^']+)'/g)].map((m) => [f, path.join(path.dirname(f), m[1])])));
prova('tots els fitxers que es demanen hi són', enllacos.filter(([, a]) => !hiEs(a)).map(([de, a]) => `${de} demana ${a}`));

// El repositori és públic: cap clau secreta ni cap correu de debò
const textos = tots.filter((f) => !f.startsWith('vendor/') && /\.(m?js|ts|html|css|sql|md|yml|sh|py|txt)$|^_headers$/.test(f));
prova('cap clau secreta', textos.filter((f) => /sb_secret_[A-Za-z0-9]{6}|re_[A-Za-z0-9]{8,}_[A-Za-z0-9]{10}|GOCSPX-[\w-]{10}|sbp_[a-f0-9]{20}|"?role"?:\s*"service_role".*eyJ/.test(llegeix(f))));

prova('js/versio.js té un número', /export const VERSIO = \d+;/.test(llegeix('js/versio.js')) ? [] : ['no es troba «export const VERSIO = n;»']);
prova('els correus porten l\'enllaç a la pàgina', ['contrasenya', 'invitacio'].filter((c) => !llegeix(`correus/${c}.html`).includes('{{ .SiteURL }}/#contrasenya/{{ .TokenHash }}')));
prova('cap expressió regular que els iPad vells no entenguin', nostres.filter((f) => f.startsWith('js/') && /\(\?<[!=]/.test(llegeix(f).replace(/^\s*\/\/.*$/gm, ''))));

try { execFileSync(process.execPath, ['--test', path.join(ARREL, 'proves/text.test.mjs')], { stdio: 'pipe' }); prova('text dels problemes i dates', []); }
catch (e) { prova('text dels problemes i dates', [String(e.stdout).split('\n').filter((l) => /^\s*(not ok|✖)/.test(l)).slice(0, 4).join(' ') || 'no s\'ha pogut executar']); }
process.exit(dolentes ? 1 : 0);
