# 試作ページ（Claude のアーティファクトで見せるプレビュー）を dist から作る
#
# 使い方（リポジトリのいちばん上で）:
#   npm run build
#   python3 tools/preview/make_preview.py [出力先のフォルダ]   # 省略すると /tmp/sawatte-preview
#
#   学習記録の開発版（テスト用のログインつき）の試作ページ：
#   npm run build:records
#   python3 tools/preview/make_preview.py --records [出力先のフォルダ]   # 省略すると /tmp/sawatte-preview-records
#   → アーティファクト「【試作】学習記録（開発版）」に載せる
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
RECORDS = '--records' in sys.argv
ARGS = [a for a in sys.argv[1:] if a != '--records']
DIST = ROOT / ('dist-records' if RECORDS else 'dist')
OUT = pathlib.Path(ARGS[0] if ARGS else '/tmp/sawatte-preview' + ('-records' if RECORDS else ''))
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
# 学習記録の開発版：記録の画面と、記録ができる教材（クイズ全部・謎解き・プログラムを1行ずつ動かす）
if RECORDS:
    PAGES = {
        'records/': 'index.html',
        'records/review/': 'review.html',
        'records/teacher/': 'teacher.html',
        'records/yearend/': 'yearend.html',
        # トップ（情報Ⅰ・共通テスト）と、任意の範囲
        '': 'top.html',
        'range/': 'range.html',
        **{f'quiz/{d.parent.name}/{d.name}/': f'quiz-{d.parent.name}-{d.name}.html' for d in sorted((DIST / 'quiz').glob('*/*')) if d.is_dir()},
        # 節の学習ページ（/labs/… で開くと「しくみ」のタブ）
        **{f'labs/{d.parent.name}/{d.name}/': f'labs-{d.parent.name}-{d.name}.html' for d in sorted((DIST / 'labs').glob('*/*')) if d.is_dir() and d.parent.name.isdigit()},
        # クイズの解説からリンクする用語のページ
        **{f'terms/{d.parent.name}/{d.name}/': f'terms-{d.parent.name}-{d.name}.html' for d in sorted((DIST / 'terms').glob('*/*')) if d.is_dir()},
        # パターンを学ぶ（一覧・パターンごと）
        'patterns/': 'patterns.html',
        **{f'patterns/{d.name}/': f'pattern-{d.name}.html' for d in sorted((DIST / 'patterns').glob('*')) if d.is_dir()},
        # 共通テスト演習（一覧・大問。/exams/<章>/<節>/ は一覧へ移動するだけのページなので載せない）
        'exams/': 'exams.html',
        **{f'exams/play/{d.name}/': f'exam-{d.name}.html' for d in sorted((DIST / 'exams' / 'play').glob('*')) if d.is_dir()},
        'nazo/': 'nazo.html',
        **{f'nazo/play/{d.name}/': f'play-{d.name}.html' for d in sorted((DIST / 'nazo' / 'play').glob('*')) if d.is_dir()},
        'labs/program-line-by-line/': 'lab-program-line-by-line.html',
    }

SEARCH = (
    '高校「情報Ⅰ」の動くデジタル教材サイト「さわってナットク！」の、学習記録機能の開発版の試作ページです。'
    'テスト用の利用者を選んでログインし、クイズや謎解きの記録、自分の記録、間違えた問題の解き直し、教員向けの記録の一覧を試せます。'
    '記録はこのブラウザの中にだけ保存されます。'
    if RECORDS
    else '高校「情報Ⅰ」の動くデジタル教材サイト「さわってナットク！」の試作ページです。'
    '謎解きのゲーム、クイズ、用語集、プログラムを1行ずつ動かす教材を試せます。'
)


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
        h = (DIST / src / 'index.html').read_text() if src else (DIST / 'index.html').read_text()
        h = re.sub(r'<link rel="stylesheet" href="' + BASE + r'([^"]+)">', lambda m: '<style>' + (DIST / m.group(1)).read_text() + '</style>', h)

        def copy_deps(js):
            # 部品が読みこむ部品も、たどって js/ に置く
            for dep in re.findall(r'from\s*"\./([^"]+\.js)"', js):
                if not (OUT / 'js' / dep).exists():
                    (OUT / 'js').mkdir(exist_ok=True)
                    shutil.copy(DIST / '_astro' / dep, OUT / 'js' / dep)
                    copy_deps((DIST / '_astro' / dep).read_text())

        def inl(m):
            js = (DIST / m.group(1)).read_text()
            copy_deps(js)
            js = re.sub(r'(from\s*")\./', r'\1./js/', js)
            return '<script type="module">' + js.replace('</script', '<\\/script') + '</script>'

        h = re.sub(r'<script type="module" src="' + BASE + r'([^"]+)"></script>', inl, h)
        h = re.sub(r'(?<=["\'(])' + BASE + r'([^"\'\s)<>]*)', mapurl, h)
        h = h.replace('<title>', '<title>【試作・開発版】' if RECORDS else '<title>【試作】', 1)
        # アーティファクトの検索用の説明（どのページにも同じものをつける）
        h = h.replace('</title>', '</title>\n<meta name="claude:search" content="' + SEARCH + '">', 1)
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
