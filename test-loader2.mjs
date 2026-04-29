import * as THREE from 'three';
import fs from 'fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

// Setup basic environment to run GLTFLoader in Node
import { TextDecoder, TextEncoder } from 'util';
global.TextDecoder = TextDecoder;
global.TextEncoder = TextEncoder;

const buffer = fs.readFileSync('/Users/enisgjini/Desktop/v0-product-design-tool/public/models/unicorn bottles/16.5ML V3 PET UNICORN BOTTLE clear gold with black .glb');
const arrayBuffer = new ArrayBuffer(buffer.length);
const view = new Uint8Array(arrayBuffer);
for (let i = 0; i < buffer.length; ++i) {
    view[i] = buffer[i];
}

const dracoLoader = new DRACOLoader();
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

loader.parse(arrayBuffer, '', (gltf) => {
    gltf.scene.traverse((child) => {
        if (child.isMesh) {
            console.log("Three.js Mesh name:", child.name);
        }
    });
}, (err) => {
    console.error(err);
});
