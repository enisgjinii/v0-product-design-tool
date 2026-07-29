const fs = require('fs');
const path = require('path');
const dir = '/Users/enisgjini/Desktop/v0-product-design-tool/public/models/unicorn bottles/';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.glb'));

for (const f of files) {
    try {
        const file = fs.readFileSync(path.join(dir, f));
        const offset = file.readUInt32LE(12);
        const jsonChunk = file.slice(20, 20 + offset);
        const gltf = JSON.parse(jsonChunk.toString());
        const cgabNode = gltf.nodes.find(n => n.name === 'CGAB1-10MLV3.002');
        if (cgabNode) {
             const meshIndex = cgabNode.mesh;
             const meshName = gltf.meshes[meshIndex].name;
             console.log(f, 'has node CGAB1-10MLV3.002 which uses mesh:', meshName);
        }
    } catch (_error) {
        // Skip malformed model files while probing this historical node name.
    }
}
