"""Construit ../tuto-recherche.html (un seul fichier à coller dans Grist).

- icônes DSFR : reprises de ../recherche-agrements.html ;
- captures : img/*.jpg réduites à 1000 px et intégrées en WebP (base64).
Usage : python3 tuto-recherche/build.py
"""
import base64, io, json, pathlib
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
IMAGES = {
    "ecran": "1-vue-ensemble.jpg",
    "modifier": "2-modifier.jpg",
    "listeFiche": "3-affichage-liste-fiche.jpg",
    "listeSeule": "3-affichage-liste-seule.jpg",
    "ficheSeule": "3-affichage-fiche-seule.jpg",
    "eagre": "4-eagre.jpg",
    "comparaison": "5-comparaison.jpg",
    "personnaliser": "6-personnaliser.jpg",
}


def data_uri(path, width=1000):
    im = Image.open(path).convert("RGB")
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=62, method=6)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()


src = (HERE / "tuto-src.html").read_text(encoding="utf-8")
icons = "\n".join(
    l for l in (ROOT / "recherche-agrements.html").read_text(encoding="utf-8").splitlines()
    if l.startswith(".fr-icon-")
)
imgs = {k: data_uri(HERE / "img" / f) for k, f in IMAGES.items()}
out = src.replace("/*@@ICONS@@*/", icons).replace('"@@IMAGES@@"', json.dumps(imgs))
(ROOT / "tuto-recherche.html").write_text(out, encoding="utf-8")
print(f"tuto-recherche.html : {len(out) // 1024} Ko")
