"""Preview on <user>.github.io/<repo>/ before the custom domain is set: prefix every root path with the repo base path
and keep the preview out of Google. With the domain set, the base path is empty and the workflow skips this script.
Usage: python basepath.py /apartmentskotor [site_dir]   Self-check: python basepath.py --test
"""
import re
import sys
from pathlib import Path

NOINDEX = '<meta name="robots" content="noindex">'


def rewrite(text, base, kind):
    if kind == 'html':
        text = re.sub(r'((?:href|src|action|content)=")/(?!/)', rf'\1{base}/', text)
        text = re.sub(r'srcset="([^"]+)"', lambda m: 'srcset="' + re.sub(r'(^|,\s*)/(?!/)', rf'\1{base}/', m.group(1)) + '"', text)
        text = text.replace('<head>', '<head>\n' + NOINDEX, 1)
    if kind == 'js':
        text = text.replace("fetch('/", f"fetch('{base}/")
    if kind == 'json':
        text = re.sub(r'"(start_url|src)":"/', rf'"\1":"{base}/', text)
    return re.sub(r'url\(/(?!/)', f'url({base}/', text)  # inline style="--m:url(/icons/...)" and CSS


def main(base, root):
    kinds = {'.html': 'html', '.css': 'css', '.js': 'js', '.webmanifest': 'json'}
    n = 0
    for f in Path(root).rglob('*'):
        if f.suffix in kinds and '.git' not in f.parts:
            f.write_text(rewrite(f.read_text(encoding='utf-8'), base, kinds[f.suffix]), encoding='utf-8')
            n += 1
    print(f'base path {base}: rewrote {n} files')


def selftest():
    h = '<head><a href="/me/"><img src="/img/a.webp" srcset="/img/a-480.webp 480w, /img/a-800.webp 800w"><a href="https://x.com/"><i style="--m:url(/icons/a.svg)"><meta property="og:image" content="https://apartmentskotor.com/img/a.jpg"><link href="//cdn">'
    r = rewrite(h, '/r', 'html')
    assert 'href="/r/me/"' in r and 'src="/r/img/a.webp"' in r and '"/r/img/a-480.webp 480w, /r/img/a-800.webp 800w"' in r, r
    assert 'href="https://x.com/"' in r and 'url(/r/icons/a.svg)' in r and 'content="https://apartmentskotor.com' in r and 'href="//cdn"' in r and NOINDEX in r, r
    assert rewrite("fetch('/availability.json')", '/r', 'js') == "fetch('/r/availability.json')"
    assert rewrite('{"start_url":"/","src":"/favicon.svg"}', '/r', 'json') == '{"start_url":"/r/","src":"/r/favicon.svg"}'
    print('self-test ok')


if __name__ == '__main__':
    selftest() if sys.argv[1:] == ['--test'] else main(sys.argv[1].rstrip('/'), sys.argv[2] if len(sys.argv) > 2 else '.')
