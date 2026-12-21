# Fetch Poly Haven (CC0) models as single GLBs with WebP textures, and HDRIs.
# python tools/fetch_ph.py models <out_dir> <res> id [id ...]
# python tools/fetch_ph.py hdri <out_dir> <res> id [id ...]
import io, json, struct, sys, os, urllib.request
from PIL import Image

UA = {'User-Agent': 'jss-asset-fetch'}
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120).read()

def pack(gltf, files, out, maxtex):
    j = gltf; blob = bytearray(); views = []
    def add(data):
        while len(blob) % 4: blob.append(0)
        off = len(blob); blob.extend(data); views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}); return len(views) - 1
    # buffers -> one buffer, remap bufferViews
    bufbase = []
    for b in j['buffers']:
        data = files[b['uri']]
        while len(blob) % 4: blob.append(0)
        bufbase.append(len(blob)); blob.extend(data)
    for v in j['bufferViews']:
        v['byteOffset'] = v.get('byteOffset', 0) + bufbase[v['buffer']]; v['buffer'] = 0
    views = j['bufferViews']
    normals = set()
    for m in j.get('materials', []):
        if 'normalTexture' in m: normals.add(j['textures'][m['normalTexture']['index']]['source'])
    for i, im in enumerate(j.get('images', [])):
        pic = Image.open(io.BytesIO(files[im.pop('uri')]))
        if max(pic.size) > maxtex:
            s = maxtex / max(pic.size); pic = pic.resize((max(1, int(pic.size[0] * s)), max(1, int(pic.size[1] * s))), Image.LANCZOS)
        o = io.BytesIO(); pic.save(o, 'WEBP', quality=95 if i in normals else 88, method=6)
        while len(blob) % 4: blob.append(0)
        off = len(blob); blob.extend(o.getvalue()); views.append({'buffer': 0, 'byteOffset': off, 'byteLength': o.tell()})
        im['bufferView'] = len(views) - 1; im['mimeType'] = 'image/webp'
    for t in j.get('textures', []):
        t['extensions'] = {'EXT_texture_webp': {'source': t.pop('source')}}
    j['extensionsUsed'] = sorted(set(j.get('extensionsUsed', []) + ['EXT_texture_webp']))
    j['extensionsRequired'] = sorted(set(j.get('extensionsRequired', []) + ['EXT_texture_webp']))
    while len(blob) % 4: blob.append(0)
    j['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    out_b = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
    open(out, 'wb').write(out_b)
    tris = sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives'] if 'indices' in p)
    return tris, len(out_b)

mode, outd, res = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(outd, exist_ok=True)
for aid in sys.argv[4:]:
    f = json.loads(get(f'https://api.polyhaven.com/files/{aid}'))
    if mode == 'hdri':
        u = f['hdri'][res]['hdr']['url']; d = get(u); open(os.path.join(outd, f'{aid}_{res}.hdr'), 'wb').write(d); print(aid, len(d) // 1024, 'KB'); continue
    g = f['gltf'][res]['gltf']; gl = json.loads(get(g['url'])); files = {}
    for rel, inc in g.get('include', {}).items(): files[rel] = get(inc['url'])
    maxtex = int(res.rstrip('k')) * 1024
    tris, size = pack(gl, files, os.path.join(outd, aid + '.glb'), maxtex)
    print(f'{aid}: {tris} tris, {size // 1024} KB')
