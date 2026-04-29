const fs = require('fs');
const gltf = JSON.parse(fs.readFileSync('/Users/enisgjini/Desktop/v0-product-design-tool/public/models/unicorn bottles/16.5ML V3 PET UNICORN BOTTLE clear gold with black .glb', 'utf8').split('JSON')[1].split('BIN')[0].trim());
const nodes = gltf.nodes;
const meshes = gltf.meshes;

console.log("Scene Nodes:");
gltf.scenes[0].nodes.forEach(nIndex => {
    const node = nodes[nIndex];
    console.log("- Node name:", node.name, "points to mesh index:", node.mesh);
    if (node.mesh !== undefined) {
         console.log("  -> Which is mesh named:", meshes[node.mesh].name);
    }
});
