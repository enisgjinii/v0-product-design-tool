const fs = require('fs');
const gltf = JSON.parse(fs.readFileSync('/Users/enisgjini/Desktop/v0-product-design-tool/public/models/unicorn bottles/16.5ML V3 PET UNICORN BOTTLE clear gold with black .glb', 'utf8').split('JSON')[1].split('BIN')[0].trim());
gltf.meshes.forEach((m, i) => {
    console.log(`Mesh ${i}: ${m.name}`);
});
gltf.nodes.forEach((n, i) => {
    console.log(`Node ${i}: ${n.name} uses Mesh ${n.mesh}`);
});
