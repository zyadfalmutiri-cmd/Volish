import os, re, subprocess
html = open('index.html', encoding='utf-8').read()
assert 'href="/styles.css"' not in html, 'already split'

css, files = [], []
os.makedirs('js', exist_ok=True)

def block(m):
    if m.group('style') is not None:
        css.append(m.group('style'))
        return '<link rel="stylesheet" href="/styles.css">' if len(css) == 1 else ''
    attrs, code = m.group('attrs'), m.group('code')
    # comments, external, JSON and tiny scripts stay where they are
    if code is None or 'src=' in attrs or len(code) < 500 or ('type=' in attrs and 'javascript' not in attrs):
        return m.group(0)
    name = 'js/part-%d.js' % (len(files) + 1)
    open(name, 'w', encoding='utf-8').write(code)
    files.append(name)
    return '<script%s src="/%s"></script>' % (attrs, name)

html = re.sub(r'<!--.*?-->|<style>(?P<style>.*?)</style>|<script(?P<attrs>[^>]*)>(?P<code>.*?)</script>', block, html, flags=re.S)

assert css and files, (len(css), files)
for f in files:
    subprocess.run(['node', '--check', f], check=True)
    print(f, os.path.getsize(f))

button = '''<a href="https://t.me/Volishbot" target="_blank" rel="noopener"
   style="position:fixed;bottom:16px;right:16px;z-index:300;background:#26433A;color:#F3E9D7;padding:12px 18px;border-radius:99px;font-size:14px">
  جرّبه في تيلقرام ✈️
</a>
'''
head, tail = html.rsplit('</body>', 1)
open('styles.css', 'w', encoding='utf-8').write('\n'.join(css))
open('index.html', 'w', encoding='utf-8').write(head + button + '</body>' + tail)
