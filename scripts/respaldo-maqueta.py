"""Regenera las imágenes fijas de la portada a partir de la maqueta 3D: la vista general (maqueta-*.webp) y cada equipo de cerca (equipos/*.webp).
Es lo que se ve mientras carga el 3D y lo que queda si el equipo no puede mostrarlo: correrlo cada vez que cambie la maqueta.

La vista general se toma SIN personas: aparecen ya caminando cuando el 3D releva a la imagen.

Uso:  npx vite --mode vistaprevia --port 5196      (en otra terminal)
      python scripts/respaldo-maqueta.py http://localhost:5196 [general]     (general: no rehace las de cada equipo)
Necesita Chrome con tarjeta gráfica, y playwright y Pillow en Python.
"""
import base64, io, sys
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

URL = sys.argv[1].rstrip("/")
DESTINO = Path(__file__).resolve().parent.parent / "src/components/portada"
ANCHO = 1450  # x2 = 2900 px
# Ficha: recuadro bajo de escritorio y recuadro normal (escritorio alto y celular), en puntos de pantalla.
FORMATOS = {"bajo": (800, 340), "normal": (640, 366)}

MONTAR = """
  const { montar } = await import("/src/components/portada/maqueta/motor.js");
  document.documentElement.style.background = document.body.style.background = "transparent";
  document.body.style.margin = 0;
  const css = document.createElement("style"); css.textContent = "canvas{position:absolute;inset:0;width:100%;height:100%}"; document.head.append(css);
  const $ = (i) => document.getElementById(i), foto = (l) => l.querySelector("canvas:not([data-relevo])").toDataURL();
  const caja = (id, w, h, dentro = "") => `<div id="${id}" style="position:relative;width:${w}px;height:${h}px"><canvas data-relevo></canvas>${dentro}</div>`;
"""
# La foto se toma en el instante en que la maqueta queda lista, en la misma pose que el 3D, para que nada salte al relevarla.
GENERAL = "async (ancho) => {" + MONTAR + """
  const { look, add, mul, RAD } = await import("/src/components/portada/maqueta/mate.js");
  const { TODO, GENERAL } = await import("/src/components/portada/maqueta/vistas.js");
  // proporción del encuadre general, para que la imagen calce exacta con el 3D en cualquier pantalla
  const t = [0, 1.5, 0], az = GENERAL.az * RAD, el = GENERAL.el * RAD, m = look(add(t, mul([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], 19)), t);
  const q = TODO.map((p) => { const e = (f) => m[f] * p[0] + m[4 + f] * p[1] + m[8 + f] * p[2] + m[12 + f]; return [e(0) / -e(2), e(1) / -e(2)]; });
  const lado = (i) => Math.max(...q.map((x) => x[i])) - Math.min(...q.map((x) => x[i])), alto = Math.round(ancho * lado(1) / lado(0));
  document.body.innerHTML = caja("l", ancho, alto, `<div id="e" style="position:absolute;inset:${100 * .12 / 1.24}%"></div><div id="p" hidden></div>`);
  return new Promise((ok, mal) => montar({ casa: $("l"), escenario: $("e"), puntos: $("p"), gente: false, alListo: () => ok(foto($("l"))), alFallar: () => mal(Error("sin 3D")) }));
}"""
EQUIPOS = "async (formatos) => {" + MONTAR + """
  const { EQUIPOS } = await import("/src/components/portada/maqueta/vistas.js");
  document.body.innerHTML = caja("l", 800, 400, '<div id="e" style="position:absolute;inset:0"></div><div id="p" hidden></div>') + Object.entries(formatos).map(([n, [w, h]]) => caja(n, w, h)).join("");
  const motor = await new Promise((ok, mal) => { const m = montar({ casa: $("l"), escenario: $("e"), puntos: $("p"), alListo: () => setTimeout(() => ok(m)), alFallar: () => mal(Error("sin 3D")) }); });
  const salen = {}, cuadros = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  for (const n in formatos) for (const id of EQUIPOS) {
    $(n).scrollIntoView(); motor.mudar($(n), id, { directo: true });
    for (let i = 0; i < 6; i++) await cuadros(); // ya abrió la puerta o encendió la luz, según el equipo
    salen[`${id}-${n}`] = await new Promise((r) => { motor.demo({}); requestAnimationFrame(() => r(foto($(n)))); });
  }
  return salen;
}"""


def imagen(url):
    return Image.open(io.BytesIO(base64.b64decode(url.split(",")[1]))).convert("RGBA")


def guarda(im, nombre, ancho, calidad):
    r = im if ancho == im.width else im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    f = DESTINO / nombre
    f.parent.mkdir(exist_ok=True)
    r.save(f, "WEBP", quality=calidad, alpha_quality=80, method=6)
    print(f.name, r.size, f.stat().st_size // 1024, "KB")


# la sombra del piso llega al borde: se desvanece en el margen (9 % por lado; la maqueta empieza en 9.7 %) para que no se note el corte
def orilla(n):
    r, m = Image.new("L", (n, 1)), n * .09
    r.putdata([round(255 * min(1, (i + .5) / m, (n - i - .5) / m)) for i in range(n)])
    return r


def desvanece(im):
    marco = ImageChops.multiply(orilla(im.width).resize(im.size), orilla(im.height).rotate(90, expand=True).resize(im.size))
    im.putalpha(ImageChops.multiply(im.getchannel("A"), marco))
    return im


with sync_playwright() as p:
    nav = p.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])

    def abre(ancho, **extra):
        pag = nav.new_page(viewport={"width": ancho, "height": 1300}, device_scale_factor=2, **extra)
        pag.goto(URL + "/")  # trae las letras de la página para los monitores
        pag.evaluate("document.fonts.ready.then(() => 0)")
        return pag

    grande = desvanece(imagen(abre(ANCHO).evaluate(GENERAL, ANCHO)))
    for ancho in (1200, 2200, 2900):
        guarda(grande, f"maqueta-{ancho}.webp", ancho, 84)
    guarda(desvanece(imagen(abre(860).evaluate(GENERAL, 860))), "maqueta-movil.webp", 1400, 84)  
    for nombre, url in ({} if "general" in sys.argv else abre(ANCHO, reduced_motion="reduce").evaluate(EQUIPOS, FORMATOS)).items():
        guarda(imagen(url), f"equipos/{nombre}.webp", 1280, 80)
    nav.close()
