"""Regenera la imagen fija de la portada (maqueta-1200/2200/2900.webp) a partir de la maqueta 3D.
Es lo que se ve mientras carga el 3D y lo que queda si el equipo no puede mostrarlo: correrlo cada vez que cambie la maqueta.

Uso:  npx vite --mode vistaprevia --port 5196      (en otra terminal)
      python scripts/respaldo-maqueta.py http://localhost:5196
Necesita Chrome con tarjeta gráfica, y playwright y Pillow en Python.
"""
import io, sys
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

URL = sys.argv[1].rstrip("/")
DESTINO = Path(__file__).resolve().parent.parent / "src/components/portada"
ANCHO = 1450  # x2 = 2900 px

MONTA = """async (ancho) => {
  const { look, add, mul, RAD } = await import("/src/components/portada/maqueta/mate.js");
  const { TODO, GENERAL } = await import("/src/components/portada/maqueta/vistas.js");
  const { montar } = await import("/src/components/portada/maqueta/motor.js");
  // proporción del encuadre general, para que la imagen calce exacta con el 3D en cualquier pantalla
  const t = [0, 1.5, 0], az = GENERAL.az * RAD, el = GENERAL.el * RAD, m = look(add(t, mul([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], 19)), t);
  const q = TODO.map((p) => { const e = (f) => m[f] * p[0] + m[4 + f] * p[1] + m[8 + f] * p[2] + m[12 + f]; return [e(0) / -e(2), e(1) / -e(2)]; });
  const lado = (i) => Math.max(...q.map((x) => x[i])) - Math.min(...q.map((x) => x[i])), alto = Math.round(ancho * lado(1) / lado(0));
  document.documentElement.style.background = document.body.style.background = "transparent";
  document.body.style.margin = 0;
  document.body.innerHTML = `<div id="l" style="position:relative;width:${ancho}px;height:${alto}px"><div id="e" style="position:absolute;inset:${100 * .12 / 1.24}%"></div><div id="p"></div></div>`;
  const css = document.createElement("style"); css.textContent = "canvas{position:absolute;inset:0;width:100%;height:100%}"; document.head.append(css);
  const $ = (i) => document.getElementById(i);
  await new Promise((ok, mal) => montar({ lienzo: $("l"), escenario: $("e"), puntos: $("p"), altoFicha: () => 0, alListo: ok, alFallar: () => mal(Error("sin 3D")) }));
  return alto;
}"""

with sync_playwright() as p:
    nav = p.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
    pag = nav.new_page(viewport={"width": ANCHO, "height": 1300}, device_scale_factor=2, reduced_motion="reduce")
    pag.goto(URL + "/")  # trae las letras de la página para los monitores
    pag.evaluate("document.fonts.ready")
    alto = pag.evaluate(MONTA, ANCHO)
    pag.wait_for_timeout(300)
    assert alto <= 1300, "la ventana recortaría la imagen"
    crudo = pag.screenshot(clip={"x": 0, "y": 0, "width": ANCHO, "height": alto}, omit_background=True)
    nav.close()

im = Image.open(io.BytesIO(crudo)).convert("RGBA")
print("original", im.size)
# la sombra del piso llega al borde: se desvanece en el margen (9 % por lado; la maqueta empieza en 9.7 %) para que no se note el corte
def orilla(n):
    r, m = Image.new("L", (n, 1)), n * .09
    r.putdata([round(255 * min(1, (i + .5) / m, (n - i - .5) / m)) for i in range(n)])
    return r
marco = ImageChops.multiply(orilla(im.width).resize(im.size), orilla(im.height).rotate(90, expand=True).resize(im.size))
im.putalpha(ImageChops.multiply(im.getchannel("A"), marco))
for ancho in (1200, 2200, 2900):
    r = im if ancho == im.width else im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    f = DESTINO / f"maqueta-{ancho}.webp"
    r.save(f, "WEBP", quality=84, alpha_quality=80, method=6)
    print(f.name, r.size, f.stat().st_size // 1024, "KB")
