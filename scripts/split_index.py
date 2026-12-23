import os, re, subprocess
html = open('index.html', encoding='utf-8').read()
assert 'href="/styles.css"' not in html, 'already split'

css = []
def style(m):
    css.append(m.group(1))
    return '<link rel="stylesheet" href="/styles.css">' if len(css) == 1 else ''
html = re.sub(r'<style>(.*?)</style>', style, html, flags=re.S)

os.makedirs('js', exist_ok=True)
files = []
def script(m):
    name = 'js/%s.js' % ['app', 'bridge', 'growth'][len(files)]
    open(name, 'w', encoding='utf-8').write(m.group(2))
    files.append(name)
    return '<script%s src="/%s"></script>' % (m.group(1), name)
html = re.sub(r'<script(?![^>]*\ssrc=)([^>]*)>(.*?)</script>', script, html, flags=re.S)

assert css and len(files) == 3, (len(css), files)
for f in files:
    subprocess.run(['node', '--check', f], check=True)

button = '''<a href="https://t.me/Volishbot" target="_blank" rel="noopener"
   style="position:fixed;bottom:16px;right:16px;z-index:300;background:#26433A;color:#F3E9D7;padding:12px 18px;border-radius:99px;font-size:14px">
  جرّبه في تيلقرام ✈️
</a>
'''
head, tail = html.rsplit('</body>', 1)
open('styles.css', 'w', encoding='utf-8').write('\n'.join(css))
open('index.html', 'w', encoding='utf-8').write(head + button + '</body>' + tail)
