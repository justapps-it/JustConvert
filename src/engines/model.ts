// 3D models with three.js loaders and exporters.
import { Group, Mesh, MeshStandardMaterial, Object3D, Points, PointsMaterial, Scene, type BufferGeometry } from 'three';
import type { ConvertRequest, FileData } from '../core/types';
import { decodeText, rename, toBytes, textFile } from './util';

const ab = (d: Uint8Array) => d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer;

function meshFrom(geometry: BufferGeometry): Object3D {
  if (!geometry.index && !geometry.getAttribute('normal') && geometry.getAttribute('position')?.count && !geometry.groups.length) {
    // PLY point clouds have neither faces nor normals.
    const hasFaces = geometry.getAttribute('position').count % 3 === 0 && geometry.getAttribute('position').count > 2;
    if (!hasFaces) return new Points(geometry, new PointsMaterial({ size: 0.01, vertexColors: Boolean(geometry.getAttribute('color')) }));
  }
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
  return new Mesh(geometry, new MeshStandardMaterial({ color: 0xcccccc, vertexColors: Boolean(geometry.getAttribute('color')) }));
}

async function load(file: FileData, from: string): Promise<Object3D> {
  switch (from) {
    case 'glb':
    case 'gltf': {
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const gltf = await new GLTFLoader().parseAsync(from === 'glb' ? ab(file.data) : decodeText(file.data), '');
      return gltf.scene;
    }
    case 'obj': {
      const { OBJLoader } = await import('three/examples/jsm/loaders/OBJLoader.js');
      return new OBJLoader().parse(decodeText(file.data));
    }
    case 'stl': {
      const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js');
      return meshFrom(new STLLoader().parse(ab(file.data)));
    }
    case 'ply': {
      const { PLYLoader } = await import('three/examples/jsm/loaders/PLYLoader.js');
      return meshFrom(new PLYLoader().parse(ab(file.data)));
    }
    case 'fbx': {
      const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
      return new FBXLoader().parse(ab(file.data), '');
    }
    case 'dae': {
      const { ColladaLoader } = await import('three/examples/jsm/loaders/ColladaLoader.js');
      const res = new ColladaLoader().parse(decodeText(file.data), '');
      if (!res) throw new Error('Invalid Collada file');
      return res.scene;
    }
    case '3mf': {
      const { ThreeMFLoader } = await import('three/examples/jsm/loaders/3MFLoader.js');
      return new ThreeMFLoader().parse(ab(file.data));
    }
    case '3ds': {
      const { TDSLoader } = await import('three/examples/jsm/loaders/TDSLoader.js');
      return new TDSLoader().parse(ab(file.data), '');
    }
    case 'amf': {
      const { AMFLoader } = await import('three/examples/jsm/loaders/AMFLoader.js');
      return new AMFLoader().parse(ab(file.data));
    }
    default:
      throw new Error(`Unsupported 3D format ${from}`);
  }
}

async function save(scene: Scene, to: string): Promise<Uint8Array | string> {
  switch (to) {
    case 'glb':
    case 'gltf': {
      const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
      const res = await new GLTFExporter().parseAsync(scene, { binary: to === 'glb' });
      return to === 'glb' ? toBytes(res as ArrayBuffer) : JSON.stringify(res, null, 2);
    }
    case 'obj': {
      const { OBJExporter } = await import('three/examples/jsm/exporters/OBJExporter.js');
      return new OBJExporter().parse(scene);
    }
    case 'stl': {
      const { STLExporter } = await import('three/examples/jsm/exporters/STLExporter.js');
      return toBytes(new STLExporter().parse(scene, { binary: true }) as DataView);
    }
    case 'ply': {
      const { PLYExporter } = await import('three/examples/jsm/exporters/PLYExporter.js');
      return new Promise((resolve) =>
        new PLYExporter().parse(scene, (res) => resolve(typeof res === 'string' ? res : toBytes(res as ArrayBuffer)), { binary: true }),
      );
    }
    case 'usdz': {
      const { USDZExporter } = await import('three/examples/jsm/exporters/USDZExporter.js');
      return toBytes(await new USDZExporter().parseAsync(scene));
    }
    default:
      throw new Error(`Unsupported 3D format ${to}`);
  }
}

export async function convert({ file, from, to }: ConvertRequest): Promise<FileData[]> {
  const object = await load(file, from);
  const scene = new Scene();
  scene.add(object instanceof Scene ? new Group().add(...object.children) : object);
  scene.updateMatrixWorld(true);
  const out = await save(scene, to);
  const name = rename(file.name, to);
  return [typeof out === 'string' ? textFile(name, out) : { name, data: out }];
}
