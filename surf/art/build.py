"""Rebuild surf/models/*.json with Blender's Python module:  pip install bpy  then  python surf/art/build.py [hands weapons figures] [only=name,name]
Each file is a .glb wrapped in JSON, because the page host does not serve .glb files. The .glb is left beside it to open in Blender."""
import base64, importlib, json, os, sys, time
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import kit
only = [a[5:].split(',') for a in sys.argv if a.startswith('only=')]
for name in [a for a in sys.argv[1:] if '=' not in a] or ['hands', 'weapons', 'figures']:
    t, done = time.time(), []
    for make in importlib.import_module(name).ALL:
        if only and make.__name__ not in only[0]:
            continue
        m = make(); m.bake(ground=False, reach={'hands': .5, 'weapons': .4, 'figures': .14}[name], strength=.6 if name == 'hands' else .42); done.append(m)
        print(f'  {m.name}: {sum(len(b[4]) // 3 for b in m.baked.values())} triangles', flush=True)
    path = os.path.join(here, '..', 'models', name + ('-part' if only else ''))
    tris, size = kit.write_glb(done, path + '.glb')
    with open(path + '.glb', 'rb') as glb, open(path + '.json', 'w') as out:
        json.dump({'glb': base64.b64encode(glb.read()).decode()}, out)
    print(f'{name}: {tris} triangles, {size / 1e6:.2f} MB, {time.time() - t:.0f}s')
