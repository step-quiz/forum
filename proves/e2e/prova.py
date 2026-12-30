"""Recorregut sencer amb navegadors de debò contra el banc local. S'executa amb ./banc.sh; vegeu proves/README.md."""
import asyncio, base64, hashlib, hmac, json, os, quopri, re, sys, urllib.error, urllib.parse, urllib.request
from playwright.async_api import async_playwright, expect

W = "http://localhost:8080"; CLAU = "sb_publishable_prova_prova"; SECRET = os.environ["SECRET"].encode()
CAPTURES = os.environ.get("CAPTURES")
bones = dolentes = 0

def prova(nom, cond, extra=""):
    global bones, dolentes
    bones += bool(cond); dolentes += not cond
    print(("  bé    " if cond else "  FALLA ") + nom + (f"   [{str(extra)[:300]}]" if not cond else ""), flush=True)

# ---------- Crides directes, com faria algú que se saltés la pàgina ----------
def b64(x): return base64.urlsafe_b64encode(x).rstrip(b"=")
def jwt(cos):
    s = b64(b'{"alg":"HS256","typ":"JWT"}') + b"." + b64(json.dumps(cos).encode())
    return (s + b"." + b64(hmac.new(SECRET, s, hashlib.sha256).digest())).decode()
SERVEI = jwt({"role": "service_role", "exp": 4000000000})
def crida(metode, ruta, cos=None, clau=CLAU):
    r = urllib.request.Request(W + ruta, method=metode, data=json.dumps(cos).encode() if cos is not None else None,
        headers={"apikey": CLAU, "Authorization": "Bearer " + clau, "Content-Type": "application/json", "Prefer": "return=representation"})
    try:
        with urllib.request.urlopen(r) as f: t = f.read(); return f.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e: t = e.read(); return e.code, (json.loads(t) if t else None)
# La IA, com la veu Claude: el connector MCP
MARYAM = os.environ.get("CLAU_MARYAM", "")
def mcp(metode, params=None, clau=MARYAM, id=1, verb="POST", cru=None, cap="Authorization"):
    cos = cru if cru is not None else json.dumps({"jsonrpc": "2.0", "method": metode, **({"id": id} if id is not None else {}), **({"params": params} if params is not None else {})}).encode()
    r = urllib.request.Request(W + "/functions/v1/maryam", method=verb, data=cos if verb == "POST" else None, headers={"Content-Type": "application/json", cap: ("Bearer " if cap == "Authorization" else "") + clau})
    try:
        with urllib.request.urlopen(r) as f: t = f.read(); return f.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e: t = e.read(); return e.code, (json.loads(t) if t else None)
def eina(nom, **a):
    r = mcp("tools/call", {"name": nom, "arguments": a})[1]["result"]; return r["content"][0]["text"]
def pendents(): return json.loads(eina("problemes_pendents"))
def banc(ruta): return urllib.request.urlopen(W + ruta).read()
def qui(email, name): banc("/__qui?" + urllib.parse.urlencode({"email": email, "name": name}))      # qui entrarà amb «Google»
def registra(email): return crida("POST", "/auth/v1/admin/users", {"email": email, "password": "una-de-ben-llarga-que-no-sap-ningu", "email_confirm": True}, SERVEI)[1]
def convida(email): return crida("POST", "/auth/v1/invite", {"email": email}, SERVEI)[1]
def usuaris(): return {u["email"]: u for u in crida("GET", "/auth/v1/admin/users", clau=SERVEI)[1]["users"]}
def identitats(id): return {i["provider"] for i in crida("GET", "/auth/v1/admin/users/" + id, clau=SERVEI)[1]["identities"]}
def testimoni(email, clau): return crida("POST", "/auth/v1/token?grant_type=password", {"email": email, "password": clau})[1].get("access_token")
def correus(): return json.loads(banc("/__correus"))
def darrer_correu():
    c = correus()[-1]; cap, cos = c["cos"].split("\n\n", 1)
    return c["a"], cap, quopri.decodestring(cos.encode()).decode("utf8", "replace")
def enllac(cos): return re.search(r'href="(http://localhost:8080/#contrasenya/[^"]+)"', cos)[1]

# Tot el que surt per la dreta de la pantalla i no és dins d'una zona que es pugui desplaçar
SURT = """() => { const max = document.documentElement.clientWidth, fora = [];
  for (const e of document.body.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.right <= max + 1 || e.closest('.katex-mathml, .salta')) continue;
    let p = e.parentElement, tallat = false;
    while (p && p !== document.body) { if (getComputedStyle(p).overflowX !== 'visible' && p.getBoundingClientRect().right <= max + 1) { tallat = true; break; } p = p.parentElement; }
    if (!tallat) fora.push(e.tagName + '.' + e.getAttribute('class') + ' ' + Math.round(r.right)); }
  return document.documentElement.scrollWidth > max ? ['pàgina ' + document.documentElement.scrollWidth, ...fora.slice(0, 3)] : fora.slice(0, 4); }"""

async def main():
    async with async_playwright() as p:
        nav = await p.chromium.launch(); queixes = []
        async def obre(nom, **kw):
            c = await nav.new_context(**{"locale": "ca-ES", "timezone_id": "Europe/Madrid", "viewport": {"width": 1180, "height": 860}, **kw})
            pg = await c.new_page(); pg.set_default_timeout(9000)
            pg.on("console", lambda m: queixes.append(f"{nom}: {m.text}") if m.type == "error" and "status of 4" not in m.text and "ERR_" not in m.text else None)
            pg.on("pageerror", lambda e: queixes.append(f"{nom}: {e}"))
            pg.on("dialog", lambda d: (queixes.append(f"{nom}: DIÀLEG {d.message}"), asyncio.ensure_future(d.dismiss())))
            return pg
        async def foto(pg, nom, sencera=True):
            if CAPTURES: os.makedirs(CAPTURES, exist_ok=True); await pg.wait_for_timeout(350); await pg.screenshot(path=f"{CAPTURES}/{nom}.png", full_page=sencera)
        async def entra(pg, email, clau):
            await pg.goto(W); await pg.get_by_label("Correu").fill(email); await pg.get_by_label("Contrasenya", exact=True).fill(clau)
            await pg.get_by_role("button", name="Entra", exact=True).click()
        async def dins(pg): await expect(pg.get_by_role("heading", name="Problemes", exact=True)).to_be_visible()
        async def boto_a(pg, nom): await pg.get_by_role("link", name=nom, exact=True).click()
        async def veu(pg, text): await expect(pg.get_by_text(text)).to_be_visible()
        boto = lambda pg, nom: pg.get_by_role("button", name=nom, exact=True)
        comentari = lambda pg: pg.get_by_label("El teu comentari", exact=True)
        fila = lambda pg, text: pg.locator(".comentaris li", has_text=text)

        print("1. Registre: només entra qui hi és")
        david, marta, pere = registra("david@institut.cat"), registra("marta.puig@institut.cat"), registra("pere@institut.cat")
        s, r = crida("POST", "/auth/v1/signup", {"email": "intrus@institut.cat", "password": "contrasenya-llarga"})
        prova("ningú no es pot donar d'alta pel seu compte", s == 422 and r.get("error_code") == "signup_disabled", (s, r))
        s, r = crida("GET", "/rest/v1/persones?select=*"); prova("sense entrar no es llegeix res", s in (401, 403), (s, r))
        r = crida("GET", "/rest/v1/persones?select=nom,rol&order=creat", clau=SERVEI)[1]
        prova("la primera persona és l'administradora i els noms surten del correu", r[:2] == [{"nom": "David", "rol": "admin"}, {"nom": "Marta Puig", "rol": "docent"}], r)

        print("2. Entrada amb contrasenya i amb Google")
        d = await obre("David"); await d.goto(W); await expect(d.get_by_role("heading", name="Fòrum de problemes")).to_be_visible(); await foto(d, "01-entrada")
        await entra(d, "david@institut.cat", "equivocada"); await veu(d, "no són correctes"); prova("contrasenya equivocada: ho explica", True)
        crida("PUT", "/auth/v1/admin/users/" + david["id"], {"password": "la-del-david"}, SERVEI)
        await entra(d, "david@institut.cat", "la-del-david"); await dins(d); await veu(d, "Encara no hi ha cap problema."); await foto(d, "02-buit"); prova("contrasenya bona: entra", True)
        m = await obre("Marta"); qui("marta.puig@institut.cat", "Marta Puig Serra"); await m.goto(W); await boto(m, "Entra amb Google").click(); await dins(m)
        await expect(m.get_by_role("link", name="Marta", exact=True)).to_be_visible(); us = usuaris()
        prova("Google amb un correu registrat: és el mateix usuari i n'agafa el nom", len(us) == 3 and us["marta.puig@institut.cat"]["id"] == marta["id"] and identitats(marta["id"]) == {"email", "gitlab"}, us)
        x = await obre("Intrús"); qui("intrus@gmail.com", "Intrús"); await x.goto(W); await boto(x, "Entra amb Google").click(); await veu(x, "Aquest correu no està registrat")
        prova("Google amb un correu no registrat: no entra, ho explica i no crea cap usuari", len(usuaris()) == 3 and "error" not in x.url, x.url); await foto(x, "03-no-registrat")

        print("3. Contrasenya oblidada")
        pe = await obre("Pere"); await pe.goto(W); await pe.get_by_role("button", name="primer cop").click(); await pe.get_by_label("Correu").fill("pere@institut.cat"); await boto(pe, "Envia'm l'enllaç").click()
        await veu(pe, "d'aquí a un minut hi trobaràs l'enllaç"); await foto(pe, "04-enllac"); a, cap, cos = darrer_correu()
        prova("arriba el correu en català, amb l'enllaç a la nostra pàgina", a == "pere@institut.cat" and "Tria la teva contrasenya" in cos and enllac(cos), cos)
        n = len(correus()); await pe.get_by_label("Correu").fill("ningu@institut.cat"); await boto(pe, "Envia'm l'enllaç").click(); await pe.wait_for_timeout(1000)
        prova("un correu no registrat no rep res, i la pàgina no ho delata", len(correus()) == n and await pe.get_by_text("Si aquest correu està registrat").is_visible())
        mobil = await obre("Mòbil del Pere", viewport={"width": 390, "height": 800}); await mobil.goto(enllac(cos)); await expect(mobil.get_by_role("heading", name="Tria la contrasenya")).to_be_visible(); await mobil.reload()
        await mobil.get_by_label("Contrasenya nova").fill("curta"); await boto(mobil, "Desa la contrasenya").click(); await veu(mobil, "com a mínim 8"); await foto(mobil, "05-contrasenya-mobil")
        await mobil.route("**/auth/v1/user", lambda r: r.abort()); await mobil.get_by_label("Contrasenya nova").fill("la-del-pere-2027"); await boto(mobil, "Desa la contrasenya").click(); await veu(mobil, "El fòrum no respon")
        await mobil.unroute("**/auth/v1/user"); await boto(mobil, "Desa la contrasenya").click(); await dins(mobil)
        prova("l'enllaç serveix en un altre aparell, no es gasta en obrir-lo i sobreviu a un tall de xarxa", "contrasenya" not in mobil.url, mobil.url)
        y = await obre("Enllaç gastat"); await y.goto(enllac(cos)); await y.get_by_label("Contrasenya nova").fill("una-altra-2027"); await boto(y, "Desa la contrasenya").click(); await veu(y, "ja s'ha fet servir o ha caducat")
        await boto(y, "Demana un altre enllaç").click(); await boto(y, "Torna a l'entrada").click(); await y.get_by_label("Correu").fill("pere@institut.cat"); await y.get_by_label("Contrasenya", exact=True).fill("la-del-pere-2027"); await boto(y, "Entra").click(); await dins(y)
        prova("amb un enllaç gastat, ho diu i des d'allà mateix es pot tornar a l'entrada i entrar", True)
        await entra(pe, "pere@institut.cat", "la-del-pere-2027"); await dins(pe); prova("la contrasenya nova serveix a l'ordinador", True)

        c = await obre("Plantilla per defecte"); await c.goto(W); await c.get_by_role("button", name="primer cop").click(); await c.get_by_label("Correu").fill("pere@institut.cat"); await boto(c, "Envia'm l'enllaç").click(); await veu(c, "d'aquí a un minut")
        hash_ = enllac(darrer_correu()[2]).split("contrasenya/")[1]; await c.goto(f"{W}/auth/v1/verify?token={hash_}&type=recovery&redirect_to={W}/")
        await expect(c.get_by_role("heading", name="Tria la contrasenya")).to_be_visible(); await c.get_by_label("Contrasenya nova").fill("la-del-pere-2027"); await boto(c, "Desa la contrasenya").click(); await dins(c)
        prova("amb el correu que Supabase envia per defecte també es pot triar, i val repetir la que ja tenia", "code" not in c.url, c.url)

        print("4. Invitacions, com les que envia el tauler de Supabase")
        nuria = convida("nuria.roca@institut.cat"); a, cap, cos = darrer_correu(); i = await obre("Núria"); await i.goto(enllac(cos))
        prova("la invitació arriba en català", a == "nuria.roca@institut.cat" and "Ja pots entrar" in cos, cos)
        await i.get_by_label("Contrasenya nova").fill("la-de-la-nuria"); await boto(i, "Desa la contrasenya").click(); await dins(i); await expect(i.get_by_role("link", name="Nuria", exact=True)).to_be_visible(); prova("amb l'enllaç tria la contrasenya i entra", bool(testimoni("nuria.roca@institut.cat", "la-de-la-nuria")))
        jan = convida("jan@institut.cat"); a, cap, cos = darrer_correu(); qui("jan@institut.cat", "Jan Vidal"); j = await obre("Jan"); await j.goto(W); await boto(j, "Entra amb Google").click(); await dins(j)
        await expect(j.get_by_role("link", name="Jan", exact=True)).to_be_visible(); prova("si en lloc de l'enllaç fa servir Google, també entra i és el mateix usuari", usuaris()["jan@institut.cat"]["id"] == jan["id"])
        convida("laia@institut.cat"); l = await obre("Laia"); await l.goto(W); await l.get_by_role("button", name="primer cop").click(); await l.get_by_label("Correu").fill("laia@institut.cat"); await boto(l, "Envia'm l'enllaç").click(); await veu(l, "d'aquí a un minut"); a, cap, cos = darrer_correu()
        await l.goto(enllac(cos)); await l.reload(); await l.get_by_label("Contrasenya nova").fill("la-de-la-laia"); await boto(l, "Desa la contrasenya").click(); await dins(l); prova("si la invitació li ha caducat, «És el primer cop» també li obre la porta", "contrasenya del f" in cap or "Tria la teva" in cos)

        print("5. Problemes")
        await d.get_by_role("link", name="Problema nou").click(); await boto(d, "Publica el problema").click(); await veu(d, "Posa-hi un títol."); await d.get_by_label("Títol").press_sequentially("Zeros de $100!$"); await expect(d.get_by_text("Posa-hi un títol.")).to_be_hidden(); prova("no es publica sense títol; ho diu, i l'avís se'n va en escriure'l", True)
        await d.get_by_label("Enunciat").fill("a"); await d.get_by_label("Títol").press("Enter"); await d.wait_for_timeout(300); prova("la tecla de retorn al títol no publica res a mitges", d.url.endswith("#nou"))
        await boto(d, "Cancel·la").click(); await dins(d); await boto(d, "Desfés").click(); await expect(d.get_by_label("Títol")).to_have_value("Zeros de $100!$"); prova("«Cancel·la» es pot desfer", True)
        await d.get_by_label("Títol").fill("La suma de $2027$ enters"); cu = lambda n: d.get_by_role("checkbox", name=n, exact=True); te = d.get_by_role("combobox", name="Temes"); op = d.locator(".suggeriments li"); fitxes = d.locator(".fitxes .etiqueta")
        await cu("2n ESO").check(); await cu("3r ESO").check(); await cu("ESO").check(); a = [await cu(x).is_checked() for x in ("ESO", "2n ESO", "3r ESO")]; await cu("3r ESO").check(); await cu("4t ESO").check(); prova("es poden triar diversos cursos, i una etapa en treu els seus", a == [True, False, False] and not await cu("ESO").is_checked() and await cu("4t ESO").is_checked(), a)
        await te.click(); await expect(op).to_have_count(6); prova("sense escriure res, suggereix els sis sentits", (await op.first.inner_text()).startswith("Sentit numèric")); await op.nth(2).click(); await expect(fitxes).to_have_text(["Sentit espacial×"]); prova("triat un sentit, suggereix els seus temes", "Teorema de Pitàgores" in await d.locator(".suggeriments").inner_text())
        await te.press_sequentially("Pit"); await expect(op.first).to_contain_text("Teorema de Pitàgores"); await foto(d, "05b-temes", False); await te.fill("t-pitàgores"); await expect(op.first).to_contain_text("Teorema de Pitàgores"); await expect(op.last).to_have_text("Cap d'aquests: crea «T-pitàgores»"); await te.press("Enter"); await expect(fitxes).to_have_count(2); prova("amb «t-pitàgores» i retorn, surt «Teorema de Pitàgores»", "Teorema de Pitàgores" in await fitxes.last.inner_text())
        await te.press("Backspace"); await d.get_by_role("button", name="Elimina Sentit espacial").click(); await expect(fitxes).to_have_count(0); await te.fill("Enters"); await te.press("ArrowDown"); await te.press("ArrowUp"); await te.press("Enter"); await expect(fitxes).to_have_text(["Nombres enters×"]); await te.fill("Problemes Cangur"); await op.last.click(); await expect(fitxes).to_have_count(2); prova("es treuen i es posen amb el teclat i amb el ratolí, i se'n pot crear una", True)
        await te.fill("a mitges"); await te.press("Tab"); await d.get_by_label("Enunciat").fill("x"); await boto(d, "Publica el problema").click(); await veu(d, "hi ha un text a mitges"); await te.fill(""); await te.press("Escape"); await expect(d.get_by_text("hi ha un text a mitges")).to_be_hidden(); prova("no es publica amb un tema a mig escriure", d.url.endswith("#nou"))
        await d.get_by_label("Enunciat").fill("La suma de $2027$ enters no negatius és $2026$. Quin és el valor més gran que pot tenir el seu producte?\n\nA) $2027$   B) $2026$   C) $1013$   D) $1$   E) $0$\n\n$$x_1+x_2+\\cdots+x_{2027}=2026$$")
        await d.get_by_label("Resposta").fill("E) $0$"); await d.get_by_label("Resolució").fill("Si cap no fos zero, tots serien com a mínim $1$ i la suma seria com a mínim $2027$. Per tant, n'hi ha algun que és $0$ i el producte és $0$.")
        await d.wait_for_timeout(400); prova("la previsualització compon les fórmules, també la del títol", await d.locator(".vista h2 .katex").count() == 1 and await d.locator(".vista .katex-display").count() == 1); await foto(d, "06-editor")
        await d.reload(); await veu(d, "Aquí tens el que havies deixat a mitges"); prova("si es tanca la pestanya, el problema a mig escriure es recupera", await d.get_by_label("Títol").input_value() == "La suma de $2027$ enters" and await cu("3r ESO").is_checked() and await fitxes.count() == 2)
        await boto(d, "Publica el problema").click(); await expect(d.locator("article h1 .katex")).to_be_visible(); pid = int(d.url.split("#p/")[-1])
        prova("el problema porta totes les etiquetes", await d.locator(".etiquetes .etiqueta").all_inner_texts() == ["3r ESO", "4t ESO", "Nombres enters", "Problemes Cangur"], await d.locator(".etiquetes .etiqueta").all_inner_texts())
        await expect(m.locator(f'a[href="#p/{pid}"]')).to_be_visible(); prova("la resta el veu a la llista a l'instant", True)
        prova("el títol de la pestanya no porta dòlars", await d.title() == "La suma de 2027 enters · Fòrum de problemes", await d.title())
        prova("la resposta i la resolució surten plegades", await d.locator(".mostres input").count() == 2 and await d.locator(".plec:visible").count() == 0)

        print("6. Comentaris a l'instant")
        await m.locator(f'a[href="#p/{pid}"]').click(); await veu(m, "Encara no hi ha comentaris")
        await comentari(m).fill("I si demanem que siguin **positius**? Llavors $x_i\\ge 1$ i no hi ha solució."); await expect(m.locator(".previa .katex")).to_be_visible(); await boto(m, "Envia").click()
        await expect(fila(d, "I si demanem")).to_be_visible(); prova("en David veu el comentari de la Marta sense recarregar", await d.locator(".comentaris li strong").first.inner_text() == "Marta Puig Serra")
        await comentari(d).fill("Bona idea."); await comentari(d).press("Control+Enter"); await expect(fila(m, "Bona idea.")).to_be_visible(); prova("Ctrl+Retorn envia", True)
        await d.get_by_label("Mostra la resposta").check(); await foto(d, "07-problema")
        await fila(m, "I si demanem").get_by_role("button", name="Edita").click(); await m.locator(".comentaris textarea").fill("I si han de ser positius?"); await boto(m, "Desa").click()
        await expect(fila(d, "I si han de ser positius?")).to_be_visible(); prova("editar un comentari propi arriba a l'instant i queda marcat", await d.locator(".comentaris li").first.get_by_text("editat").is_visible())
        prova("la resposta que en David tenia oberta hi continua", await d.locator("#resposta").is_visible() and await d.get_by_label("Mostra la resposta").is_checked() and not await d.locator("#resolucio").is_visible())
        prova("ningú no té botons als comentaris dels altres, tret de l'administració", await fila(m, "Bona idea.").get_by_role("button").count() == 0 and await fila(d, "positius").get_by_role("button", name="Elimina").count() == 1)
        await fila(m, "positius").get_by_role("button", name="Elimina").click(); await expect(d.locator(".comentaris li").first.get_by_text("Comentari eliminat")).to_be_visible(); prova("un comentari tret desapareix de les pantalles obertes", True)
        await boto(m, "Desfés").click(); await expect(fila(d, "I si han de ser positius?")).to_be_visible(); prova("i es pot desfer", True)
        await comentari(m).fill("A mig escriure"); await m.reload(); await expect(comentari(m)).to_have_value("A mig escriure"); prova("un comentari a mitges es conserva", True)
        tp = testimoni("pere@institut.cat", "la-del-pere-2027"); await d.wait_for_timeout(300); banc("/__talla")
        crida("POST", "/rest/v1/missatges", {"problema_id": pid, "autor_id": pere["id"], "text": "Escrit mentre no hi havia connexió"}, tp); await expect(fila(d, "Escrit mentre no hi havia")).to_be_visible(timeout=15000); prova("en recuperar la connexió, arriba el que s'ha escrit mentrestant", True)

        print("7. Codi maliciós i textos difícils")
        await comentari(m).fill('<img src=x onerror=alert(1)> $\\href{javascript:alert(2)}{clica}$ [x](javascript:alert(3)) <script>alert(4)</script>'); await boto(m, "Envia").click(); await expect(fila(d, "onerror")).to_be_visible(); await d.wait_for_timeout(300)
        prova("el que s'escriu surt com a text: ni etiquetes ni enllaços javascript", await d.locator(".comentaris img, .comentaris script, .comentaris a[href^=javascript]").count() == 0)
        llarg = "Vegeu https://www.exemple.cat/" + "una-adreca-molt-llarga-" * 8 + " i " + "paraulotallarguíssimasensecapespai" * 4 + ". Sabem que ($\\sqrt{1+2+3+4+5+6+7+8+9+10+11+12+13+14+15+16+17+18+19+20}$), i que $a+b+c+d+e+f+g+h+i+j+k+l+m+n+o+p+q+r+s+t+u+v+w+x+y+z=0$."
        await comentari(m).fill(llarg); await boto(m, "Envia").click(); await expect(fila(d, "Vegeu")).to_be_visible()

        print("8. Permisos, directament contra l'API")
        td, tm = testimoni("david@institut.cat", "la-del-david"), None
        for nom, met, ruta, cos in [
            ("editar un problema d'un altre", "PATCH", f"problemes?id=eq.{pid}", {"titol": "Segrestat"}),
            ("publicar un problema en nom d'un altre", "POST", "problemes", {"titol": "x", "enunciat": "x", "autor_id": david["id"]}),
            ("comentar en nom d'un altre", "POST", "missatges", {"problema_id": pid, "autor_id": david["id"], "text": "x"}),
            ("comentar com a IA", "POST", "missatges", {"problema_id": pid, "es_ia": True, "text": "x"}),
            ("comentar sense autor", "POST", "missatges", {"problema_id": pid, "text": "x"}),
            ("editar un comentari d'un altre", "PATCH", "missatges?id=eq.2", {"text": "x"}),
            ("esborrar problemes de debò", "DELETE", f"problemes?id=eq.{pid}", None),
            ("esborrar comentaris de debò", "DELETE", "missatges?id=gt.0", None),
            ("canviar-se el rol", "PATCH", f"persones?id=eq.{pere['id']}", {"rol": "admin"}),
            ("falsejar el recompte", "PATCH", f"problemes?id=eq.{pid}", {"comentaris": 99}),
            ("llegir la paperera dels comentaris", "GET", "paperera?select=*", None),
            ("canviar el rol per la funció", "POST", "rpc/canvia_docent", {"p_id": pere["id"], "p_rol": "admin", "p_actiu": True}),
            ("treure un comentari d'un altre per la funció", "POST", "rpc/treu_missatge", {"p_id": 2})]:
            s, r = crida(met, "/rest/v1/" + ruta, cos, tp); prova(f"un docent no pot {nom} ({s})", (400 < s < 500 and r.get("code") == "42501") or (s == 200 and r == [] and met == "PATCH"), (s, r))
        prova("un docent no veu els correus dels altres", crida("POST", "/rest/v1/rpc/llista_docents", {}, tp)[1] == [] and "@" not in json.dumps(crida("GET", "/rest/v1/persones?select=*", clau=tp)[1]))
        s, r = crida("POST", "/rest/v1/rpc/canvia_docent", {"p_id": david["id"], "p_rol": "docent", "p_actiu": True}, td); prova("l'última persona de l'administració no es pot treure", s >= 400 and "com a mínim" in r["message"], (s, r))

        print("9. Dues persones editen el mateix problema")
        await d.get_by_role("link", name="Edita", exact=True).click(); await expect(d.get_by_label("Títol")).to_have_value("La suma de $2027$ enters")
        crida("PATCH", f"/rest/v1/problemes?id=eq.{pid}", {"tema": "Nombres"}, td); await d.get_by_label("Títol").fill("La suma de molts enters"); await boto(d, "Desa els canvis").click()
        await veu(d, "Algú ha editat aquest problema mentre hi treballaves"); prova("no es trepitgen: avisa i conserva el text", await d.get_by_label("Títol").input_value() == "La suma de molts enters")
        await boto(d, "Cancel·la").click(); await expect(d.locator(".etiquetes")).to_contain_text("Nombres")

        print("10. Paperera")
        await boto(d, "Posa a la paperera").click(); await veu(m, "Aquest problema és a la paperera"); prova("qui el tenia obert ho veu, i ja no hi pot comentar", not await boto(m, "Envia").is_visible())
        s, r = crida("POST", "/rest/v1/missatges", {"problema_id": pid, "autor_id": pere["id"], "text": "x"}, tp); prova("tampoc per l'API", s == 403, (s, r))
        await veu(pe, "Encara no hi ha cap problema."); prova("i desapareix de la llista dels altres", True)
        for ruta in ("#paperera", "#", "#paperera", "#", "#paperera"): await d.evaluate("r=>{location.hash=r}", ruta); await d.wait_for_timeout(60)
        await expect(d.get_by_role("heading", name="Paperera")).to_be_visible(); await boto(d, "Recupera").click(); await expect(pe.locator(f'a[href="#p/{pid}"]')).to_be_visible(); prova("anar i venir de pressa no trenca res, i recuperar-lo el torna a la llista", True)

        print("11. Administració")
        await d.get_by_role("link", name="Docents").click(); await expect(d.get_by_role("cell", name="pere@institut.cat")).to_be_visible(); await foto(d, "08-docents")
        await d.get_by_role("row", name="Pere").get_by_role("button", name="Atura l'accés").click(); await expect(d.get_by_role("row", name="Pere").get_by_role("button", name="Torna-li l'accés")).to_be_visible()
        s, r = crida("GET", "/rest/v1/problemes?select=id", clau=tp); prova("un accés aturat deixa de llegir a l'instant, encara que la sessió sigui oberta", r == [], (s, r))
        await pe.reload(); await expect(pe.get_by_role("heading", name="El teu accés està aturat")).to_be_visible(); prova("i la pàgina ho explica", True)
        await d.get_by_role("row", name="Pere").get_by_role("button", name="Torna-li l'accés").click(); await expect(d.get_by_role("row", name="Pere").get_by_role("button", name="Atura l'accés")).to_be_visible(); await pe.reload(); await dins(pe); prova("tornar-li l'accés funciona", True)
        prova("un docent no veu la pàgina de docents", await m.get_by_role("link", name="Docents").count() == 0)
        async def altes(r): await r.fulfill(json={"external": {"gitlab": False, "email": True}, "disable_signup": False})
        o = await obre("Altes obertes"); await o.route("**/auth/v1/settings", altes); await o.goto(W); await expect(boto(o, "Entra")).to_be_visible(); prova("si Google encara no està configurat, el botó no surt", await o.get_by_role("button", name="Google").count() == 0)
        await entra(o, "david@institut.cat", "la-del-david"); await veu(o, "Ara mateix qualsevol es pot donar d'alta"); await foto(o, "09-altes-obertes", False); prova("si a Supabase les altes són obertes, l'administració ho veu a dalt de tot", True)

        print("12. Compte i sortida")
        await m.get_by_role("link", name="Marta", exact=True).click(); await expect(m.get_by_label("Nom")).to_have_value("Marta Puig Serra"); await m.get_by_label("Nom").fill("M. Puig"); await boto(m, "Desa el nom").click(); await expect(m.get_by_role("link", name="M. Puig")).to_be_visible(); await foto(m, "10-compte")
        await m.get_by_label("Contrasenya nova").fill("la-de-la-marta"); await boto(m, "Desa la contrasenya").click(); await veu(m, "Contrasenya desada."); tm = testimoni("marta.puig@institut.cat", "la-de-la-marta"); prova("qui entra amb Google es pot posar una contrasenya i serveix", bool(tm))
        MIDES = "() => ['h1','h2','.ajuda','label','.marca','#barra nav a'].map(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize))"
        n0 = await m.evaluate(MIDES); lletra = lambda n: m.get_by_role("radio", name=n)
        await lletra("Més gran").check(); n1 = await m.evaluate(MIDES); await foto(m, "10b-lletra-gran"); await lletra("Més petita").check(); n2 = await m.evaluate(MIDES)
        prova("un pas: 1 px a les mides de menys de 17 i 2 px a la resta", all(b - a == (2 if a >= 17 else 1) and a - c == (2 if a >= 17 else 1) for a, b, c in zip(n0, n1, n2)), (n0, n1, n2))
        await lletra("Més gran").check(); await m.reload(); await expect(lletra("Més gran")).to_be_checked(); prova("la mida es recorda", await m.evaluate(MIDES) == n1)
        await boto(m, "Surt").click(); await expect(boto(m, "Entra amb Google")).to_be_visible(); await m.wait_for_timeout(400)
        prova("en sortir no queda res al navegador, ni surt cap avís estrany", await m.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('forum:')).length") == 0 and await m.get_by_text("La sessió s'ha tancat").count() == 0)
        qui("marta.puig@institut.cat", "Marta Puig Serra"); await boto(m, "Entra amb Google").click(); await expect(m.get_by_role("link", name="M. Puig")).to_be_visible(); prova("el nom que ha triat no el canvia Google", True); prova("i quan torna a entrar, també la mida de lletra", await m.evaluate("getComputedStyle(document.querySelector('h1')).fontSize") == "28px"); prova("la dels altres no canvia", await d.evaluate("getComputedStyle(document.body).fontSize") == "16px")

        sense = await obre("Sense connexió directa"); await sense.route_web_socket("**/realtime/**", lambda ws: ws.close()); await sense.clock.install()
        await entra(sense, "david@institut.cat", "la-del-david"); await dins(sense); await sense.goto(W + f"/#p/{pid}"); await expect(sense.locator("article h1")).to_be_visible()
        crida("POST", "/rest/v1/missatges", {"problema_id": pid, "autor_id": pere["id"], "text": "Arriba igualment"}, tp); await sense.clock.run_for(31000); await expect(fila(sense, "Arriba igualment")).to_be_visible(); prova("si la xarxa talla la connexió directa, els comentaris arriben igualment en mig minut", True)
        CADUCA = "canvi => { const k = 'forum:sessio', s = { ...JSON.parse(localStorage.getItem(k)), expires_at: Math.floor(Date.now() / 1000) - 7200, ...canvi }; localStorage.setItem(k, JSON.stringify(s)); }"
        await m.evaluate(CADUCA, {}); await m.reload(); await dins(m); prova("l'endemà, amb la sessió caducada, es renova sola en obrir la pàgina", True)
        await m.evaluate(CADUCA, {"refresh_token": "xxxxxxxxxxxx"}); await m.reload(); await expect(boto(m, "Entra amb Google")).to_be_visible(); prova("i si ja no es pot renovar, surt la pàgina d'entrada", True)

        print("12b. La IA")
        prova("sense la clau, el connector no respon res", mcp("tools/list", clau="")[0] == 401 and mcp("tools/list", clau=MARYAM[:-1] + "x")[0] == 401 and mcp("tools/list", clau=CLAU)[0] == 401 and mcp("tools/list", clau=SERVEI)[0] == 401)
        s, r = mcp("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "x", "version": "1"}}); prova("es presenta com a servidor MCP", s == 200 and r["result"]["protocolVersion"] == "2025-06-18" and "tools" in r["result"]["capabilities"], r)
        prova("accepta els avisos i la clau per x-api-key, i no es trenca amb peticions estranyes", mcp("notifications/initialized", id=None)[0] == 202 and mcp("tools/list", cap="X-Api-Key")[0] == 200 and mcp("", cru=b"{")[0] == 400 and mcp("", cru=b"[]")[0] == 400 and mcp("", verb="GET")[0] == 405 and mcp("inventat")[1]["error"]["code"] == -32601)
        prova("té dues eines i prou", [e["name"] for e in mcp("tools/list")[1]["result"]["tools"]] == ["problemes_pendents", "respon"] and "error" in mcp("tools/call", {"name": "esborra", "arguments": {}})[1])
        for nom, ruta, cos in [("llegir els pendents", "pendents_ia", {}), ("respondre com la IA", "respon_ia", {"p_lectura": david["id"], "p_text": "x", "p_motiu": "x"}), ("aturar la IA", "encen_ia", {"p_encesa": False}), ("saber els noms de cada número", "torna_noms", {"p_text": "Persona 1", "p_persones": [david["id"]]})]:
            s, r = crida("POST", "/rest/v1/rpc/" + ruta, cos, tp); prova(f"un docent no pot {nom} ({s})", 400 < s < 500 and r["code"] in ("42501", "PGRST202"), (s, r))
        s, r = crida("GET", "/rest/v1/lectures_ia?select=*", clau=tp); prova("ni veure què ha llegit la IA", s == 403, (s, r))
        crida("POST", "/rest/v1/missatges", {"problema_id": pid, "autor_id": pere["id"], "text": "Ho deia la Marta Puig, i també en David (david@institut.cat). @Maryam, hi ha una altra manera?"}, tp)
        r = pendents(); pr = r["problemes"][0]; tot = json.dumps(r, ensure_ascii=False)
        prova("la IA rep el problema sencer, sap que és nou i que la criden", len(r["problemes"]) == 1 and pr["primer_cop"] and pr["et_criden"] and "producte" in pr["enunciat"] and pr["resposta"] == "E) $0$" and pr["comentaris"][-1]["nou"], tot[:400])
        prova("no hi surt cap nom ni cap correu de la gent del fòrum", not re.search(r"david|marta|puig|pere|nuria|laia|@institut", tot, re.I) and "Ho deia la Persona" in tot and "[correu]" in tot, re.findall(r"(?i).{20}(?:david|marta|puig|pere|nuria|laia|@institut).{20}", tot))
        qui_ = pr["comentaris"][-1]["qui"]; dol = eina("respon", lectura=pr["lectura"], text="Persona 99, hola", motiu="x"); prova("no pot inventar-se una persona", dol.startswith("No publicat"), dol)
        await d.goto(W + f"/#p/{pid}"); await expect(d.locator("article h1")).to_be_visible(); await veu(d, "escriu @Maryam")
        res = eina("respon", lectura=pr["lectura"], text=f"{qui_}, sí: si cap no és zero, la suma és com a mínim $2027$, i això és **massa**.", motiu=f"Contesto a {qui_}.")
        await expect(fila(d, "Pere, sí: si cap no és zero")).to_be_visible(); prova("contesta pel nom, i el comentari arriba a l'instant amb l'etiqueta IA", res == "Publicat." and await fila(d, "Pere, sí").locator(".ia").inner_text() == "IA" and await fila(d, "Pere, sí").locator("strong").first.inner_text() == "Maryam", res); await foto(d, "19-ia")
        prova("no pot tancar dues vegades la mateixa lectura", eina("respon", lectura=pr["lectura"], text="Un altre cop", motiu="x").startswith("No publicat"))
        prova("el que escriu ella no la torna a despertar", pendents()["problemes"] == [])
        crida("POST", "/rest/v1/missatges", {"problema_id": pid, "autor_id": pere["id"], "text": "Gràcies!"}, tp); r = pendents()["problemes"]; altra = pendents()["problemes"]
        prova("un comentari nou sí, i distingeix el que ja havia vist del que és nou", len(r) == 1 and not r[0]["primer_cop"] and not r[0]["et_criden"] and [c["nou"] for c in r[0]["comentaris"]].count(True) == 1 and r[0]["comentaris"][-2]["qui"] == "Tu", r)
        n = crida("GET", f"/rest/v1/problemes?select=comentaris&id=eq.{pid}", clau=tp)[1][0]["comentaris"]; res = eina("respon", lectura=r[0]["lectura"], text="", motiu="Només donen les gràcies.")
        prova("pot callar, i no publica res", "no hi dius res" in res and crida("GET", f"/rest/v1/problemes?select=comentaris&id=eq.{pid}", clau=tp)[1][0]["comentaris"] == n, res)
        prova("dues passades alhora no contesten dues vegades", eina("respon", lectura=altra[0]["lectura"], text="Doble", motiu="x").startswith("No publicat"))
        crida("PATCH", f"/rest/v1/problemes?id=eq.{pid}", {"tema": "Un altre tema"}, td); prova("canviar només el tema no la desperta", pendents()["problemes"] == [])
        crida("PATCH", f"/rest/v1/problemes?id=eq.{pid}", {"resposta": "E) zero"}, td); r = pendents()["problemes"]; prova("canviar la resposta sí", len(r) == 1); 
        for text, lect in (("x" * 4001, r[0]["lectura"]), ("hola", "no-és-una-lectura"), ("hola", david["id"])): prova(f"rebutja una resposta dolenta ({len(text)} caràcters)", re.match("No publicat|Falta", eina("respon", lectura=lect, text=text, motiu="x")))
        await d.goto(W + "/#docents"); await veu(d, "Està engegada."); await veu(d, "Contesto a Pere."); await veu(d, "Només donen les gràcies."); await foto(d, "20-docents-ia"); await boto(d, "Atura la IA").click(); await veu(d, "Està aturada: no llegeix res")
        prova("aturada, ni llegeix ni escriu", pendents() == {"encesa": False, "problemes": []} and eina("respon", lectura=r[0]["lectura"], text="hola", motiu="x").startswith("No publicat")); await boto(d, "Engega la IA").click(); await veu(d, "Està engegada.")
        await pe.goto(W + "/#"); await dins(pe); await expect(pe.locator(".nou", has_text="Nou")).to_be_visible(); await pe.locator(f'a[href="#p/{pid}"]').click(); await expect(pe.locator("article h1")).to_be_visible(); await pe.wait_for_timeout(400); prova("en un problema que no havia obert, són nous els comentaris dels altres i no els meus", await pe.locator(".nou-c").count() > 1 and await fila(pe, "Gràcies!").locator(".nou-c").count() == 0); await pe.go_back(); await dins(pe); prova("el que no he obert surt com a «Nou», i deixa de sortir-hi quan l'obro", await pe.locator(".nou").count() == 0)
        eina("respon", lectura=r[0]["lectura"], text="La resposta «zero» també és bona.", motiu="x"); await expect(pe.locator(".nou", has_text="Novetats")).to_be_visible(); await pe.get_by_label("Només el que és nou per a mi (1)").check(); prova("si la IA hi escriu, surt «Novetats» a l'instant", await pe.locator(".problemes > li").count() == 1); await pe.get_by_label("Només el que és nou").uncheck()
        await pe.locator(f'a[href="#p/{pid}"]').click(); await expect(fila(pe, "La resposta «zero»").locator(".nou-c")).to_be_visible(); prova("i a dins, només aquell comentari porta la marca «Nou»", await pe.locator(".nou-c").count() == 1)

        print("12c. Imatges")
        # Una foto de 3000×2000 amb dades amagades, feta aquí mateix, i un PNG transparent
        FES = "([w,a,t]) => { const c=document.createElement('canvas'); c.width=w; c.height=a; const x=c.getContext('2d'); if (t==='image/jpeg') { x.fillStyle='#7fa'; x.fillRect(0,0,w,a); } x.strokeStyle='#123'; x.lineWidth=w/80; x.beginPath(); x.moveTo(w*.1,a*.9); x.lineTo(w*.9,a*.9); x.lineTo(w*.3,a*.1); x.closePath(); x.stroke(); return c.toDataURL(t).split(',')[1]; }"
        jpg = base64.b64decode(await d.evaluate(FES, [3000, 2000, "image/jpeg"])); amagat = b"Exif\0\0GPS-DE-CASA"; jpg = jpg[:2] + b"\xff\xe1" + (len(amagat) + 2).to_bytes(2, "big") + amagat + jpg[2:]
        png = base64.b64decode(await d.evaluate(FES, [500, 400, "image/png"]))
        def fitxer(metode, ruta, clau=None, cos=None, tipus="image/png", **cap):
            r = urllib.request.Request(W + "/storage/v1/object/" + ruta, method=metode, data=cos, headers={"apikey": CLAU, "Content-Type": tipus, **({"Authorization": "Bearer " + clau} if clau else {}), **cap})
            try:
                with urllib.request.urlopen(r) as f: return f.status, f.headers.get("content-type"), f.read()
            except urllib.error.HTTPError as e: return e.code, "", e.read()
        DINS = "(e,[on,dades,tipus,nom,text]) => { const b=Uint8Array.from(atob(dades),c=>c.charCodeAt(0)), t=new DataTransfer(); t.items.add(new File([b],nom,{type:tipus})); if (text) t.setData('text/plain',text); const ev = on==='paste' ? new ClipboardEvent('paste',{clipboardData:t,bubbles:true,cancelable:true}) : new DragEvent('drop',{dataTransfer:t,bubbles:true,cancelable:true}); e.dispatchEvent(ev); return ev.defaultPrevented; }"
        VISTA = "e => new Promise(r => { const m = () => e.naturalWidth ? r([e.naturalWidth, e.naturalHeight, e.offsetWidth]) : setTimeout(m, 50); m(); })"
        s64 = lambda b: base64.b64encode(b).decode()
        await d.goto(W + f"/#edita/{pid}"); en = d.get_by_label("Enunciat"); await expect(en).to_have_value(re.compile("La suma")); await en.evaluate("e=>{e.focus();e.setSelectionRange(0,0)}")
        await d.locator(".camp", has=en).locator("input[type=file]").set_input_files({"name": "foto.jpg", "mimeType": "image/jpeg", "buffer": jpg})
        await expect(en).to_have_value(re.compile(r"^\[imatge:[a-z2-7]{12}\]\n")); nom1 = re.search(r"imatge:([a-z2-7]{12})", await en.input_value())[1]
        mides = await d.locator(".vista .imatge img").evaluate(VISTA); prova("el botó puja la imatge, la redueix i surt a la previsualització", mides[:2] == [1600, 1067], mides); await foto(d, "21-imatge-editor")
        s, tipus, cos = fitxer("GET", "imatges/" + nom1, tp); prova("el que es desa no porta les dades amagades de la foto", s == 200 and tipus == "image/webp" and b"GPS-DE-CASA" not in cos and len(cos) < 200000, (s, tipus, len(cos)))
        await boto(d, "Desa els canvis").click(); await expect(d.locator("article h1")).to_be_visible(); mides = await pe.locator("article .imatge img").evaluate(VISTA); prova("en Pere la veu a l'enunciat a l'instant", mides[0] == 1600 and mides[2] <= 520, mides)
        c = comentari(pe); await c.fill("Jo ho veig així:"); await c.evaluate("e=>e.setSelectionRange(99,99)"); prova("enganxar una captura la puja", await c.evaluate(DINS, ["paste", s64(png), "image/png", "image.png", ""])); await expect(c).to_have_value(re.compile(r"^Jo ho veig així:\n\[imatge:[a-z2-7]{12}\]\n$"))
        await c.fill((await c.input_value()).strip()[:-1] + " petita]"); await expect(pe.locator(".previa .imatge.petita")).to_be_visible(); await boto(pe, "Envia").click(); prova("i al comentari surt petita, a la pantalla dels altres", (await fila(d, "Jo ho veig així").locator(".imatge.petita img").evaluate(VISTA))[2] <= 260)
        prova("si enganxen text amb una foto del text, com fa el Word, val el text", not await c.evaluate(DINS, ["paste", s64(png), "image/png", "image.png", "Hola"]))
        await c.evaluate(DINS, ["drop", s64(png), "image/png", "figura.png", ""]); await boto(pe, "Envia").click(); await expect(pe.locator(".comentaris .imatge img")).to_have_count(2); await expect(c).to_have_value(""); prova("arrossegar-la també, i «Envia» espera que s'acabi de pujar", True)
        await c.evaluate(DINS, ["drop", s64(b"hola"), "application/pdf", "examen.pdf", ""]); await veu(pe, "Aquí només hi pots deixar imatges."); await c.evaluate(DINS, ["drop", s64(b"hola"), "image/png", "trencada.png", ""]); await veu(pe, "No s'ha pogut obrir «trencada.png»"); prova("un PDF o una imatge trencada no fan res, i ho diu", await c.input_value() == "")
        b = [fitxer("GET", "imatges/" + nom1)[0], fitxer("GET", "public/imatges/" + nom1)[0], fitxer("GET", "authenticated/imatges/" + nom1)[0]]; prova("sense haver entrat, ningú no veu cap imatge", all(x >= 400 for x in b), b)
        dolents = {"un fitxer HTML": ("POST", "abcdefghijkl", b"<script>", "text/html", {}), "un nom que no toca": ("POST", "../x", png, "image/png", {}), "un nom amb carpeta": ("POST", "a/abcdefghijkl", png, "image/png", {}), "una de 4 MB": ("POST", "abcdefghijkm", b"0" * 4000000, "image/png", {}), "canviar la d'un altre": ("PUT", nom1, png, "image/png", {}), "trepitjar-la": ("POST", nom1, png, "image/png", {"x-upsert": "true"})}
        for que, (metode, nom, cos_, tipus, cap) in dolents.items(): s, _, r = fitxer(metode, "imatges/" + nom, tp, cos_, tipus, **cap); prova(f"no deixa pujar {que} ({s})" if metode == "POST" else f"ni {que} ({s})", s >= 400, r[:200])
        fitxer("DELETE", "imatges/" + nom1, tp); prova("ni esborrar-la", fitxer("GET", "imatges/" + nom1, tp)[2] == cos)
        crida("POST", "/rest/v1/rpc/canvia_docent", {"p_id": pere["id"], "p_rol": "docent", "p_actiu": False}, td); b = fitxer("GET", "imatges/" + nom1, tp)[0], fitxer("POST", "imatges/abcdefghijkl", tp, png)[0]; crida("POST", "/rest/v1/rpc/canvia_docent", {"p_id": pere["id"], "p_rol": "docent", "p_actiu": True}, td); prova("amb l'accés aturat, ni veure'n ni posar-ne", min(b) >= 400, b)
        r = mcp("tools/call", {"name": "problemes_pendents", "arguments": {}})[1]["result"]["content"]; im = [x for x in r if x["type"] == "image"]; prova("la IA també les veu, cada una amb el seu nom", len(im) == 3 and im[0]["mimeType"] == "image/webp" and base64.b64decode(im[0]["data"]) == cos and nom1 in r[1]["text"], [x["type"] for x in r])
        for x in json.loads(r[0]["text"])["problemes"]: eina("respon", lectura=x["lectura"], text="", motiu="x")
        sf = await obre("Com un Safari"); await sf.add_init_script("const t=HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob=function(f,m,q){return t.call(this,f,m==='image/webp'?'image/png':m,q)}"); await entra(sf, "david@institut.cat", "la-del-david"); await dins(sf); await sf.goto(W + f"/#p/{pid}")
        await comentari(sf).evaluate(DINS, ["drop", s64(png), "image/png", "figura.png", ""]); await expect(comentari(sf)).to_have_value(re.compile("imatge:")); nom2 = re.search(r"imatge:([a-z2-7]{12})", await comentari(sf).input_value())[1]; prova("un Safari, que no sap fer WebP, la puja en PNG", fitxer("GET", "imatges/" + nom2, td)[1] == "image/png"); await comentari(sf).fill(""); await sf.context.close()
        s = await obre("Sense fase 4"); await entra(s, "david@institut.cat", "la-del-david"); await dins(s); await s.route("**/storage/v1/**", lambda r: r.fulfill(status=400, json={"statusCode": "404", "error": "Bucket not found", "message": "Bucket not found"})); await s.goto(W + f"/#p/{pid}"); await expect(s.get_by_text("[No s'ha pogut obrir la imatge]").first).to_be_visible()
        await comentari(s).evaluate(DINS, ["drop", s64(png), "image/png", "figura.png", ""]); await veu(s, "cal executar sql/fase-4.sql"); prova("si falta l'SQL de les imatges, ho diu i la resta funciona", True); await s.context.close()
        await foto(pe, "22-imatge-comentari")

        print("13. Llista llarga, pantalles petites i versió nova")
        MOSTRES = [("Encaixades", "1r ESO", "Comptar", "En una festa, tothom ha encaixat la mà amb tothom una sola vegada. Hi ha hagut $66$ encaixades. Quanta gent hi havia?"),
            ("Les agulles del rellotge", "2n ESO", "Angles", "Quin angle formen les agulles d'un rellotge a un quart de quatre?"),
            ("Quants zeros té $100!$ al final?", "4t ESO", "Divisibilitat", "Calcula en quants zeros acaba $100!$.\n\n" + "Pista: compta quantes vegades hi surt el factor $5$, i pensa si cal comptar també el factor $2$. " * 7),
            ("Un quadrat dins d'un cercle", "2n Batx", "Geometria", "Un quadrat de costat $a$ està inscrit en un cercle. Calcula l'àrea de la part del cercle que queda fora del quadrat:\n$$A=\\pi\\left(\\frac{a\\sqrt2}{2}\\right)^2-a^2$$")]
        for k in range(12):
            titol, curs, tema, enunciat = MOSTRES[k % 4]; persona, clau = ((marta, tm), (pere, tp))[k % 2]
            crida("POST", "/rest/v1/problemes", {"titol": titol + (f" ({k // 4 + 1})" if k > 3 else ""), "curs": curs, "tema": tema, "enunciat": enunciat, "autor_id": persona["id"]}, clau)
        await d.goto(W + "/#"); await veu(d, "13 problemes"); await foto(d, "11-llista"); altes = await d.locator(".tast").evaluate_all("l=>l.map(e=>e.offsetHeight)"); prova("de cada enunciat, a la llista en surten com a màxim dues línies", len(altes) == 13 and max(altes) <= 60 and "[imatge" not in await d.locator(".problemes").inner_text(), altes)
        await d.evaluate("window.scrollTo(0, 500)"); await d.wait_for_timeout(250); await d.locator('.problemes a[href^="#p/"]').nth(5).click(); await expect(d.locator("article h1")).to_be_visible(); dalt = await d.evaluate("scrollY")
        await d.go_back(); await veu(d, "13 problemes"); await d.wait_for_timeout(200); prova("un problema s'obre des de dalt i, en tornar enrere, la llista és on era", dalt == 0 and abs(await d.evaluate("scrollY") - 500) < 5, (dalt, await d.evaluate("scrollY")))
        crida("PATCH", f"/rest/v1/problemes?id=eq.{pid}", {"curs": "ESO", "tema": "Teorema de Pitàgores, Problemes Cangur"}, td); await expect(d.locator(".problemes")).to_contain_text("Problemes Cangur"); n = {}
        for c in ("ESO", "2n ESO", "Batxillerat", "1r Batx"): await d.get_by_label("Curs").select_option(c); await d.wait_for_timeout(80); n[c] = await d.locator(".problemes > li:not(.buit)").count()
        prova("un problema d'«ESO» surt a tots els seus cursos, i «ESO» els agafa tots", n == {"ESO": 10, "2n ESO": 4, "Batxillerat": 3, "1r Batx": 0}, n); await d.get_by_label("Curs").select_option(""); n = {}
        for t_ in ("Sentit espacial", "Sentit de la mesura", "Teorema de Pitàgores", "Problemes Cangur"): await d.get_by_label("Tema").select_option(t_); await d.wait_for_timeout(80); n[t_] = await d.locator(".problemes > li:not(.buit)").count()
        prova("filtrar per un sentit agafa els seus temes", n["Teorema de Pitàgores"] == 1 and n["Problemes Cangur"] == 1 and n["Sentit espacial"] >= 1, n); await d.get_by_label("Tema").select_option("")
        for x in ({"curs": "5è ESO"}, {"curs": "2n ESO,3r ESO"}, {"tema": "x" * 221}): s, r = crida("PATCH", f"/rest/v1/problemes?id=eq.{pid}", x, td); prova(f"la base de dades rebutja {list(x.values())[0][:12]} ({s})", s == 400, r)
        await d.get_by_label("Cerca").fill("geometria cercle"); await veu(d, "3 de 13"); noms = await d.locator(".problemes h2").all_inner_texts(); await d.locator(".problemes h2 a").first.click(); await boto_a(d, "Següent"); await expect(d.locator("article h1")).to_have_text(noms[1]); await boto_a(d, "Següent"); await expect(d.locator("article h1")).to_have_text(noms[2]); prova("«Següent» segueix la llista filtrada, i a l'últim no va enlloc", await d.locator(".veins [aria-disabled]").inner_text() == "Següent"); await d.get_by_role("link", name="Tots els problemes").click(); await veu(d, "3 de 13"); await d.get_by_label("Cerca").fill("algebra zzz"); await boto(d, "Elimina els filtres").click(); await veu(d, "13 problemes"); prova("la cerca troba per tema i enunciat, sense accents ni majúscules", True)
        for ample in (360, 700, 900):
            t = await obre(f"A {ample}", viewport={"width": ample, "height": 740}); await t.goto(W); await expect(boto(t, "Entra")).to_be_visible(); fora = {"entrada": await t.evaluate(SURT)}
            if ample == 360: await foto(t, "12-entrada-mobil")
            await entra(t, "david@institut.cat", "la-del-david"); await dins(t)
            for ruta, nom in (("", "13-llista-mobil"), (f"p/{pid}", "14-problema-mobil"), (f"edita/{pid}", "15-editor-mobil"), ("compte", "16-compte-mobil"), ("docents", "17-docents-mobil"), ("paperera", None)):
                await t.evaluate("r=>{location.hash=r}", ruta); await t.wait_for_timeout(600); fora[ruta] = await t.evaluate(SURT)
                if nom and ample == 360: await foto(t, nom)
            prova(f"a {ample} px res no surt de la pantalla", not any(fora.values()), {k: v for k, v in fora.items() if v})
        for pas in (1, -1):
            t = await obre(f"Lletra {pas}", viewport={"width": 360, "height": 740}); await t.add_init_script(f"localStorage.setItem('lletra:{david['id']}', '{pas}')"); await entra(t, "david@institut.cat", "la-del-david"); await dins(t); fora = {}
            for ruta in ("", f"p/{pid}", f"edita/{pid}", "compte", "docents"): await t.evaluate("r=>{location.hash=r}", ruta); await t.wait_for_timeout(500); fora[ruta] = await t.evaluate(SURT)
            prova(f"a 360 px, amb la lletra {'més gran' if pas > 0 else 'més petita'}, res no surt de la pantalla", not any(fora.values()), {k: v for k, v in fora.items() if v})
        fosc = await obre("Fosc", color_scheme="dark"); await entra(fosc, "pere@institut.cat", "la-del-pere-2027"); await dins(fosc); await fosc.goto(W + f"/#p/{pid}"); await expect(fosc.locator("article h1")).to_be_visible(); await foto(fosc, "18-problema-fosc")
        banc("/__versio?n=99"); await fosc.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await veu(fosc, "Hi ha una versió nova"); prova("avisa quan hi ha una versió nova", True); banc("/__versio?n=")
        prova("cap error a la consola ni cap bloqueig de seguretat", not queixes, queixes[:4])
        await nav.close()
    print(f"\n{bones} proves bé, {dolentes} fallen"); sys.exit(1 if dolentes else 0)

asyncio.run(main())
