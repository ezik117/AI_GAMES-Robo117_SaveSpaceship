#!/usr/bin/env python3
"""Prepare a classic GDevelop HTML5 export for a case-insensitive FTP host."""

import argparse
from collections import defaultdict
import hashlib
from html import unescape
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import shutil
import tempfile
from urllib.parse import unquote, urlsplit


OUTPUT = 'narod_ready'
REPORT = 'narod_report.md'
HELPER = 'prepare_narod.py'
TEXT_TYPES = {'.html', '.htm', '.js', '.mjs', '.css', '.json', '.webmanifest', '.xml', '.svg', '.txt', '.map'}
SAFE_NAME = re.compile(r'[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?\Z')
MAP_DIRECTIVE = re.compile(r'(?m)^\s*//[#@]\s*sourceMappingURL=(\S+)[ \t]*(?:\r?\n|$)')
CSS_URL = re.compile(r'''(?i)(url\(\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'()]+))(\s*\))''')
CSS_IMPORT = re.compile(r'''(?i)@import\s+(?:"([^"]*)"|'([^']*)')''')
FRAME = re.compile(r'Male Character 4_Walking (Down|Left|Right|Up)_(\d+)\.png', re.I)
PROJECT_DATA = re.compile(r'\bgdjs\.projectData\s*=\s*')
DYNAMIC_GAME_LOAD = re.compile(r'\b(?:fetch|import|XMLHttpRequest|Worker|importScripts)\s*\(|\.src\s*=')


AD_CSS = """/* prepare_narod: advertisement visibility */
body > div:has(.vmainadsdvcl),
#v_u_ablock_toplink,
#v_u_ablock_bottomlink,
a.a-buttons.yt-but.a-yt,
a[href="https://bit.ly/45UzrVn"] {
    display: none !important;
}
"""

WRAPPER = """<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Game</title>
    <style>
        html, body {
            width: 100%; height: 100%; margin: 0; padding: 0;
            overflow: hidden; background: black;
        }
        #gameFrame {
            display: block; width: 100vw; height: 100vh;
            height: 100dvh; border: none;
        }
    </style>
</head>
<body>
    <iframe id="gameFrame" src="game.html" allowfullscreen></iframe>
</body>
</html>
"""


def add_ad_css(source):
    """Append the tested CSS without replacing GDevelop's existing rules."""
    if AD_CSS.strip() in source:
        return source
    head_end = re.search(r'</head\s*>', source, re.I)
    if not head_end:
        raise ValueError('Expected a closing head tag in GDevelop HTML')
    styles = list(re.finditer(r'<style(?:\s[^>]*)?>.*?</style\s*>',
                              source[:head_end.start()], re.I | re.S))
    # Use the last ordinary style block in the head; otherwise add one.
    for match in reversed(styles):
        opening = match.group().split('>', 1)[0]
        if re.search(r'\b(?:media|disabled|type)\s*(?:=|$)', opening, re.I):
            continue
        closing = re.search(r'</style\s*>$', match.group(), re.I)
        pos = match.start() + closing.start()
        return source[:pos] + '\n' + AD_CSS + source[pos:]
    pos = head_end.start()
    return source[:pos] + '<style>\n' + AD_CSS + '</style>\n' + source[pos:]


def create_game_wrapper(stage):
    index = stage / 'index.html'
    game = stage / 'game.html'
    if any(p.name.casefold() == 'game.html' for p in stage.iterdir()):
        raise ValueError('game.html already exists; refusing to overwrite it')
    original = index.read_bytes()
    encoding = 'utf-8-sig' if original.startswith(b'\xef\xbb\xbf') else 'utf-8'
    source = original.decode(encoding)
    if re.search(r'<iframe\b[^>]*\bid=["\']gameFrame["\']', source, re.I):
        raise ValueError('index.html is already a game wrapper; use the original export')
    index.rename(game)
    game.write_bytes(add_ad_css(source).encode(encoding))
    index.write_text(add_ad_css(WRAPPER), encoding='utf-8')


def safe(name):
    return len(name) <= 15 and SAFE_NAME.fullmatch(name) is not None


def valid_entry(path):
    return safe(path.name) and (not path.is_dir() or '.' not in path.name)


def shorter(path, used):
    name = path.name
    frame = FRAME.fullmatch(name)
    preferred = {
        'fontfaceobserver-font-manager': 'fontmgr',
        'object-capabilities': 'objcaps',
        'howler-sound-manager': 'soundmgr',
        'manifest.webmanifest': 'app.webmanifest',
    }.get(name)
    if frame:
        preferred = f'mc4w{frame[1][0].lower()}{int(frame[2]):02}.png'
    if preferred and safe(preferred) and preferred.casefold() not in used:
        return preferred

    suffix = path.suffix if path.is_file() else ''
    budget = 15 - len(suffix)
    if budget < 1 or not safe('a' + suffix):
        raise ValueError(f'Cannot preserve the extension of {path}')
    stem = re.sub(r'[^A-Za-z0-9_-]', '', name[:-len(suffix)] if suffix else name).lower()
    for attempt in range(256):
        digest = hashlib.sha256(f'{name}:{attempt}'.encode()).hexdigest()
        size = min(6, budget)
        candidate = stem[:budget - size] + digest[:size] + suffix
        if candidate.casefold() not in used:
            return candidate
    raise ValueError(f'Cannot allocate a unique short name for {path}')


def plan(root):
    paths = {}
    directories = set()

    def visit(parent, old_parent, new_parent):
        entries = sorted(parent.iterdir(), key=lambda p: (p.name.casefold(), p.name))
        if parent == root:
            entries = [p for p in entries if p.name not in {OUTPUT, REPORT, HELPER}]
        names = [p.name.casefold() for p in entries]
        if len(names) != len(set(names)):
            raise ValueError(f'Case-insensitive source name conflict in {parent}')
        used = {p.name.casefold() for p in entries if valid_entry(p)}
        for entry in entries:
            if entry.is_symlink() or not (entry.is_file() or entry.is_dir()):
                raise ValueError(f'Unsupported entry: {entry}')
            name = entry.name if valid_entry(entry) else shorter(entry, used)
            used.add(name.casefold())
            old = old_parent / entry.name
            new = new_parent / name
            paths[old] = new
            if entry.is_dir():
                directories.add(old)
                visit(entry, old, new)

    visit(root, PurePosixPath(), PurePosixPath())
    folded = {str(p).casefold() for p in paths.values()}
    if len(folded) != len(paths):
        raise ValueError('Case-insensitive destination path conflict')
    return paths, directories


def local_url(ref):
    ref = unescape(ref).replace(r'\/', '/')
    ref = re.sub(r'\\(?:u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2}))',
                 lambda m: chr(int(m[1] or m[2], 16)), ref)
    if not ref or ref.startswith(('#', '//')) or re.match(r'^[\w+.-]+:', ref):
        return None
    url = urlsplit(ref)
    if not url.path:
        return None
    return unquote(url.path), ref[len(url.path):]


class References:
    def __init__(self, paths, directories):
        self.paths = paths
        self.files = paths.keys() - directories
        self.directories = directories
        self.changed = defaultdict(set)
        for old, new in paths.items():
            if old.name != new.name:
                self.changed[old.name].add(old)

    def rewrite(self, ref, base, required=False, relative_only=False):
        parts = local_url(ref)
        if not parts:
            return ref
        path, suffix = parts
        # Script literals commonly resolve from the document. Stylesheets and
        # module imports can instead resolve relative to the containing file.
        bases = [base] if relative_only else [base, PurePosixPath()]
        if path.startswith('/'):
            bases = [PurePosixPath()]
        matches = {}
        for parent in bases:
            old = PurePosixPath(posixpath.normpath(str(parent / path.lstrip('/'))))
            if old in self.paths and (not required or old in self.files):
                matches[old] = parent
        if len(matches) > 1:
            if any(self.paths[old] != old for old in matches):
                raise ValueError(f'Ambiguous local URL {ref!r} from {base}')
            return ref
        if not matches:
            if required:
                raise ValueError(f'Missing local file {ref!r} from {base}')
            return ref
        old, parent = next(iter(matches.items()))
        target = self.paths[old]
        new_parent = self.paths.get(parent, parent)
        if target == old and new_parent == parent:
            return ref
        if path.startswith('/'):
            return '/' + str(target) + suffix
        short = posixpath.relpath(str(target), str(new_parent))
        if path.startswith('./') and not short.startswith('.'):
            short = './' + short
        return short + suffix

    def project_data(self, source):
        match = PROJECT_DATA.search(source)
        if not match:
            raise ValueError('data.js has no gdjs.projectData assignment')
        data, length = json.JSONDecoder().raw_decode(source[match.end():])
        resources = data['resources']['resources']
        names = {resource['name'] for resource in resources}
        if len(names) != len(resources):
            raise ValueError('Duplicate GDevelop resource IDs')
        for resource in resources:
            if local_url(resource['file']) is None:
                raise ValueError(f"GDevelop resource is not a local file: {resource['file']!r}")
            resource['file'] = self.rewrite(resource['file'], PurePosixPath(), required=True)
        # Animation image fields are resource IDs, not paths. Keep them and
        # the original attribution metadata intact.
        def verify_frames(value):
            if isinstance(value, dict):
                if 'sprites' in value and isinstance(value['sprites'], list):
                    for frame in value['sprites']:
                        if frame.get('image') and frame['image'] not in names:
                            raise ValueError(f"Unknown animation resource ID: {frame['image']}")
                for child in value.values():
                    verify_frames(child)
            elif isinstance(value, list):
                for child in value:
                    verify_frames(child)
        verify_frames(data)
        return source[:match.end()] + json.dumps(data, ensure_ascii=True, separators=(',', ':')) + source[match.end() + length:]

    def text(self, old, source):
        if old == PurePosixPath('data.js'):
            return self.project_data(source), 0
        removed = 0
        def map_directive(match):
            nonlocal removed
            url = local_url(match[1])
            if url and PurePosixPath(posixpath.normpath(str(old.parent / url[0]))) not in self.files:
                removed += 1
                return ''
            replacement = self.rewrite(match[1], old.parent, relative_only=True)
            return match[0].replace(match[1], replacement, 1)

        if old.suffix.lower() in {'.js', '.mjs'}:
            source = MAP_DIRECTIVE.sub(map_directive, source)
            if re.fullmatch(r'code\d+\.js', old.name) and DYNAMIC_GAME_LOAD.search(source):
                raise ValueError(f'{old}: custom loading code requires manual review')

        # Only replace complete URL-like literal values. Never replace a
        # substring inside an identifier, external URL, or a larger string.
        def literal(match):
            quote, value = match.groups()
            return quote + self.rewrite(value, old.parent, relative_only=old.suffix.lower() == '.css') + quote

        if old.suffix.lower() not in {'.txt', '.map'}:
            source = re.sub(r'''(["'\x60])((?:(?!\1)[^\r\n\\]|\\.)*)\1''', literal, source)
            source = re.sub(r'''(?i)(url\(\s*)([^'"\s()][^\s()]*)(''' + r'\s*\))',
                            lambda m: m[1] + self.rewrite(m[2], old.parent, relative_only=True) + m[3], source)
        # A remaining renamed component at a path boundary suggests a form
        # not handled above (e.g. an unquoted or constructed path).
        normalized = local_unescape(source)
        for component, paths in self.changed.items():
            ending = r'(?=/|["\'\x60])' if paths <= self.directories else r'(?![\w.-])'
            if re.search(r'(?<![\w.-])' + re.escape(component) + ending, normalized):
                raise ValueError(f'{old}: unresolved reference to {component!r}')
        return source, removed


def local_unescape(text):
    return re.sub(r'\\(?:u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2}))',
                  lambda m: chr(int(m[1] or m[2], 16)),
                  unquote(unescape(text)).replace(r'\/', '/'))


class HTMLLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in {'src', 'href', 'poster'} and value:
                self.urls.append(value)


def validate(staged):
    def exists(ref, base):
        local = local_url(ref)
        if local:
            path = staged / local[0].lstrip('/') if local[0].startswith('/') else base / local[0]
            if not path.resolve().is_relative_to(staged) or not path.is_file():
                raise ValueError(f'Missing destination file: {ref}')

    for folder in [staged, *(p for p in staged.rglob('*') if p.is_dir())]:
        names = [p.name.casefold() for p in folder.iterdir()]
        if len(names) != len(set(names)) or any(not valid_entry(path) for path in folder.iterdir()):
            raise ValueError(f'Invalid destination names in {folder}')
    for html in staged.rglob('*.html'):
        links = HTMLLinks()
        links.feed(html.read_text(encoding='utf-8'))
        for ref in links.urls:
            exists(ref, html.parent)
    for css in staged.rglob('*.css'):
        source = css.read_text(encoding='utf-8')
        for match in CSS_URL.finditer(source):
            exists(next(value for value in match.groups()[1:4] if value is not None), css.parent)
        for match in CSS_IMPORT.finditer(source):
            exists(next(value for value in match.groups() if value is not None), css.parent)
    data_source = (staged / 'data.js').read_text(encoding='utf-8')
    data, _ = json.JSONDecoder().raw_decode(data_source[PROJECT_DATA.search(data_source).end():])
    for resource in data['resources']['resources']:
        exists(resource['file'], staged)
    for manifest in staged.rglob('*.webmanifest'):
        data = json.loads(manifest.read_text(encoding='utf-8'))
        if data.get('start_url'):
            exists(data['start_url'], manifest.parent)
        for key in ('icons', 'screenshots'):
            for item in data.get(key, []):
                exists(item['src'], manifest.parent)
        for item in data.get('shortcuts', []):
            exists(item['url'], manifest.parent)
            for icon in item.get('icons', []):
                exists(icon['src'], manifest.parent)
    for file in staged.rglob('*.json'):
        json.loads(file.read_text(encoding='utf-8'))


def fingerprint(folder):
    digest = hashlib.sha256()
    for path in sorted(folder.rglob('*')):
        if path.is_symlink() or not (path.is_file() or path.is_dir()):
            raise ValueError(f'Unexpected result entry: {path}')
        digest.update(path.relative_to(folder).as_posix().encode() + b'\0')
        if path.is_file():
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def prepare(root):
    paths, directories = plan(root)
    if any(PurePosixPath(name) not in paths for name in ('index.html', 'data.js')):
        raise ValueError('Expected an HTML5 export containing index.html and data.js')
    refs = References(paths, directories)
    output, report = root / OUTPUT, root / REPORT
    if report.is_symlink() or output.is_symlink():
        raise ValueError('Refusing a symlink as destination or report')
    if output.exists():
        if not output.is_dir() or not report.is_file():
            raise ValueError(f'{OUTPUT} exists without a matching preparation report')
        marker = f'<!-- output-sha256: {fingerprint(output)} -->'
        if not report.read_text(encoding='utf-8').startswith(marker + '\n'):
            raise ValueError(f'{OUTPUT} was modified. Move it aside before rebuilding.')
    elif report.exists() and (not report.is_file() or not report.read_text(encoding='utf-8').startswith('<!-- output-sha256: ')):
        raise ValueError(f'{REPORT} already exists and is not a preparation report')

    with tempfile.TemporaryDirectory(prefix='.narod-stage-', dir=root) as temp:
        temp = Path(temp)
        stage = temp / OUTPUT
        stage.mkdir()
        edits = []
        omitted_maps = 0
        for old, new in paths.items():
            source, target = root / old, stage / new
            if old in directories:
                target.mkdir()
            elif old.suffix.lower() in TEXT_TYPES:
                original = source.read_bytes()
                encoding = 'utf-8-sig' if original.startswith(b'\xef\xbb\xbf') else 'utf-8'
                updated, removed = refs.text(old, original.decode(encoding))
                result = updated.encode(encoding)
                target.write_bytes(result)
                omitted_maps += removed
                if result != original:
                    edits.append((old, new))
            else:
                shutil.copyfile(source, target)
        create_game_wrapper(stage)
        validate(stage)
        renamed_files = 1 + sum(old.name != new.name for old, new in paths.items() if old not in directories)
        renamed_dirs = sum(old.name != new.name for old, new in paths.items() if old in directories)
        rows = [f'<!-- output-sha256: {fingerprint(stage)} -->', '# Narod HTML5 export', '',
                f'Renamed {renamed_files} files and {renamed_dirs} directories.',
                f'Removed {omitted_maps} debug source-map links to missing files.', '',
                '## Path mapping', '', '| Original path | Prepared path |', '| --- | --- |']
        rows.extend(f'| `{old}` | `{new}` |' for old, new in paths.items() if old != new)
        rows.append('| `index.html` | `game.html` |')
        rows.extend(['', '## Generated wrapper', '',
                     '- Created `index.html` with an adaptive game iframe.',
                     '- Added advertisement visibility CSS to both HTML documents.',
                     '', '## Modified text files', ''])
        rows.extend(f'- `{old}` → `{new}`' for old, new in edits if old != PurePosixPath('index.html'))
        rows.append('- `index.html` → `game.html` (CSS and resource references)')
        staged_report = temp / REPORT
        staged_report.write_text('\n'.join(rows) + '\n', encoding='utf-8')
        previous = temp / 'previous'
        if output.exists():
            output.rename(previous)
        try:
            stage.rename(output)
            staged_report.replace(report)
        except OSError:
            if output.exists():
                output.rename(stage)
            if previous.exists():
                previous.rename(output)
            raise
    print(f'{output}\n{report}\n{renamed_files} files, {renamed_dirs} directories, {len(edits)} text edits')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('export', type=Path, help='GDevelop HTML5 export directory')
    args = parser.parse_args()
    try:
        prepare(args.export.resolve(strict=True))
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f'Preparation failed: {error}\n')


if __name__ == '__main__':
    main()
