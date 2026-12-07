"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";

// Blend the facial planes and neck into a single sculpted surface.
function blend(a, b, radius) {
  const overlap = Math.max(radius - Math.abs(a - b), 0);
  return Math.min(a, b) - overlap * overlap / (4 * radius);
}

function oval(x, y, z, width, height, depth) {
  return (Math.sqrt((x / width) ** 2 + (y / height) ** 2 + (z / depth) ** 2) - 1)
    * Math.min(width, height, depth);
}

function biteLine(x) {
  return -.214 + 1.68 * x * x - .073 * x;
}

function bustDistance(x, y, z) {
  const side = Math.abs(x);
  let skin = oval(x, y - .19, z + .035, .32, .35, .29);
  // Paired frontal ridges carry the horn bases down into the brow.
  const ridge = side - .096 - (y - .17) * .40;
  skin = blend(skin, oval(ridge, y - .31, z - .14 + (y - .29) * .40,
    .069, .188, .095), .048);
  // Plane off the sides of the mandible and taper them toward the chin.
  const mandible = Math.max(oval(x, y + .095, z - .025, .32, .295, .245),
    side - .29 - .25 * Math.min(0, y + .12),
    .64 * side - .35 - y);
  skin = blend(skin, mandible, .052);
  skin = blend(skin, oval(x, y + .31, z - .16, .145, .104, .13), .045);
  // Sweep a thin ear shell out from each temple and hollow its front surface.
  const earT = THREE.MathUtils.clamp((side - .255) / .37, 0, 1);
  const earY = -.026 + .166 * earT + .035 * Math.sin(Math.PI * earT);
  const earZ = -.015 - .065 * earT;
  const earHeight = .128 * (1 - earT) + .009;
  const earDepth = .065 * (1 - earT) + .007;
  const shell = Math.max(side - .625, .245 - side,
    (Math.hypot((y - earY) / earHeight, (z - earZ) / earDepth) - 1) * earDepth);
  const hollow = oval(side - .435, y - earY, z - earZ - earDepth, .154, earHeight * .62, earDepth * .78);
  skin = blend(skin, Math.max(shell, -hollow), .035);
  const chinT = THREE.MathUtils.clamp((-y - .27) / .20, 0, 1);
  const chin = Math.max(-.47 - y, y + .265,
    Math.hypot(x, z - .166) - (.102 * (1 - chinT) + .012));
  skin = blend(skin, chin, .026);
  const eyeLine = y - .08 - .42 * (side - .15);
  skin = Math.max(skin, -oval(side - .15, eyeLine, z - .25, .12, .080, .11));
  skin = blend(skin, oval(side - .146, eyeLine - .052, z - .242, .153, .057, .086), .028);
  const lidArch = 1 - ((side - .15) / .097) ** 2;
  skin = blend(skin, oval(side - .15, eyeLine + .015 + .018 * lidArch,
    z - .24, .102, .017, .037), .017);
  skin = blend(skin, oval(side - .22, y + .027 - .43 * (side - .21), z - .177, .107, .061, .102), .024);
  skin = blend(skin, oval(side - .235, y + .155, z - .065, .061, .105, .14), .038);
  skin = blend(skin, oval(x, y - .003, z - .28 + y * .26, .053, .15, .075), .026);
  skin = blend(skin, oval(side - .047, y + .104, z - .285, .047, .034, .048), .02);
  // The lifted muzzle folds into the cheek on either side of the exposed bite.
  skin = blend(skin, oval(side - .112 + .66 * (y + .12), y + .12,
    z - .219, .057, .09, .069), .032);
  const smile = y - biteLine(x);
  const lipFront = .265 - .95 * x * x;
  skin = blend(skin, oval(x, smile, z - lipFront, .20, .091, .049), .021);
  const mouth = oval(x, smile - .005, z - lipFront - .044, .19, .073, .104);
  const nostril = oval(side - .047, y + .119, z - .322, .022, .018, .032);
  return Math.max(skin, -mouth, -nostril);
}

function torsoDistance(x, y, z) {
  const side = Math.abs(x);
  let body = oval(x, y + 1.09, z + .055, .70, .61, .35);
  body = blend(body, oval(x, y + 1.81, z + .03, .46, .72, .28), .16);
  body = blend(body, oval(x, y + 2.32, z + .06, .52, .34, .32), .12);
  // Trapezius slopes from the neck into each deltoid.
  body = blend(body, oval(side - .34, y + .62 + .37 * side, z + .10, .39, .16, .23), .09);
  body = blend(body, oval(side - .69, y + .92, z + .07, .23, .28, .27), .085);
  // Low clavicles cross the upper chest and turn back into the shoulder sockets.
  body = blend(body, oval(side - .32, y + .74 - .12 * side,
    z - .14 + .15 * side, .32, .046, .078), .036);
  body = blend(body, oval(side - .12 + .18 * (y + .55), y + .54,
    z - .10, .048, .24, .063), .039);
  // A subtle sternum separates the pectorals. The obliques frame the abdomen.
  body = blend(body, oval(side - .33, y + .97 - .12 * side, z - .203, .33, .22, .15), .067);
  body = blend(body, oval(side - .34 - .21 * (y + 1.60), y + 1.60, z - .095, .15, .45, .17), .067);
  for (let row = 0; row < 3; row++) {
    body = blend(body, oval(side - .137, y + 1.29 + row * .225,
      z - (.238 - row * .018), .14, .142, .091), .048);
  }
  body = blend(body, oval(x, y + .47, z + .045, .195, .34, .196), .07);
  return body;
}

function makeBustGeometry(material) {
  const size = 112;
  const bust = new MarchingCubes(size, material, false, false, 100000);
  bust.isolation = 0;
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const px = (2 * x / size - 1) * 1.22;
        const py = (2 * y / size - 1) * 1.72 - .98;
        const pz = (2 * z / size - 1) * .64;
        if (py > -.10) {
          bust.field[x + size * (y + size * z)] = -bustDistance(px, py, pz);
        } else {
          const torso = torsoDistance(px, py, pz);
          const surface = py < -.50 ? torso : blend(torso, bustDistance(px, py, pz), .055);
          bust.field[x + size * (y + size * z)] = -surface;
        }
      }
    }
  }
  bust.update();
  // Keep just the generated triangles for the permanent, skinned mesh.
  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "normal"]) {
    const values = bust.geometry.attributes[name].array.slice(0, bust.count * 3);
    geometry.setAttribute(name, new THREE.BufferAttribute(values, 3));
  }
  geometry.scale(1.22, 1.72, .64);
  geometry.translate(0, -.98, 0);
  bust.geometry.dispose();
  return geometry;
}

function makeHorn(side, material) {
  const path = new THREE.CatmullRomCurve3([
    [.19, .355, -.015], [.29, .51, -.045], [.365, .67, -.075],
    [.397, .83, -.08], [.41, .975, -.045], [.43, 1.075, .015],
  ].map(([x, y, z]) => new THREE.Vector3(side * x, y, z)));
  const segments = 96;
  const radialSegments = 32;
  const geometry = new THREE.TubeGeometry(path, segments, 1, radialSegments, false);
  const vertices = geometry.attributes.position;
  const colors = new Float32Array(vertices.count * 3);
  const point = new THREE.Vector3();
  for (let ring = 0; ring <= segments; ring++) {
    const t = ring / segments;
    const center = path.getPointAt(t);
    const taper = .158 * (1 - t) ** .83;
    for (let j = 0; j <= radialSegments; j++) {
      const index = ring * (radialSegments + 1) + j;
      const angle = j * Math.PI * 2 / radialSegments;
      const flute = Math.cos(9 * angle + 2.8 * t);
      const ridge = (.5 + .5 * Math.sin(86 * t + 2 * Math.sin(11 * t) + .65 * Math.cos(angle))) ** 4;
      const radius = taper * (1 + .032 * flute + .065 * ridge * (1 - t));
      point.fromBufferAttribute(vertices, index).sub(center).multiplyScalar(radius).add(center);
      point.z += side * .024 * t * t;
      vertices.setXYZ(index, point.x, point.y, point.z);
      const grain = .57 + .19 * t + .15 * ridge + .09 * flute;
      colors[index * 3] = grain;
      colors[index * 3 + 1] = grain * .94;
      colors[index * 3 + 2] = grain * .88;
    }
  }
  geometry.computeVertexNormals();
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  // Morph the tips into an exaggerated hook while keeping each root attached.
  const curled = vertices.clone();
  for (let i = 0; i < vertices.count; i++) {
    const t = Math.floor(i / (radialSegments + 1)) / segments;
    curled.setXYZ(i, vertices.getX(i) - side * .075 * t ** 2,
      vertices.getY(i) - .13 * t ** 3, vertices.getZ(i) + .08 * t ** 2);
  }
  geometry.morphAttributes.position = [curled];
  return new THREE.Mesh(geometry, material);
}

function makeTeeth(enamel) {
  const teeth = new THREE.Group();
  function tooth(x, upper, length, radius) {
    // The broad root narrows gradually, then hooks back toward the jaw.
    const profile = [[.76, 0], [1, .12], [.82, .43], [.51, .72], [.21, .91], [0, 1]];
    const geometry = new THREE.LatheGeometry(profile.map(([r, t]) =>
      new THREE.Vector2(r * radius, t * length)), 18);
    const vertices = geometry.attributes.position;
    const colors = new Float32Array(vertices.count * 3);
    for (let i = 0; i < vertices.count; i++) {
      const t = vertices.getY(i) / length;
      vertices.setZ(i, vertices.getZ(i) * .79 - length * .29 * t * t);
      vertices.setX(i, vertices.getX(i) - Math.sign(x) * length * .09 * t * t);
      // Stained roots disappear under the lip; the worn tip catches more light.
      const crown = THREE.MathUtils.smoothstep(t, .04, .67);
      colors[i * 3] = .48 + .46 * crown;
      colors[i * 3 + 1] = .35 + .54 * crown;
      colors[i * 3 + 2] = .22 + .59 * crown;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, enamel);
    const lip = .073 * Math.sqrt(1 - (x / .19) ** 2);
    mesh.position.set(x, biteLine(x) + .005 + (upper ? lip : -lip),
      .293 - .95 * x * x);
    mesh.rotation.z = (upper ? Math.PI : 0) - .11 * x / .128;
    teeth.add(mesh);
  }
  for (const side of [-1, 1]) {
    tooth(side * .128, true, .114, .024);
    tooth(side * .089, false, .062, .017);
    for (const x of [.014, .042, .07]) tooth(side * x, true, .031, .014);
    for (const x of [.013, .039, .065]) tooth(side * x, false, .024, .012);
  }
  return teeth;
}

function makeChestInscription() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const context = canvas.getContext("2d");
  context.font = "bold 88px Georgia, serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = 9;
  context.strokeStyle = "#281716";
  context.strokeText("im a bum", 256, 80);
  context.fillStyle = "#d8c6b8";
  context.shadowColor = "rgba(120, 12, 16, .75)";
  context.shadowBlur = 12;
  context.fillText("im a bum", 256, 80);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const inscription = new THREE.Mesh(new THREE.PlaneGeometry(.78, .24), material);
  inscription.position.set(0, -1.08, .39);
  return inscription;
}

function makeLiquidSkin(time) {
  // A repeating volume follows the sculpt through bends without UV seams.
  const size = 32;
  const grain = new Uint8Array(size ** 3);
  let seed = 0x582da3;
  for (let i = 0; i < grain.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grain[i] = seed >>> 24;
  }
  const texture = new THREE.Data3DTexture(grain, size, size, size);
  texture.format = THREE.RedFormat;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  const material = new THREE.MeshStandardMaterial({ color: 0x323132, roughness: .87 });
  material.addEventListener("dispose", () => texture.dispose());
  material.onBeforeCompile = shader => {
    shader.uniforms.flowTime = time;
    shader.uniforms.skinGrain = { value: texture };
    shader.vertexShader = "varying vec3 skinPoint;\nuniform float flowTime;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", `
        #include <begin_vertex>
        skinPoint = position;
        #ifdef USE_SKINNING
          float ribHeight = position.y + 1.08;
          float ribs = exp(-9.0 * ribHeight * ribHeight) * smoothstep(-0.12, 0.2, position.z);
          float breath = 0.5 - 0.5 * cos(2.06 * flowTime + 0.24 * sin(flowTime * 0.81));
          transformed.z += 0.035 * ribs * breath;
          transformed.x += 0.022 * ribs * breath * position.x;
        #endif
      `,
    );
    shader.fragmentShader = "uniform highp sampler3D skinGrain;\nuniform float flowTime;\nvarying vec3 skinPoint;\n" +
      shader.fragmentShader.replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        vec3 p = skinPoint;
        float mottling = texture(skinGrain, p * .27).r;
        float pores = texture(skinGrain, p * 4.8).r;
        vec3 current = p * vec3(.64, .16, .52);
        current.x += .038 * sin(p.y * 4.1 + flowTime * .51);
        current.y += flowTime * .023;
        float ripple = texture(skinGrain, current + mottling * .042).r;
        float furrow = 1.0 - smoothstep(.015, .15, abs(ripple - .49));
        diffuseColor.rgb *= (.78 + .37 * mottling) * (1.0 - .18 * furrow);
        roughnessFactor = clamp(roughness + .10 * (pores - .5) - .065 * ripple, .71, .98);
      `).replace("#include <normal_fragment_maps>", `
        #include <normal_fragment_maps>
        vec3 across = cross(dFdy(-vViewPosition), normal);
        vec3 along = cross(normal, dFdx(-vViewPosition));
        float area = dot(dFdx(-vViewPosition), across);
        float relief = .0032 * ripple - .0009 * furrow + .00065 * pores;
        normal = normalize(normal - sign(area) *
          (dFdx(relief) * across + dFdy(relief) * along) / max(abs(area), 1e-10));
      `);
  };
  return material;
}

// Weight the jaw and skull to the head bone while the shoulders stay planted.
function rigBust(geometry, material, head) {
  const count = geometry.attributes.position.count;
  const indices = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const influence = THREE.MathUtils.smoothstep(geometry.attributes.position.getY(i), -.68, -.28);
    indices[i * 4 + 1] = 1;
    weights[i * 4] = 1 - influence;
    weights[i * 4 + 1] = influence;
  }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  const bust = new THREE.SkinnedMesh(geometry, material);
  const root = new THREE.Bone();
  head.position.y = -.4;
  root.add(head);
  bust.add(root);
  bust.bind(new THREE.Skeleton([root, head]));
  bust.frustumCulled = false;
  return bust;
}

function makeFeathers() {
  // Paired vanes with notched edges, a curved spine and fine diagonal barbs.
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const spine = t => 40 + 17 * t * t;
  for (let i = 0; i < 130; i++) {
    const t = i / 130;
    const width = 34 * Math.sin(Math.PI * t) ** .78;
    const y = 242 - t * 228;
    for (const side of [-1, 1]) {
      const shade = 26 + Math.round(5 * Math.sin(i * 2.7 + side));
      ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(spine(t), y);
      ctx.quadraticCurveTo(spine(t) + side * width * .7, y - 8,
        spine(t) + side * width * (i % 17 < 2 ? .75 : 1), y - width * .85);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "#252525";
  ctx.beginPath();
  ctx.moveTo(40, 255);
  ctx.quadraticCurveTo(40, 132, 57, 13);
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const materials = [.72, .81, .91, 1].map(opacity => new THREE.MeshBasicMaterial({
    map, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  const geometry = new THREE.PlaneGeometry(.085, .23);
  const group = new THREE.Group();
  for (let i = 0; i < 64; i++) {
    group.add(new THREE.Mesh(geometry, materials[i % materials.length]));
  }
  function drift(time, camera) {
    const width = camera.right - camera.left;
    const height = camera.top - camera.bottom;
    group.children.forEach((feather, i) => {
      const phase = i * 2.4;
      const speed = .75 + .25 * Math.cos(phase);
      const rise = (i * .618034 + time * .087 * speed / height) % 1;
      const across = THREE.MathUtils.euclideanModulo(i * .754878 +
        (time * .052 * speed + .19 * Math.sin(time * .48 + phase)) / width, 1);
      feather.position.set(camera.left + across * width, camera.position.y + camera.bottom + rise * height,
        .65 * Math.cos(phase));
      feather.rotation.set(.3 * Math.sin(time + phase), time * .68 + phase,
        -.42 + .52 * Math.sin(time * .8 + phase));
      const edge = Math.min(across * width, (1 - across) * width, rise * height, (1 - rise) * height);
      feather.scale.setScalar((.82 + .25 * Math.cos(phase)) * THREE.MathUtils.smoothstep(edge, 0, .12));
    });
  }
  function dispose() {
    geometry.dispose();
    materials.forEach(material => material.dispose());
    map.dispose();
  }
  return { group, drift, dispose };
}

// Sculpt in bind space from shoulder to fingertips. The same skin folds at the
// elbow and wrist throughout the climb, landing and upright stance.
function makeLimb(skin, front, side) {
  const upperLength = front ? .72 : .80;
  const lowerLength = front ? .67 : .74;
  const wristAt = upperLength + lowerLength;
  const width = front ? 1 : 1.24;
  const positions = [], triangles = [], indices = [], weights = [];
  const segments = 16;

  // Each row defines the center and elliptical section of an anatomical ring.
  function sweep(rows, onHand = false) {
    const first = positions.length / 3;
    rows.forEach(([cx, cy, cz, rx, rz], row) => {
      const elbow = THREE.MathUtils.smoothstep(cy, upperLength - .15, upperLength + .13);
      const wrist = onHand ? 1 : THREE.MathUtils.smoothstep(cy, wristAt - .045, wristAt + .055);
      for (let j = 0; j < segments; j++) {
        const angle = j / segments * Math.PI * 2;
        positions.push(cx + rx * Math.sin(angle), cy, cz + rz * Math.cos(angle));
        indices.push(0, 1, 2, 0);
        weights.push((1 - elbow) * (1 - wrist), elbow * (1 - wrist), wrist, 0);
        if (row + 1 < rows.length) {
          const a = first + row * segments + j;
          const b = first + row * segments + (j + 1) % segments;
          triangles.push(a, b, a + segments, b, b + segments, a + segments);
        }
      }
    });
  }

  // Full muscle bellies, a lean elbow, a proximal forearm ridge and tapered wrist.
  const profile = [[-.13, .014, 0], [-.06, .125, 0], [.035, .168, 0], [.17, .16, .009],
    [.32, .143, .022], [.48, .13, .015], [.61, .094, -.003],
    [upperLength, .093, -.026], [upperLength + .08, .099, -.015],
    [upperLength + .20, .112, .003], [upperLength + .34, .094, .008],
    [wristAt - .16, .066, .005], [wristAt - .035, .053, 0], [wristAt + .045, .064, 0],
    [wristAt + .108, .079, -.006], [wristAt + .166, .075, -.014],
    [wristAt + .185, .043, -.02], [wristAt + .192, .001, -.022]];
  sweep(profile.map(([y, r, z]) => [0, y, z, r * width,
    r * width * (y > wristAt ? .52 : .88)]));
  for (let digit = 0; digit < 5; digit++) {
    const thumb = digit === 0;
    const spread = (digit - 2.55) * .035 * side;
    const length = (thumb ? .106 : .17 - .02 * Math.abs(digit - 2)) * (front ? 1 : .76);
    const base = wristAt + (thumb ? .079 : .15);
    const finger = [[0,.020], [.21,.018], [.45,.016], [.54,.017], [.78,.012], [.90,.010], [1,.002]];
    sweep(finger.map(([t,r]) => [spread * (.83 + t * (thumb ? 1.05 : .39)), base + t * length,
      -.012 - .039 * t * t, r, r * .84]), true);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(triangles);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  geometry.computeVertexNormals();
  const upper = new THREE.Bone(), lower = new THREE.Bone(), hand = new THREE.Bone();
  lower.position.y = upperLength;
  hand.position.y = lowerLength;
  upper.add(lower);
  lower.add(hand);
  const mesh = new THREE.SkinnedMesh(geometry, skin);
  mesh.add(upper);
  mesh.bind(new THREE.Skeleton([upper, lower, hand]));
  mesh.frustumCulled = false;
  return { mesh, upper, lower, hand, upperLength, lowerLength, front, side };
}

function makeCrawler(skin) {
  const group = new THREE.Group();
  const limbs = [];
  for (const front of [true, false]) {
    for (const side of [-1, 1]) {
      const limb = makeLimb(skin, front, side);
      group.add(limb.mesh);
      limbs.push(limb);
    }
  }
  const up = new THREE.Vector3(0, 1, 0);
  const root = new THREE.Vector3(), joint = new THREE.Vector3(), grip = new THREE.Vector3();
  const axis = new THREE.Vector3(), bend = new THREE.Vector3(), rest = new THREE.Vector3();
  const forearm = new THREE.Quaternion(), palm = new THREE.Quaternion();
  const wristAngles = new THREE.Euler();
  function stride(distance, leap, weight) {
    for (const { mesh, upper, lower, hand, upperLength, lowerLength, front, side } of limbs) {
      const phase = (distance / .96 + ((side > 0) === front ? 0 : .5) + (front ? .04 : 0)) % 1;
      const swing = THREE.MathUtils.clamp((phase - .64) / .36, 0, 1);
      const reach = .31 - phase * .96 + .96 * swing * swing * (3 - 2 * swing);
      root.set(side * (front ? .70 : .32), front ? -.90 : -2.23, front ? -.079 : -.038);
      grip.set(side * (front ? 1.19 : .94), root.y + (front ? .43 : -.14) + reach,
        -.36 + .23 * Math.sin(Math.PI * swing));
      grip.lerp(root, .38 * leap);
      rest.set(root.x + side * (front ? .15 : .09), root.y - upperLength - lowerLength + .07,
        root.z + (front ? .132 : .04));
      grip.lerp(rest, 1 - weight);

      // Place the elbow on the circle allowed by two fixed bone lengths.
      axis.subVectors(grip, root);
      const span = axis.length();
      axis.normalize();
      const along = (span * span + upperLength ** 2 - lowerLength ** 2) / (2 * span);
      bend.set(side * (.18 + .58 * weight), front ? -.9 : .9, front ? -.78 + 1.21 * weight : .52);
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      joint.copy(root).addScaledVector(axis, along).addScaledVector(bend,
        Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2)));
      mesh.position.copy(root);
      upper.quaternion.setFromUnitVectors(up, axis.subVectors(joint, root).normalize());
      forearm.setFromUnitVectors(up, axis.subVectors(grip, joint).normalize());
      lower.quaternion.copy(upper.quaternion).invert().multiply(forearm);
      // Release the heel of the hand before its fingertips leave the wall.
      palm.setFromEuler(wristAngles.set(-.22 - .4 * Math.sin(Math.PI * swing) * weight,
        side * .20, side * (.20 * weight + 2.96 * (1 - weight))));
      hand.quaternion.copy(forearm).invert().multiply(palm);
    }
  }
  function dispose() {
    for (const { mesh } of limbs) {
      mesh.geometry.dispose();
      mesh.skeleton.dispose();
    }
  }
  return { group, stride, dispose };
}

export default function DevilScene() {
  const host = useRef(null);
  useEffect(() => {
    const container = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      return;
    }
    const scene = new THREE.Scene();
    const time = { value: 0 };
    const skin = makeLiquidSkin(time);
    const keratin = new THREE.MeshStandardMaterial({ color: 0x494643, vertexColors: true, roughness: .62 });
    const head = new THREE.Bone();
    const bust = rigBust(makeBustGeometry(skin), skin, head);
    const enamel = new THREE.MeshStandardMaterial({ color: 0xada494, vertexColors: true, roughness: .5 });
    const teeth = makeTeeth(enamel);
    teeth.position.y = -head.position.y;
    head.add(teeth);
    const eyes = new THREE.MeshStandardMaterial({
      vertexColors: true, emissive: 0x250302, roughness: .19,
    });
    const pupils = new THREE.MeshBasicMaterial({ color: 0x030000 });
    const horns = [];
    for (const side of [-1, 1]) {
      const cornea = new THREE.SphereGeometry(1, 64, 32);
      const vertices = cornea.attributes.position;
      const colors = new Float32Array(vertices.count * 3);
      for (let i = 0; i < vertices.count; i++) {
        const x = vertices.getX(i), y = vertices.getY(i);
        const radius = Math.hypot(x * 1.73, y);
        const rim = 1 - THREE.MathUtils.smoothstep(radius, .60, .92);
        const striae = Math.sin(29 * Math.atan2(y, x * 1.73) + radius * 11);
        const iris = vertices.getZ(i) > 0 ? rim * (.77 + .23 * striae) : 0;
        colors[i * 3] = .024 + iris * .39;
        colors[i * 3 + 1] = .007 + iris * .017;
        colors[i * 3 + 2] = .005 + iris * .008;
      }
      cornea.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const eye = new THREE.Mesh(cornea, eyes);
      eye.position.set(side * .15, .08 - head.position.y, .233);
      eye.scale.set(.084, .036, .041);
      eye.rotation.z = side * .30;
      const slit = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), pupils);
      slit.position.z = .89;
      slit.scale.set(.10, .79, .15);
      eye.add(slit);
      head.add(eye);
      const horn = makeHorn(side, keratin);
      horn.position.y = -head.position.y;
      head.add(horn);
      horns.push(horn);
    }
    const crawler = makeCrawler(skin);
    const creature = new THREE.Group();
    creature.add(bust, crawler.group);
    const chestInscription = makeChestInscription();
    creature.add(chestInscription);
    const feathers = makeFeathers();
    scene.add(feathers.group, creature, new THREE.HemisphereLight(0xbfc6cc, 0x605a56, .20));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const key = new THREE.SpotLight(0xfff2e3, 45, 14, .55, .94);
    key.position.set(-2.2, 2.6, 3.7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = .012;
    key.shadow.bias = -.00024;
    key.shadow.camera.near = 1;
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0xc9d2de, 1.9);
    rim.position.set(2.8, 1.6, -1.25);
    scene.add(rim);
    creature.traverse(object => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshLambertMaterial({ color: 0x25272a }));
    wall.position.z = -.94;
    wall.receiveShadow = true;
    scene.add(wall);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10);
    camera.position.set(0, .05, 3);
    renderer.setClearColor(0x000000);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);
    const target = new THREE.Vector2();
    let bounds;
    function follow(event) {
      if (event.pointerType === "touch" || !bounds) return;
      const x = (event.clientX - bounds.left) / bounds.width - .5;
      const y = (event.clientY - bounds.top) / bounds.height - .5;
      target.set(THREE.MathUtils.clamp(x * .95, -.58, .58), THREE.MathUtils.clamp(y * .65, -.32, .32));
    }
    const center = () => target.set(0, 0);
    window.addEventListener("pointermove", follow);
    document.documentElement.addEventListener("pointerleave", center);
    window.addEventListener("blur", center);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const screech = new Audio("/scary-sound.mp3");
    screech.volume = .55;
    let disposed = false;
    let soundStarted = false;
    let soundPending = false;
    let soundFailureReported = false;
    function playScreech(event) {
      if (soundStarted || soundPending || document.hidden ||
        (event && event.target?.closest?.("button, a, dialog"))) return;
      soundPending = true;
      screech.play().then(() => {
        soundStarted = true;
      }).catch(error => {
        if (!disposed && !soundFailureReported) {
          console.warn("Devil screech autoplay was blocked; it will retry after user interaction.", error);
          soundFailureReported = true;
        }
      }).finally(() => { soundPending = false; });
    }
    window.addEventListener("pointerup", playScreech);
    window.addEventListener("keydown", playScreech);
    function entrance(t) {
      const settle = reducedMotion ? 1 : THREE.MathUtils.smoothstep(t, 4.9, 5.75);
      const weight = 1 - settle;
      const descent = THREE.MathUtils.smootherstep(t, 0, 3.8);
      const crouch = THREE.MathUtils.smoothstep(t, 3.58, 4.12);
      const jump = THREE.MathUtils.clamp((t - 4.12) / .94, 0, 1);
      const arc = 4 * jump * (1 - jump);
      const top = camera.top + camera.position.y;
      const floor = camera.bottom + camera.position.y;
      const crawlScale = .39;
      const travel = top - floor - .68;
      const steps = travel * descent / crawlScale;
      const sway = Math.sin(steps * Math.PI * 2 / .96);
      const righting = reducedMotion ? 1 : THREE.MathUtils.smootherstep(t, 4.22, 5.19);
      // Catch the landing through the hips, then let the neck catch up.
      const afterImpact = Math.max(0, t - 5.16);
      const recoil = reducedMotion ? 0 : Math.exp(-afterImpact * 7.2) * Math.sin(afterImpact * 14);
      creature.position.set((.13 * Math.sin(steps * .65) + .019 * sway) * weight,
        (top - .1 - travel * descent - .19 * crouch + arc * 1.2) * weight - recoil * .13,
        (-.45 + arc * .75) * weight);
      creature.rotation.set(-.16 * weight - .45 * arc + recoil * .085,
        .1 * sway * weight + .57 * arc,
        Math.PI * (1 - righting) + .085 * Math.sin(steps * .82) * weight);
      creature.scale.setScalar(THREE.MathUtils.lerp(crawlScale + arc * .32, 1, settle));
      key.target.position.set(creature.position.x * .7, creature.position.y - .2, -.15);
      crawler.stride(steps, arc, weight);
      return weight;
    }
    let lastFrame;
    function animate(now) {
      const dt = Math.min((now - (lastFrame ?? now)) / 1000, .05);
      lastFrame = now;
      time.value += dt;
      feathers.drift(time.value, camera);
      const running = entrance(time.value);
      const t = time.value;
      const inhale = Math.sin(2.06 * t + .24 * Math.sin(t * .81));
      horns.forEach((horn, i) => {
        const flex = (.08 + running * .19) * Math.sin(2.06 * t + i * .18);
        horn.morphTargetInfluences[0] = .39 + flex;
      });
      // Brief holds between glances keep the eyes readable during the descent.
      const glance = Math.tanh(2.7 * Math.sin(t * 3.1 + .45 * Math.sin(t * 2.3)));
      const alert = reducedMotion ? 0 : 1;
      head.rotation.z = THREE.MathUtils.damp(head.rotation.z,
        .095 * glance * running - .03 * target.x + .008 * inhale * alert, 5, dt);
      head.rotation.y = THREE.MathUtils.damp(head.rotation.y,
        target.x + .35 * glance * running - creature.rotation.y * .35, 7.5, dt);
      head.rotation.x = THREE.MathUtils.damp(head.rotation.x,
        target.y + .10 * Math.sin(t * 5.7) * running - creature.rotation.x * .65 + .018 * inhale * alert, 6, dt);
      renderer.render(scene, camera);
    }
    function draw() {
      const { clientWidth: width, clientHeight: height } = container;
      if (!width || !height) return;
      bounds = container.getBoundingClientRect();
      const aspect = width / height;
      const halfHeight = Math.max(1.82, 1.16 / aspect);
      camera.bottom = -2.40 - camera.position.y;
      camera.top = camera.bottom + 2 * halfHeight;
      camera.right = halfHeight * aspect;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      wall.position.y = camera.position.y + (camera.top + camera.bottom) / 2;
      wall.scale.set(camera.right - camera.left, camera.top - camera.bottom, 1);
      feathers.drift(time.value, camera);
      entrance(time.value);
      renderer.setSize(width, height);
      renderer.render(scene, camera);
    }
    draw();
    playScreech();
    renderer.setAnimationLoop(animate);
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    const canvas = renderer.domElement;
    const showFallback = () => { renderer.setAnimationLoop(null); canvas.hidden = true; };
    const restore = () => { canvas.hidden = false; draw(); renderer.setAnimationLoop(animate); };
    canvas.addEventListener("webglcontextlost", showFallback);
    canvas.addEventListener("webglcontextrestored", restore);
    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener("pointerup", playScreech);
      window.removeEventListener("keydown", playScreech);
      disposed = true;
      wall.geometry.dispose();
      key.shadow.dispose();
      wall.material.dispose();
      screech.pause();
      screech.removeAttribute("src");
      screech.load();
      crawler.dispose();
      chestInscription.geometry.dispose();
      chestInscription.material.map.dispose();
      chestInscription.material.dispose();
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("blur", center);
      document.documentElement.removeEventListener("pointerleave", center);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", showFallback);
      canvas.removeEventListener("webglcontextrestored", restore);
      canvas.remove();
      bust.traverse(object => object.geometry?.dispose());
      bust.skeleton.dispose();
      feathers.dispose();
      enamel.dispose();
      eyes.dispose();
      pupils.dispose();
      skin.dispose();
      keratin.dispose();
      renderer.dispose();
    };
  }, []);
  return <>
    <div className="devil-scene" ref={host} role="img" aria-label="Charcoal-skinned fanged creature crawling headfirst down a shadowed wall" />
  </>;
}
