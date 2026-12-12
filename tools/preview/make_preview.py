# 試作ページ（Claude のアーティファクトで見せるプレビュー）を dist から作る
#
# 使い方（リポジトリのいちばん上で）:
#   npm run build
#   python3 tools/preview/make_preview.py [出力先のフォルダ]   # 省略すると /tmp/sawatte-preview
#
# - 各ページの CSS と JS をページの中に入れる。ページの中で読みこむ部品（./proglang.xxx.js など）は js/ に置く
#   （アーティファクトでは「_」で始まるパス（_astro/）が使えないため）
# - PAGES にないページへのリンクは、公開中のサイトへ向ける
# - 3D の絵（art3d/*.webp）もいっしょに置く
# 出力先はリポジトリの外にする。できたファイルは、アーティファクト「【試作】謎解きで学ぶ」に載せる
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
DIST = ROOT / 'dist'
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/sawatte-preview')
BASE = '/high-school-informatics1/'
LIVE = 'https://zeyo-1.github.io/high-school-informatics1/'
PAGES = {
    'nazo/': 'index.html',
    'nazo/3/hardware/': 'hardware.html',
    'nazo/4/security/': 'security.html',
    'nazo/play/build-and-escape/': 'play-build-and-escape.html',
    'nazo/play/recipe-and-three-keys/': 'play-recipe-and-three-keys.html',
    'nazo/3/programming/': 'programming.html',
    'nazo/play/sakusenshi-1/': 'play-sakusenshi-1.html',
    'labs/3/programming/': 'labs-programming.html',
    'labs/program-line-by-line/': 'lab-program-line-by-line.html',
    'quiz/3/programming/': 'quiz-programming.html',
    'terms/3/programming/': 'terms-programming.html',
}


def mapurl(m):
    path = m.group(1)
    page, _, frag = path.partition('#')
    if page in PAGES:
        return PAGES[page] + ('#' + frag if frag else '')
    # 3D の絵は、試作ページの中のファイル（art3d/）を使う
    if page.startswith('art3d/'):
        return page
    return LIVE + path


def main():
    if not DIST.is_dir():
        sys.exit('dist がありません。先に npm run build を実行してください。')
    OUT.mkdir(parents=True, exist_ok=True)
    for src, out in PAGES.items():
        h = (DIST / src / 'index.html').read_text()
        h = re.sub(r'<link rel="stylesheet" href="' + BASE + r'([^"]+)">', lambda m: '<style>' + (DIST / m.group(1)).read_text() + '</style>', h)

        def inl(m):
            js = (DIST / m.group(1)).read_text()
            for dep in re.findall(r'from\s*"\./([^"]+\.js)"', js):
                (OUT / 'js').mkdir(exist_ok=True)
                shutil.copy(DIST / '_astro' / dep, OUT / 'js' / dep)
            js = re.sub(r'(from\s*")\./', r'\1./js/', js)
            return '<script type="module">' + js.replace('</script', '<\\/script') + '</script>'

        h = re.sub(r'<script type="module" src="' + BASE + r'([^"]+)"></script>', inl, h)
        h = re.sub(r'(?<=["\'(])' + BASE + r'([^"\'\s)<>]*)', mapurl, h)
        h = h.replace('<title>', '<title>【試作】', 1)
        # 試作ページでは、いつもデバッグ用の「章を選んではじめる」を出す
        h = h.replace('<html ', '<html data-debug="1" ', 1)
        assert BASE + '_astro' not in h, out
        (OUT / out).write_text(h)
        print(out, len(h))

    (OUT / 'art3d').mkdir(exist_ok=True)
    for f in (DIST / 'art3d').glob('*.webp'):
        shutil.copy(f, OUT / 'art3d' / f.name)
    print('art3d', len(list((OUT / 'art3d').glob('*.webp'))))
    print('出力先:', OUT)


if __name__ == '__main__':
    main()
