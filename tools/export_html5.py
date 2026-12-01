#!/usr/bin/env python3
"""Export with the same GDJS WebAssembly exporter bundled in GDevelop Desktop."""
import argparse
import glob
import hashlib
import json
import os
import re
from pathlib import Path
import shutil
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def desktop_root(explicit):
    if explicit:
        return Path(explicit).resolve()
    if value := os.environ.get('GDEVELOP_RESOURCES'):
        return Path(value).resolve()
    for path in sorted(glob.glob('/tmp/.mount_gdevel*/resources')):
        if Path(path, 'app.asar').is_file() and Path(path, 'GDJS/Runtime/index.html').is_file():
            return Path(path)
    raise SystemExit('Откройте GDevelop Desktop или передайте --resources /путь/к/resources.')


def extract_lib(resources, temp):
    with (resources / 'app.asar').open('rb') as archive:
        _, header_size, _, json_size = struct.unpack('<4I', archive.read(16))
        index = json.loads(archive.read(json_size))
        for name in ('libGD.js','libGD.wasm'):
            file = index['files']['www']['files'][name]
            archive.seek(8 + header_size + int(file['offset']))
            (temp / name).write_bytes(archive.read(file['size']))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--resources')
    args = parser.parse_args()
    resources = desktop_root(args.resources)
    temp = ROOT / '.work' / 'export'
    temp.mkdir(parents=True, exist_ok=True)
    extract_lib(resources, temp)
    program = resources.parent / 'gdevelop'
    command = [str(program)] if program.is_file() else [shutil.which('node') or 'node']
    env = dict(os.environ, ELECTRON_RUN_AS_NODE='1')
    out = temp / 'web'
    subprocess.run([*command, str(ROOT/'tools/export_html5.cjs'), str(temp),
                    str(resources/'GDJS'), str(out), str(ROOT/'UknownPlanet.json')],
                   cwd=ROOT, env=env, check=True)
    index = out / 'index.html'
    if not index.is_file():
        raise SystemExit('Экспортёр не создал index.html.')
    html = index.read_text()
    html = html.replace('<html>', '<html lang="ru">', 1)
    html = html.replace('<meta charset="UTF-8"/>','<meta charset="UTF-8"/>\n    <title>Робот на неизвестной планете</title>\n    <link rel="icon" href="icon.png">',1)
    html = html.replace('margin: 0;', 'margin: 0;\n            touch-action: none;\n            overscroll-behavior: none;',1)
    html = html.replace('game.getRenderer().createStandardCanvas',
                        'game.enableMetrics(false);\n        game.getRenderer().createStandardCanvas',1)
    renderer = out / 'pixi-renderers/runtimegame-pixi-renderer.js'
    code = renderer.read_text()
    # Older GDJS builds call these APIs without checking browser support.
    code = code.replace('window.screen.orientation.lock(', 'window.screen.orientation.lock?.(')
    code = code.replace('window.screen.orientation.unlock()', 'window.screen.orientation.unlock?.()')
    code = re.sub(r'("touchcancel",function\((\w+)\)\{[^{}]*\{if\()(\w+\.preventDefault\(\))',
                  lambda match: f'{match[1]}{match[2]}.cancelable&&{match[3]}',code)
    renderer.write_text(code)

    def version_script(match):
        name = match[1]
        digest = hashlib.sha256((out / name).read_bytes()).hexdigest()[:12]
        return f'<script src="{name}?v={digest}"'

    index.write_text(re.sub(r'<script src="([^"?]+\.js)"', version_script, html))
    manifest = out / 'manifest.webmanifest'
    if manifest.is_file():
        metadata = json.loads(manifest.read_text())
        metadata['short_name'] = 'Неизвестная планета'
        metadata['icons'] = [{'src':'icon.png','sizes':'192x192','type':'image/png'}]
        manifest.write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n')

    for license_file in (ROOT / 'assets/fonts').glob('*-LICENSE.txt'):
        shutil.copy2(license_file,out/license_file.name)
    if not (out/'icon.png').is_file():
        shutil.copy2(ROOT/'assets/images/icon.png',out/'icon.png')
    # Keep the current complete export available until the new one succeeds.
    dest = ROOT/'dist'
    previous = temp/'previous'
    if previous.exists():
        shutil.rmtree(previous)
    if dest.exists():
        dest.rename(previous)
    try:
        out.rename(dest)
    except OSError:
        if previous.exists():
            previous.rename(dest)
        raise
    if previous.exists():
        shutil.rmtree(previous)
    print('HTML5 →',dest / 'index.html')


if __name__ == '__main__':
    main()
