import * as THREE from 'three';
import fs from 'fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

// Setup basic environment to run GLTFLoader in Node
import { TextDecoder, TextEncoder } from 'util';
global.TextDecoder = TextDecoder;
global.TextEncoder = TextEncoder;

// We need a proper loader setup. This is a bit tricky in pure Node.
// Let's just manually parse the glTF structure again to be absolutely sure what Three.js gets.
