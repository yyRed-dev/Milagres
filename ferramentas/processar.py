# Gera as imagens do site (public/imgs/) a partir das artes originais (imgs/Oficiais/).
# Uso, dentro da pasta do projeto:   pip install pillow numpy scipy
#                                    python ferramentas/processar.py
# Depois copie as caixas impressas no final para public/js/config.js.
import sys, json
from PIL import Image, ImageFilter
import numpy as np
Image.MAX_IMAGE_PIXELS=None
SRC="imgs/Oficiais/"
OUT="public/imgs/"
LW, LH = 3840, 2160
SW, SH = 8640, 4860
K = LW / SW  # 4/9

itens = {  # id: (camada pessoa, camada presente)
 "lankaster": ("Lankster", "Presente Lankaster"),
 "balu": ("Balu", "Presente Balu"),
 "hunter": ("Hunter", "Presente Hunter"),
 "euli": ("Eulli", "Presente Euli"),
 "fireen": ("Fireen", "Presente Fireen"),
 "red": ("Red", "Presente Red"),
}

def limpar(im):
    a = im.getchannel("A")
    import scipy.ndimage as nd
    forte = np.array(a) >= 40
    rot, n = nd.label(forte)
    if n > 1:
        tam = nd.sum(forte, rot, range(1, n + 1))
        manter = np.isin(rot, 1 + np.where(tam >= tam.max() * 0.01)[0])
        forte = forte & manter
    forte = Image.fromarray((forte * 255).astype(np.uint8))
    perto = forte.filter(ImageFilter.MaxFilter(9))          # ~4px em volta do contorno
    arr = np.minimum(np.array(a), np.array(perto))
    im.putalpha(Image.fromarray(arr))
    return im

def camada(nome, saida):
    im = limpar(Image.open(SRC + nome + ".png").convert("RGBA"))
    x0, y0, x1, y1 = im.getchannel("A").getbbox()
    x0 = max(0, (x0 - 9) // 9 * 9); y0 = max(0, (y0 - 9) // 9 * 9)
    x1 = min(SW, -(-(x1 + 9) // 9) * 9); y1 = min(SH, -(-(y1 + 9) // 9) * 9)
    rec = im.crop((x0, y0, x1, y1)).convert("RGBa")
    w, h = round((x1 - x0) * K), round((y1 - y0) * K)
    rec = rec.resize((w, h), Image.LANCZOS).convert("RGBA")
    rec.save(OUT + saida + ".webp", "WEBP", quality=88, method=6)
    return [round(x0 * K), round(y0 * K), w, h], im.crop((x0, y0, x1, y1))

cfg = {}
for id_, (p, g) in itens.items():
    caixa, _ = camada(p, id_)
    caixaP, recP = camada(g, "presente-" + id_)
    # miniatura do presente para o pop-up
    t = recP.copy().convert("RGBa"); t.thumbnail((420, 300), Image.LANCZOS); t = t.convert("RGBA")
    t.save(OUT + "mini-" + id_ + ".webp", "WEBP", quality=88, method=6)
    cfg[id_] = {"caixa": caixa, "caixaPresente": caixaP}
    print(id_, caixa, caixaP, file=sys.stderr)

f = Image.open(SRC + "Arte Fundo Vazio Euller Natal.png").convert("RGB").resize((LW, LH), Image.LANCZOS)
f.save(OUT + "fundo.webp", "WEBP", quality=84, method=6)
f.resize((640, 360), Image.LANCZOS).save(OUT + "fundo-mini.webp", "WEBP", quality=70)
print(json.dumps(cfg, indent=1))
