# Test builds live in next/ (its own src/ and index.src.html; models, sounds and libraries are shared with the live game).
# python tools/stage.py build <version>    rebuild next/index.html
# python tools/stage.py promote <version>  after Jacob signs off: copy next/ over the live src/ and index.src.html, build index.html
import os, re, shutil, subprocess, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); nx = os.path.join(root, 'next'); cmd, v = sys.argv[1:3]
j = lambda *a: os.path.join(root, *a)
if cmd == 'build':
    live, live_src = open(j('index.html'), 'rb').read(), open(j('index.src.html'), 'rb').read()
    try:
        shutil.copy(j('next', 'index.src.html'), j('index.src.html')); subprocess.check_call([sys.executable, j('tools', 'build_index.py'), v])
        s = open(j('index.html'), encoding='utf-8').read()
    finally:
        open(j('index.html'), 'wb').write(live); open(j('index.src.html'), 'wb').write(live_src)
    s = re.sub(r'(<head[^>]*>|<meta charset[^>]*>)', r'\1<base href="../"><meta name="robots" content="noindex">', s, count=1).replace('src="src/main.js', 'src="next/src/main.js')
    assert '<base href' in s and 'next/src/main.js' in s
    open(j('next', 'index.html'), 'w', encoding='utf-8', newline='\n').write(s)
elif cmd == 'promote':
    for f in os.listdir(j('next', 'src')): shutil.copy(j('next', 'src', f), j('src', f))
    shutil.copy(j('next', 'index.src.html'), j('index.src.html')); subprocess.check_call([sys.executable, j('tools', 'build_index.py'), v])
