"""Merge imported editions with the catalog on the publishing branch."""
import gzip
import json
from pathlib import Path
import re
import sys


def editions(path):
    return json.loads(gzip.decompress(path.read_bytes())) if path.exists() else {}


def glyphs(path):
    if not path.exists():
        return {}
    return dict(re.findall(r'<path id="(g[a-f0-9]+)" d="([A-Za-z0-9. ,+-]+)"/>', path.read_text()))


def merge(incoming, catalog):
    catalog.mkdir(parents=True, exist_ok=True)
    for file in sorted(incoming.glob('20[0-9][0-9].json.gz')):
        target = catalog / file.name
        translations = editions(target)
        for question_id, edition in editions(file).items():
            previous = translations.get(question_id, {})
            if any(previous.get(field) != edition.get(field) for field in ('fingerprint', 'answer', 'source')):
                previous = {}
            translations[question_id] = {**previous, **edition}
        target.write_bytes(gzip.compress(
            json.dumps(translations, ensure_ascii=False, separators=(',', ':')).encode(), mtime=0
        ))
        name = file.name.removesuffix('.json.gz') + '.svg'
        paths = glyphs(catalog / name) | glyphs(incoming / name)
        (catalog / name).write_text(
            '<svg xmlns="http://www.w3.org/2000/svg"><defs>'
            + ''.join(f'<path id="{key}" d="{value}"/>' for key, value in sorted(paths.items()))
            + '</defs></svg>'
        )


if __name__ == '__main__':
    merge(*map(Path, sys.argv[1:]))
