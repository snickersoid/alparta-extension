"""Архивы расширения с правильными путями (прямая косая черта). Opera отклоняет архивы Windows с путями вида icons\\128.png.
alparta-extension-<версия>.zip — Chrome, Яндекс, Edge; alparta-extension-opera-<версия>.zip — Opera (без боковой панели Chrome)."""
import json, os, zipfile
H = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(H, 'ext')
VER = json.load(open(os.path.join(SRC, 'manifest.json'), encoding='utf-8'))['version']
BS = chr(92)

def build(name, tweak=None):
    z = os.path.join(H, name)
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
        for root, _, files in os.walk(SRC):
            for f in files:
                p = os.path.join(root, f); arc = os.path.relpath(p, SRC).replace(os.sep, '/')
                if arc == 'manifest.json' and tweak:
                    m = json.load(open(p, encoding='utf-8')); tweak(m); zf.writestr(arc, json.dumps(m, ensure_ascii=False, indent=2))
                else:
                    zf.write(p, arc)
    names = zipfile.ZipFile(z).namelist()
    print(name, os.path.getsize(z), 'байт | путей с обратной чертой:', sum(BS in n for n in names), '| файлов', len(names))

def opera(m):
    m['permissions'] = [p for p in m['permissions'] if p != 'sidePanel']
    m.pop('side_panel', None)

build('alparta-extension-%s.zip' % VER)
build('alparta-extension-opera-%s.zip' % VER, opera)
