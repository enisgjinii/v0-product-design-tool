const fs = require('fs');

const dir = '/Users/enisgjini/Desktop/v0-product-design-tool/public/models/unicorn bottles/';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.glb'));

for (const file of files) {
  const filePath = dir + file;
  const buffer = fs.readFileSync(filePath);
  const offset = buffer.readUInt32LE(12);
  const jsonChunk = buffer.slice(20, 20 + offset);
  const gltf = JSON.parse(jsonChunk.toString());
  
  const targetNode = gltf.nodes.find(n => n.name === 'CGAB1-10MLV3.002' || n.name === 'CGAB1-10MLV3002' || n.name.startsWith('CGAB1-'));
  if (targetNode) {
     console.log(file, '-> node', targetNode.name, 'uses mesh', gltf.meshes[targetNode.mesh].name);
  }
}
