// Compress the Blender room for the web.
//   node tools/compress-room.mjs [in.glb] [out.glb]
//
// - Drops FrontReturn (the camera orbits inside the room; it would occlude).
// - Splits meshes into two groups, "NoCast" (walls, ceiling, floor, reeds,
//   cords, leaf branches) and "Cast" (furniture), so the scene can keep big
//   surfaces from casting shadows after meshes are merged.
// - Merges meshes per group and material: 229 draw calls → ~20.
// - Meshopt geometry + quantisation. Textures are already WebP from Blender.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, meshopt, prune, weld, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const [src = 'assets/room/the-design-edit-room-v2.glb', out = 'assets/room/room.glb'] = process.argv.slice(2);
const NO_CAST = /Wall|Ceiling|Floor|Reed|Cord|Leaf_branch/;

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const doc = await io.read(src);
const root = doc.getRoot();

for (const n of root.listNodes()) if (n.getName() === 'FrontReturn') n.dispose();

// Bake world transforms so every mesh node can be re-parented freely.
await doc.transform(flatten());
const scene = root.getDefaultScene() || root.listScenes()[0];
const cast = doc.createNode('Cast'), noCast = doc.createNode('NoCast');
for (const n of [...scene.listChildren()]) {
  if (!n.getMesh()) continue;
  scene.removeChild(n);
  (NO_CAST.test(n.getName()) ? noCast : cast).addChild(n);
}
scene.addChild(cast).addChild(noCast);

await doc.transform(
  dedup(),
  join({ keepNamed: false }),
  weld(),
  quantize(),
  meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  prune(),
);
await io.write(out, doc);
console.log('meshes:', root.listMeshes().length, '→', out);
