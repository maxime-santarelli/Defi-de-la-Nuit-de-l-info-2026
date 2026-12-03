"""Prepare only the public assets of MÉMORIA and Data Detective for GitHub Pages."""

import argparse
from pathlib import Path
from shutil import copy2, copytree

DETECTIVE = Path(__file__).resolve().parent
ROOT = DETECTIVE.parent
DETECTIVE_FILES = ('style.css', 'engine.js', 'workflow.js', 'browser-api.js', 'remote-api.js', 'ui.js')
MUSEUM_FOLDERS = ('assets', 'css', 'js')
DEFAULT_MUSEUM = 'https://mastr00.github.io/nuit-info-2026-pages/'


def build_detective(output, museum_url):
    output.mkdir(parents=True, exist_ok=True)
    for filename in DETECTIVE_FILES:
        copy2(DETECTIVE / 'static' / filename, output / filename)
    copy2(DETECTIVE / 'demo.json', output / 'demo.json')
    index = (DETECTIVE / 'static' / 'index.html').read_text(encoding='utf-8')
    index = index.replace('data-backend="server"', 'data-backend="browser"', 1)
    if museum_url != '../':
        index = index.replace('href="../"', f'href="{museum_url}"', 1)
    (output / 'index.html').write_text(index, encoding='utf-8')


def build_museum(output):
    museum = ROOT / 'memoria'
    copy2(museum / 'index.html', output / 'index.html')
    for folder in MUSEUM_FOLDERS:
        copytree(museum / folder, output / folder)
    build_detective(output / 'detective', '../')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=('museum', 'detective', 'preview'))
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists() and (not output.is_dir() or any(output.iterdir())):
        parser.error('Le dossier de sortie doit être vide.')
    output.mkdir(parents=True, exist_ok=True)
    if args.kind == 'detective':
        build_detective(output, DEFAULT_MUSEUM)
    else:
        build_museum(output)
        if args.kind == 'preview':
            build_detective(output / 'data-detective', '../')
    (output / '.nojekyll').touch()
    copy2(ROOT / 'LICENSE', output / 'LICENSE')


if __name__ == '__main__':
    main()
