#!/usr/bin/env python3
"""謎解き『作戦士と影の王』の3Dの絵を作って、サイト用の WebP に書き出す。

  python3 tools/art3d/bake.py bake     … 3D で描いて out/ に PNG を作る（時間がかかる）
  python3 tools/art3d/bake.py export   … out/ の PNG を public/art3d/ の WebP にする
  python3 tools/art3d/bake.py all      … 両方

使うもの：Python の playwright と Pillow、Google Chrome（CHROME で場所を変えられる）、
このフォルダで npm install したもの（three と @pixiv/three-vrm）、models/ に置いた VRM（yuu.vrm, yui.vrm）。
VRM は作者本人だけが使えるもの（再配布禁止）なので、リポジトリには入れない。サイトに置くのは描いた絵だけ。
"""
import asyncio, base64, os, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / 'out'
PUBLIC = HERE.parent.parent / 'public' / 'art3d'
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
PORT = 8765

# 描くもの（名前:かたち）。dark はあやつられた姿、riko などはリスのえりまき
ANIMALS = ['rabbit', 'boar', 'turtle', 'fox', 'tanuki', 'bear', 'wolf', 'deer', 'crow', 'goat', 'eagle']
CAST = [*ANIMALS, *[f'{a}:dark' for a in ANIMALS], 'squirrel:riko', 'squirrel:rita', 'squirrel:rio', 'acorn', 'bit', 'kage']
# 主人公（VRoid の VRM）は、4つのポーズで描く。stand：ふだん　sword：戦いのかまえ　attack：攻撃　hit：攻撃を受けた
HEROES = ['yuu', 'yui']
HERO_FILES = {'stand': '', 'sword': '-battle', 'attack': '-attack', 'hit': '-hit'}
SCENES = ['field', 'forest', 'bigtree', 'peak']


async def _bake():
    from playwright.async_api import async_playwright
    (OUT / 'cast').mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=HERE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
            pg = await b.new_page(viewport={'width': 960, 'height': 540})
            for s in SCENES:
                await pg.goto(f'http://localhost:{PORT}/stage.html?scene={s}')
                await pg.wait_for_function('window.done===true', timeout=600000)
                d = await pg.evaluate("document.getElementById('c').toDataURL('image/png')")
                (OUT / f'bg-{s}.png').write_bytes(base64.b64decode(d.split(',')[1]))
                print('背景', s)
            (OUT / 'hero').mkdir(parents=True, exist_ok=True)
            for n in HEROES:
                await pg.goto(f'http://localhost:{PORT}/herobake.html?hero={n}&poses={",".join(HERO_FILES)}')
                await pg.wait_for_function('window.done===true', timeout=600000)
                for k, v in (await pg.evaluate('window.out')).items():
                    (OUT / 'hero' / f'{n}-{k}.png').write_bytes(base64.b64decode(v.split(',')[1]))
                    print('主人公', n, k)
            for i in range(0, len(CAST), 6):
                items = ','.join(CAST[i:i + 6])
                await pg.goto(f'http://localhost:{PORT}/castbake.html?list={items}')
                await pg.wait_for_function('window.done===true', timeout=600000)
                for k, v in (await pg.evaluate('window.out')).items():
                    (OUT / 'cast' / f"{k.replace(':', '-').replace('squirrel-', 'squirrel-')}.png").write_bytes(base64.b64decode(v.split(',')[1]))
                    print('キャラ', k)
            await b.close()
    finally:
        server.terminate()


# 戦う画面の状態表示（ステータス）に出す顔。アルファの外わく（bbox）に対する、顔の中心と大きさ（bbox の幅に対する割合）
FACES={
 'yuu':(0.6,0.19,0.6),'yui':(0.6,0.2,0.92),'bit':(0.5,0.26,0.88),'kage':(0.46,0.2,0.72),
 'rabbit':(0.5,0.43,0.82),'boar':(0.22,0.45,0.46),'turtle':(0.13,0.44,0.34),'fox':(0.2,0.34,0.44),
 'tanuki':(0.38,0.25,0.62),'bear':(0.5,0.24,0.72),'wolf':(0.18,0.35,0.4),'deer':(0.18,0.29,0.46),
 'crow':(0.48,0.28,0.74),'goat':(0.17,0.35,0.44),'eagle':(0.41,0.43,0.36),
 'squirrel-riko':(0.45,0.3,0.68),'squirrel-rita':(0.45,0.3,0.68),'squirrel-rio':(0.45,0.3,0.68),
}


def _faces():
    from PIL import Image
    for f in sorted((OUT / 'cast').glob('*.png')):
        base = f.stem.replace('-dark', '')
        if base not in FACES:
            continue
        im = Image.open(f).convert('RGBA')
        x0, y0, x1, y1 = im.getbbox()
        fx, fy, fs = FACES[base]
        cx, cy, s = x0 + fx * (x1 - x0), y0 + fy * (y1 - y0), fs * (x1 - x0)
        im = im.crop((int(cx - s / 2), int(cy - s / 2), int(cx + s / 2), int(cy + s / 2))).resize((128, 128), Image.LANCZOS)
        im.save(PUBLIC / f'face-{f.stem}.webp', 'WEBP', quality=86, method=6)


# 主人公の絵を切りとる。ふだんの絵は、まわりの余白だけを切る。
# 戦いの3枚（かまえ・攻撃・受けた）は、ポーズを切りかえても体の位置と大きさが変わらないように、
# 足の裏の高さをそろえてから、3枚とも同じ四角（体の中心から左右同じはば）で切る
def _heroes():
    from PIL import Image
    for n in HEROES:
        ims = {k: Image.open(OUT / 'hero' / f'{n}-{k}.png').convert('RGBA') for k in HERO_FILES}
        st = ims['stand']
        st.crop(_pad(st.getbbox(), st.size, 6)).save(OUT / 'cast' / f'{n}.png')
        cx = st.width // 2  # モデルの原点（腰の真下）は、画面のまん中に描かれる
        foot = ims['sword'].getbbox()[3]
        fight = {}
        for k in ('sword', 'attack', 'hit'):
            im = ims[k]
            dy = foot - im.getbbox()[3]
            sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
            sh.alpha_composite(im, (0, dy)) if dy >= 0 else sh.alpha_composite(im.crop((0, -dy, im.width, im.height)))
            fight[k] = sh
        bb = [im.getbbox() for im in fight.values()]
        half = max(max(cx - b[0], b[2] - cx) for b in bb) + 8
        top = min(b[1] for b in bb) - 8
        box = (cx - half, top, cx + half, foot + 6)
        for k, im in fight.items():
            im.crop(box).save(OUT / 'cast' / f'{n}{HERO_FILES[k]}.png')
        # 画面に出す高さ（src/lib/art3d.ts の SIZE）：かまえの絵の高さが、ふだんの絵と同じに見えるように
        sb = ims['sword'].getbbox()
        print(f'{n}: 戦いの絵の高さは、ふだんの {(box[3] - box[1]) / (sb[3] - sb[1] + 12):.3f} 倍')


def _pad(b, size, p):
    return (max(0, b[0] - p), max(0, b[1] - p), min(size[0], b[2] + p), min(size[1], b[3] + p))


def _export():
    from PIL import Image
    PUBLIC.mkdir(parents=True, exist_ok=True)
    _heroes()
    for s in SCENES:
        im = Image.open(OUT / f'bg-{s}.png').convert('RGB').resize((1920, 1080), Image.LANCZOS)
        im.save(PUBLIC / f'bg-{s}.webp', 'WEBP', quality=80, method=6)
    for f in sorted((OUT / 'cast').glob('*.png')):
        im = Image.open(f).convert('RGBA')
        im.thumbnail((900, 640), Image.LANCZOS)
        im.save(PUBLIC / f'{f.stem}.webp', 'WEBP', quality=86, method=6)
    _thumb()
    _faces()
    total = sum(p.stat().st_size for p in PUBLIC.glob('*.webp'))
    print(f'書き出し：{len(list(PUBLIC.glob("*.webp")))} 枚、合計 {total / 1024 / 1024:.1f} MB')


# サムネイル：草原にユウ・ゆい・影の王。立つ位置と大きさは、戦闘画面と同じカメラで計算する
def _thumb():
    import math
    from PIL import Image, ImageDraw, ImageFilter
    C, T, th = (0.2, 4.0, 17.5), (0.2, 2.5, 0.0), math.tan(math.radians(15))
    IW, IH = 1920, 1080
    sub = lambda a, b: [a[i] - b[i] for i in range(3)]
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3))
    norm = lambda a: [x / math.sqrt(dot(a, a)) for x in a]
    fw = norm(sub(T, C)); rt = norm([-fw[2], 0, fw[0]]); up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]]
    def proj(p):
        d = sub(p, C); xc, yc, zc = dot(d, rt), dot(d, up), dot(d, fw)
        return ((xc / zc) / (th * IW / IH) + 1) / 2 * IW, (1 - (yc / zc) / th) / 2 * IH, zc
    cv = Image.open(OUT / 'bg-field.png').convert('RGBA').resize((IW, IH))
    for name, x, z, hu, lift in [('kage', 4.6, -0.6, 4.6, 0), ('yui', -3.0, 1.6, 4.0, 0), ('yuu', -6.0, 1.4, 4.0, 0)]:
        im = Image.open(OUT / 'cast' / f'{name}{"-battle" if name in HEROES else ""}.png').convert('RGBA')
        im = im.crop(im.getbbox())
        fx, fy, zc = proj([x, 0.12 + lift, z]); h = int(hu * (IH / 2) / (th * zc)); w = int(im.width * h / im.height)
        im = im.resize((w, h), Image.LANCZOS)
        sh = Image.new('RGBA', cv.size, (0, 0, 0, 0)); ew = w * 0.6; eh = ew * 0.2
        ImageDraw.Draw(sh).ellipse((fx - ew / 2, fy - eh / 2, fx + ew / 2, fy + eh / 2), fill=(40, 20, 50, 95))
        cv.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
        cv.alpha_composite(im, (int(fx - w / 2), int(fy - h)))
    cv.convert('RGB').resize((640, 360), Image.LANCZOS).save(PUBLIC / 'thumb-sakusenshi-1.webp', 'WEBP', quality=82, method=6)


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if cmd in ('bake', 'all'):
        asyncio.run(_bake())
    if cmd in ('export', 'all'):
        _export()
