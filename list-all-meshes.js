const fs = require('fs');
const path = require('path');
const dir = '/Users/enisgjini/Desktop/v0-product-design-tool/public/models/unicorn bottles/';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.glb'));
const uniqueMeshes = new Set();
const uniqueNodes = new Set();
for (const f of files) {
    try {
        const file = fs.readFileSync(path.join(dir, f));
        const offset = file.readUInt32LE(12);
        const jsonChunk = file.slice(20, 20 + offset);
        const gltf = JSON.parse(jsonChunk.toString());
        gltf.meshes.forEach(m => {
            if (m.name) uniqueMeshes.add(m.name);
        });
        gltf.nodes.forEach(n => {
            if (n.name) uniqueNodes.add(n.name);
        });
    } catch (_error) {
        // Skip malformed model files while collecting available mesh metadata.
    }
}
console.log("Meshes:");
console.log(Array.from(uniqueMeshes));
console.log("Nodes:");
console.log(Array.from(uniqueNodes));
