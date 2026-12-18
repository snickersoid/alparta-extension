# Extension icons from the ALPARTA mark (brand/mark.png):
#  icons/16..128: the mark on a transparent background with a small margin (as in the Chrome store);
#  img/badge.png: white mark for the badge next to a number on the page (placed on a blue square).
from PIL import Image
src = Image.open('brand/mark.png').convert('RGBA')
bbox = src.getbbox(); mark = src.crop(bbox)

def fit(size, pad):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    inner = size - 2 * pad
    m = mark.copy(); m.thumbnail((inner, inner), Image.LANCZOS)
    im.paste(m, ((size - m.width) // 2, (size - m.height) // 2), m)
    return im

for s, pad in [(16, 0), (32, 1), (48, 3), (128, 12)]:
    fit(s, pad).save(f'ext/icons/{s}.png')

# white mark: source alpha, white color
w = fit(64, 4); px = w.load()
for y in range(w.height):
    for x in range(w.width):
        r, g, b, a = px[x, y]; px[x, y] = (255, 255, 255, a)
w.save('ext/img/badge.png')

# store 128 icon: a mark on a rounded white square with a light shadow is not needed, Chrome draws it itself
print('ok', mark.size)
