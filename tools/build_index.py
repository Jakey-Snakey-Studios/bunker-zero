# Assemble index.html: index.src.html + the studio JSS-FIT block (from Steel Badge) + the JSS-SHELL block (home repo).
# python tools/build_index.py <version>
import re, sys, os
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here); repos = os.path.dirname(root)
v = sys.argv[1]
src = open(os.path.join(root, 'index.src.html'), encoding='utf-8').read()
sb = open(os.path.join(repos, 'steel-badge', 'index.html'), encoding='utf-8').read()
fit = re.search(r'<script>\s*\(function \(\) \{ /\* JSS-FIT.*?</script>', sb, re.S).group(0)
shell = open(os.path.join(repos, 'jakey-snakey-studios.github.io', 'studio', 'jss-shell.html'), encoding='utf-8').read()
out = src.replace('<!--FIT-->', fit).replace('<!--SHELL-->', shell).replace('__V__', v)
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8', newline='\n').write(out)
print('index.html', len(out), 'bytes, v' + v)
