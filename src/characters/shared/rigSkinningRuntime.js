import { Matrix4, Quaternion } from './math3dChar.js';

/**
 * Shared 26-bone hierarchy & CPU skinning data builder for CAIRO 3D rigs
 * (Zero-Three.js native runtime for LC ENGINE).
 */
export function buildRigSkeleton(skeletonSpec) {
  const bones = [];
  const boneMap = {};

  for (let i = 0; i < skeletonSpec.length; i++) {
    const spec = skeletonSpec[i];
    const bone = {
      index: i,
      name: spec.name,
      parentName: spec.parent,
      parent: null,
      children: [],
      bindPosition: [spec.position[0], spec.position[1], spec.position[2]],
      position: { x: spec.position[0], y: spec.position[1], z: spec.position[2] },
      quaternion: new Quaternion(0, 0, 0, 1),
      scale: { x: 1, y: 1, z: 1 },
      localMatrix: new Matrix4(),
      worldMatrix: new Matrix4(),
      inverseBindMatrix: new Matrix4(),
      skinMatrix: new Matrix4()
    };

    if (spec.parent && boneMap[spec.parent]) {
      const parent = boneMap[spec.parent];
      bone.parent = parent;
      parent.children.push(bone);
    }

    bones.push(bone);
    boneMap[spec.name] = bone;
  }

  // Update rest pose world matrices and compute inverse bind matrices
  updateBonesWorldMatrices(bones);
  for (let i = 0; i < bones.length; i++) {
    bones[i].inverseBindMatrix.copy(bones[i].worldMatrix).invert();
  }

  return { bones, boneMap };
}

export function resetBonesToBindPose(bones) {
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i];
    b.position.x = b.bindPosition[0];
    b.position.y = b.bindPosition[1];
    b.position.z = b.bindPosition[2];
    b.quaternion.set(0, 0, 0, 1);
    b.scale.x = 1;
    b.scale.y = 1;
    b.scale.z = 1;
  }
}

export function updateBonesWorldMatrices(bones) {
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i];
    b.localMatrix.compose(b.position, b.quaternion, b.scale);
    if (b.parent) {
      b.worldMatrix.multiplyMatrices(b.parent.worldMatrix, b.localMatrix);
    } else {
      b.worldMatrix.copy(b.localMatrix);
    }
    b.skinMatrix.multiplyMatrices(b.worldMatrix, b.inverseBindMatrix);
  }
}

export function createSkinnedMeshPart(name, geometry, material, group = 'body') {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position.array;
  const norm = g.attributes.normal.array;
  const vertexCount = g.attributes.position.count;
  const uv = g.attributes.uv ? g.attributes.uv.array : new Float32Array(vertexCount * 2);
  const color = g.attributes.color ? g.attributes.color.array : null;
  const skinIndex = g.attributes.skinIndex ? g.attributes.skinIndex.array : new Uint16Array(vertexCount * 4);
  const skinWeight = g.attributes.skinWeight ? g.attributes.skinWeight.array : new Float32Array(vertexCount * 4);

  return {
    name,
    group,
    geometry: g,
    material,
    visible: true,
    vertexCount,
    positions: pos,
    normals: norm,
    uvs: uv,
    colors: color,
    skinIndices: skinIndex,
    skinWeights: skinWeight,
    setGeometry(newGeo) {
      const ng = newGeo.index ? newGeo.toNonIndexed() : newGeo;
      if (!ng.attributes.normal) ng.computeVertexNormals();
      this.geometry = ng;
      this.vertexCount = ng.attributes.position.count;
      this.positions = ng.attributes.position.array;
      this.normals = ng.attributes.normal.array;
      this.uvs = ng.attributes.uv ? ng.attributes.uv.array : new Float32Array(this.vertexCount * 2);
      this.colors = ng.attributes.color ? ng.attributes.color.array : null;
      this.skinIndices = ng.attributes.skinIndex ? ng.attributes.skinIndex.array : new Uint16Array(this.vertexCount * 4);
      this.skinWeights = ng.attributes.skinWeight ? ng.attributes.skinWeight.array : new Float32Array(this.vertexCount * 4);
      this._dirtyGeometry = true;
    }
  };
}
