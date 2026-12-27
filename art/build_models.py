"""Rebuild models/*.json (each a .glb wrapped in JSON; the .glb is left beside it to open in Blender):  pip install bpy  then  python art/build_models.py [name ...]"""
import base64, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, characters
SETS = {'characters': characters.ALL}
try:
    import world
    SETS.update(towers=world.TOWERS, world=world.WORLD)
except ImportError:
    pass
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models')
for name in sys.argv[1:] or SETS:
    t, done = time.time(), []
    for make in SETS[name]:
        m = make(); m.bake(); done.append(m)
        print(f'  {m.name}: {sum(len(b[4]) // 3 for b in m.baked.values())} triangles', flush=True)
    path = os.path.join(root, name)
    tris, size = kit.write_glb(done, path + '.glb')
    with open(path + '.glb', 'rb') as glb, open(path + '.json', 'w') as out:
        json.dump({'glb': base64.b64encode(glb.read()).decode()}, out)
    print(f'{name}: {tris} triangles, {size / 1e6:.2f} MB, {time.time() - t:.0f}s')
