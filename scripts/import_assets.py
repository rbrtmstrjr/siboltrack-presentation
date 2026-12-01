"""Copy everything the deck needs into assets/ so it works offline. Read-only on every source.

Usage (from siboltrack-pitch/):
    python -I scripts/import_assets.py --deps <folder with node_modules: reveal.js@5.1.0, lucide-static@0.460.0, @fontsource/poppins@5.1.0>

Sources:
  FishPin deck (read-only reference): reveal 5.1.0, gsap 3.12.5, Poppins + IBM Plex Mono TTF (OFL)
  npm (--deps): Reveal notes plugin, Lucide icons, Poppins 400 italic (fontsource, OFL)
  DICT hackathon project: mascot SVGs, logo marks, contour pattern, island outline, AI concept images
"""
import argparse
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent            # siboltrack-pitch/
PROJECT = ROOT.parent                                     # DICT hackathon/
FISHPIN = Path.home() / 'OneDrive' / 'Pictures' / 'FishPin Presentation'
ASSETS = ROOT / 'assets'

# every Lucide icon the slides use (index.html data-icon="..." and deck.js)
ICONS = sorted({
    'map-pin', 'landmark', 'smartphone', 'sparkles', 'badge-check', 'arrow-right', 'plane', 'navigation', 'crosshair', 'scan',
    'shield-check', 'check', 'shield-alert', 'shield', 'scale', 'flask-conical', 'user-round', 'wifi-off', 'locate-fixed', 'image-off',
    'sprout', 'timer', 'camera', 'refresh-cw', 'mountain', 'footprints', 'users-round', 'chart-column', 'chevron-right',
    'lock-keyhole', 'database', 'monitor', 'spell-check', 'tag', 'route', 'history', 'globe', 'list-checks', 'archive', 'undo-2',
    'message-circle-question', 'search-check', 'circle-help', 'file-up', 'fingerprint', 'circle-check', 'triangle-alert',
    'circle-x', 'award', 'x', 'list', 'keyboard',
})


def copy(src: Path, dst: Path):
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dst)
    return dst


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--deps', required=True, help='folder that holds node_modules/')
    nm = Path(ap.parse_args().deps) / 'node_modules'
    out = []

    # vendor (FishPin copies are the same versions: reveal 5.1.0, gsap 3.12.5)
    out += [copy(FISHPIN / 'assets/vendor/reveal/reveal.js', ASSETS / 'vendor/reveal/reveal.js'),
            copy(FISHPIN / 'assets/vendor/reveal/reveal.css', ASSETS / 'vendor/reveal/reveal.css'),
            copy(FISHPIN / 'assets/vendor/gsap/gsap.min.js', ASSETS / 'vendor/gsap/gsap.min.js'),
            copy(nm / 'reveal.js/plugin/notes/notes.js', ASSETS / 'vendor/reveal/plugin/notes/notes.js')]

    # fonts (OFL)
    for f in ['Poppins_400Regular.ttf', 'Poppins_500Medium.ttf', 'Poppins_600SemiBold.ttf', 'Poppins_700Bold.ttf',
              'IBMPlexMono_500Medium.ttf', 'IBMPlexMono_600SemiBold.ttf', 'OFL-Poppins.txt', 'OFL-IBM-Plex-Mono.txt']:
        out.append(copy(FISHPIN / 'assets/brand/fonts' / f, ASSETS / 'fonts' / f))
    out.append(copy(nm / '@fontsource/poppins/files/poppins-latin-400-italic.woff2', ASSETS / 'fonts/Poppins_400Italic.woff2'))

    # brand
    logo = PROJECT / 'siboltrack-dashboard/docs/design/brand/logo'
    # contour.svg and the real app screens are exported from Figma by the bridge (design/pitch/export/, see README):
    # the contour tile is page 04's "Contour · canopy" recoloured to border/on-brand (#22A04F), exactly as the pitch pages draw it
    figma = PROJECT / 'design/pitch/export'
    out += [copy(logo / 'logo-mark-reversed.svg', ASSETS / 'brand/logo-mark-reversed.svg'),
            copy(logo / 'logo-mark-primary.svg', ASSETS / 'brand/logo-mark-primary.svg'),
            copy(figma / 'brand/contour-on-brand.svg', ASSETS / 'brand/contour.svg'),
            # DENR logo, shown as the challenge owner (public domain; source in brand/partners/README.md)
            copy(PROJECT / 'brand/partners/denr-logo.svg', ASSETS / 'brand/denr-logo.svg')]
    # the Q&A pages draw the same tile on paper in green/200 (#B1EAC2), as the Figma kit does (SP.qslide)
    paper = ASSETS / 'brand/contour-paper.svg'
    paper.write_text((figma / 'brand/contour-on-brand.svg').read_text(encoding='utf-8').replace('#22A04F', '#B1EAC2'), encoding='utf-8')
    out.append(paper)
    for png in sorted((figma / 'screens').glob('*.png')):
        out.append(copy(png, ASSETS / 'img/screens' / png.name))
    # slide 05 planted: the app's recorder screen and the two card graphics (design/pitch/assets-05a/, from Figma node 126:5575)
    a05 = PROJECT / 'design/pitch/assets-05a'
    out += [copy(a05 / 'h3-recorder@2x.png', ASSETS / 'img/screens/m-h3.png'),
            copy(a05 / 'card-before.svg', ASSETS / 'img/05a-card-before.svg'),
            copy(a05 / 'card-now.svg', ASSETS / 'img/05a-card-now.svg')]
    isl = json.loads((PROJECT / 'design/mobile/assets/island.json').read_text(encoding='utf-8'))
    island = ASSETS / 'brand/island.svg'
    island.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {isl["W"]} {isl["H"]}"><path d="{isl["path"]}"/></svg>', encoding='utf-8')
    # island.js: the coastline as data, so deck.js can draw it inline (fetch is blocked over file://)
    (ASSETS / 'brand/island.js').write_text('/* Marinduque coastline (OpenStreetMap contributors), from design/mobile/assets/island.json */\nwindow.ISLAND = '
                                            + json.dumps(isl) + ';\n', encoding='utf-8')
    out.append(island)

    # Sibol as Butil, the bean: 13 status states + 10 feelings (generated by brand/mascot-sibol/generate_mascots_butil.py)
    old = {p.name for p in (ASSETS / 'mascot').glob('sibol_*.svg')}
    for svg in sorted((PROJECT / 'brand/mascot-sibol/butil').glob('sibol_*.svg')):
        out.append(copy(svg, ASSETS / 'mascot' / svg.name))
        old.discard(svg.name)
    for name in old:  # a state the generator no longer makes
        (ASSETS / 'mascot' / name).unlink()

    # AI concept images (labelled on every slide that uses them)
    for name in ['03-seedling-closeup.jpg', '04b-after-year3.jpg', '09-girl-seedling.jpg']:
        out.append(copy(PROJECT / 'brand/imagery-ai-concepts' / name, ASSETS / 'img' / name))

    # Lucide icons as inline SVG strings
    icons = {}
    for name in ICONS:
        svg = (nm / 'lucide-static/icons' / f'{name}.svg').read_text(encoding='utf-8')
        svg = svg[svg.index('<svg'):].replace('\n', '').replace('  ', ' ')
        icons[name] = svg
    js = ASSETS / 'icons.js'
    js.write_text('/* Lucide 0.460 (ISC), generated by scripts/import_assets.py */\nwindow.ICONS = ' + json.dumps(icons, indent=0) + ';\n', encoding='utf-8')
    out.append(js)

    print(f'copied {len(out)} files into {ASSETS}')


if __name__ == '__main__':
    main()
