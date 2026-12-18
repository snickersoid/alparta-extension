"""Build the ALPARTA extension for Firefox from the shared ext/ folder.
Differences from Chrome: background script instead of a service worker, its own sidebar (sidebar_action), add-on id
and the data_collection_permissions block that is mandatory since 2026. Output: dist/firefox/ and alparta-extension-firefox-<version>.zip."""
import json, os, shutil, zipfile
H = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(H, 'ext'), os.path.join(H, 'dist', 'firefox')
shutil.rmtree(OUT, ignore_errors=True); shutil.copytree(SRC, OUT)
m = json.load(open(os.path.join(OUT, 'manifest.json'), encoding='utf-8'))
m['background'] = {'scripts': ['background.js']}
m['permissions'] = [p for p in m['permissions'] if p != 'sidePanel']
m.pop('side_panel', None)
m['sidebar_action'] = {'default_panel': 'sidepanel.html', 'default_title': 'ИИ-консультант ALPARTA', 'default_icon': m['icons']['32'], 'open_at_install': False}
m['browser_specific_settings'] = {'gecko': {
    'id': 'extension@alparta.ru', 'strict_min_version': '128.0',
    # what is sent to the server: part numbers the user searches for (searchTerms), and page fragments of parts sites
    # that look like numbers, to place a badge (websiteContent); questions to the AI assistant (personalCommunications); e-mail/Telegram and key
    # of the account on voluntary sign-in (personallyIdentifyingInfo, authenticationInfo); IP in logs (locationInfo). Same as in the Chrome Web Store.
    'data_collection_permissions': {'required': ['searchTerms', 'websiteContent', 'personalCommunications', 'personallyIdentifyingInfo', 'authenticationInfo', 'locationInfo']},
}}
json.dump(m, open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
z = os.path.join(H, 'alparta-extension-firefox-%s.zip' % m['version'])
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(OUT):
        for f in files: p = os.path.join(root, f); zf.write(p, os.path.relpath(p, OUT).replace(os.sep, '/'))
print('done:', z, os.path.getsize(z), 'bytes')
