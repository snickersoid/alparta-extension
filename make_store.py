# Images for the extension page and the Chrome store, built from test screenshots (test/shots).
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os
S = 'test/shots/'; OUT = 'store/'; SITE = 'site/extension/'
os.makedirs(OUT, exist_ok=True); os.makedirs(SITE, exist_ok=True)
F = 'C:/Windows/Fonts/'
def font(sz, bold=True):
    for n in (['segoeuib.ttf', 'arialbd.ttf'] if bold else ['segoeui.ttf', 'arial.ttf']):
        if os.path.exists(F + n): return ImageFont.truetype(F + n, sz)
    return ImageFont.load_default()

def grad(w, h):
    im = Image.new('RGB', (w, h)); px = im.load()
    a, b, c = (10, 63, 168), (10, 91, 216), (24, 176, 245)
    for x in range(w):
        t = x / (w - 1)
        col = tuple(int(a[i] + (b[i] - a[i]) * t / .45) if t < .45 else int(b[i] + (c[i] - b[i]) * (t - .45) / .55) for i in range(3))
        for y in range(h): px[x, y] = col
    return im

word = Image.open('brand/word-white.png').convert('RGBA')

# 1. card over a site: crop the panel for the landing page
p = Image.open(S + '5-site1-panel.png').convert('RGB')
card = p.crop((966, 12, 1354, 890))
card.save(SITE + 'shot-card.png')

# 2. store screenshots 1280x800: site page with the panel
def shot(src, name, caption):
    im = Image.open(S + src).convert('RGB').crop((86, 0, 1366, 800)).resize((1280, 800))
    bar = grad(1280, 64); d = ImageDraw.Draw(bar)
    bar.paste(word.resize((int(word.width * 22 / word.height), 22)), (24, 21), word.resize((int(word.width * 22 / word.height), 22)))
    d.text((230, 18), caption, font=font(24), fill='white')
    canvas = Image.new('RGB', (1280, 800)); canvas.paste(im.crop((0, 0, 1280, 736)), (0, 64)); canvas.paste(bar, (0, 0))
    canvas.save(OUT + name)
shot('5-site1-panel.png', 'screen1.png', 'Аналоги детали прямо на сайте объявлений')
shot('6-site2-select.png', 'screen2.png', 'Выделите номер на любом сайте — и карточка откроется')

# 3. extension popup on a branded background
bg = grad(1280, 800); d = ImageDraw.Draw(bg)
bg.paste(word.resize((int(word.width * 40 / word.height), 40)), (80, 110), word.resize((int(word.width * 40 / word.height), 40)))
d.text((80, 190), 'Поиск по номеру детали', font=font(46), fill='white')
for i, line in enumerate(['Аналоги других брендов', 'Оригинальные номера и замены', 'Применяемость к машинам', 'Список деталей с выгрузкой в Excel', 'Бесплатно и без регистрации']):
    d.text((84, 290 + i * 52), '•  ' + line, font=font(28, False), fill='white')
pop = Image.open(S + '2-popup-OC90.png').convert('RGB')
pop = pop.crop((0, 0, 400, min(pop.height, 700)))
sh = Image.new('RGBA', (pop.width + 40, pop.height + 40), (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((20, 24, pop.width + 20, pop.height + 24), 18, fill=(5, 20, 60, 110))
sh = sh.filter(ImageFilter.GaussianBlur(14))
x, y = 1280 - pop.width - 110, 60
bg.paste(sh, (x - 20, y - 20), sh)
mask = Image.new('L', pop.size, 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, pop.width, pop.height), 16, fill=255)
bg.paste(pop, (x, y), mask)
bg.save(OUT + 'screen3.png')

# 4. small tile 440x280 and social image 1200x630
for (w, h, name, t1, s1, s2) in [(440, 280, 'promo-small.png', 26, 'Аналоги и кроссы', 'автозапчастей на любом сайте'),
                                  (1200, 630, 'og.png', 60, 'Аналоги автозапчастей', 'прямо на сайте, где вы нашли деталь')]:
    im = grad(w, h); d = ImageDraw.Draw(im)
    wh = int(h * .11); wr = word.resize((int(word.width * wh / word.height), wh))
    im.paste(wr, (int(w * .08), int(h * .18)), wr)
    d.text((int(w * .08), int(h * .40)), s1, font=font(int(t1 * 1.05)), fill='white')
    d.text((int(w * .08), int(h * .40) + int(t1 * 1.35)), s2, font=font(int(t1 * .75), False), fill='white')
    d.text((int(w * .08), int(h * .80)), 'Бесплатное расширение для браузера', font=font(int(t1 * .55), False), fill=(220, 235, 255))
    im.save((SITE if name == 'og.png' else OUT) + name)
print('ok')
