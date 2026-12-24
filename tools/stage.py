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
    # next/src sits one folder deeper than src: '../../lib/' there is '../lib/' here. 0.15.5 went live without this and could not load (24 Dec 2026)
    for f in os.listdir(j('next', 'src')):
        t = open(j('next', 'src', f), encoding='utf-8', newline='').read().replace('../../lib/', '../lib/')
        assert '../../' not in t, f + ' reaches outside the game folder'
        open(j('src', f), 'w', encoding='utf-8', newline='').write(t)
    shutil.copy(j('next', 'index.src.html'), j('index.src.html')); subprocess.check_call([sys.executable, j('tools', 'build_index.py'), v])
    # every import must lead to a file inside this repo that git knows about
    known = set(subprocess.check_output(['git', 'ls-files'], cwd=root, text=True).split('\n')); bad = []
    for f in os.listdir(j('src')):
        for x in re.findall(r'''(?:from|import)\s*\(?['"](\.[^'"]+)['"]''', open(j('src', f), encoding='utf-8').read()):
            q = os.path.normpath('src/' + x).replace('\\', '/')
            if q not in known: bad.append(f + ' -> ' + q)
    if bad: sys.exit('DO NOT PUSH, not in git: ' + ', '.join(sorted(set(bad))))
    print('imports ok')
