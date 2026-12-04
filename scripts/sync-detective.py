"""Synchronise la copie embarquée depuis le dépôt source Data Detective."""

import argparse
from pathlib import Path
from shutil import copy2

DESTINATION = Path(__file__).resolve().parents[1] / 'data-detective'
ROOT_FILES = (
    'README.md', 'audit.py', 'build_pages.py', 'calculation.py', 'corrections.py',
    'demo.json', 'detection.py', 'public_files.py', 'server.py', 'validation.py',
)
SOURCE_FOLDERS = {
    'hosted': {'.sql', '.ts'},
    'static': {'.css', '.html', '.js'},
    'tests': {'.js', '.py'},
}


def source_files(source):
    yield from (Path(name) for name in ROOT_FILES)
    for folder, extensions in SOURCE_FOLDERS.items():
        for path in sorted((source / folder).iterdir()):
            if path.is_file() and path.suffix in extensions:
                yield path.relative_to(source)


def content(file):
    return file.read_bytes().replace(b'\r\n', b'\n')


def sync(source, destination, check=False):
    updated = []
    for relative in source_files(source):
        src, dst = source / relative, destination / relative
        if not src.is_file() or not src.resolve().is_relative_to(source):
            raise ValueError(f'Fichier source invalide : {relative}')
        if dst.is_file() and content(src) == content(dst):
            continue
        updated.append(relative)
        if not check:
            dst.parent.mkdir(parents=True, exist_ok=True)
            copy2(src, dst)
    return updated


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repository', type=Path, help='Racine du dépôt Data Detective')
    parser.add_argument('--check', action='store_true', help='Vérifier sans modifier les fichiers.')
    args = parser.parse_args()
    source = (args.repository / 'data-detective').resolve()
    if source == DESTINATION or not (source / 'static' / 'workflow.js').is_file():
        parser.error('Indiquez le dépôt Data Detective autonome.')
    try:
        updated = sync(source, DESTINATION, args.check)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    for path in updated:
        print(f'{"À synchroniser" if args.check else "Synchronisé"} : {path.as_posix()}')
    if args.check and updated:
        raise SystemExit(1)
    if not updated:
        print('La copie Data Detective est à jour.')


if __name__ == '__main__':
    main()
