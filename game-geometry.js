// Geometry and materials: shared mesh builders, chamfered armour, facade panels, dust environment.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function finalizeGameGeometry(geometry) {
  if (geometry && geometry.attributes.position && !normalizedGameGeometries.has(geometry)) {
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    normalizedGameGeometries.add(geometry);
  }
  return geometry;
}
function createStandardMaterial(options = {}, emissiveOnly = false) {
  const accepted = ['color','emissive','emissiveIntensity','map','emissiveMap','roughnessMap','metalnessMap','normalMap','normalScale','normalMapType','bumpMap','bumpScale','aoMap','aoMapIntensity','alphaMap','envMap','envMapIntensity','displacementMap','displacementScale','displacementBias','opacity','transparent','alphaTest','alphaHash','alphaToCoverage','wireframe','side','flatShading','depthWrite','depthTest','colorWrite','blending','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','vertexColors','fog','toneMapped','visible','forceSinglePass'];
  const values = {};
  for (const key of accepted) if (options[key] !== undefined) values[key] = options[key];
  values.roughness = Number.isFinite(options.roughness) ? Math.max(0,Math.min(1,options.roughness)) : 0.62;
  values.metalness = Number.isFinite(options.metalness) ? Math.max(0,Math.min(1,options.metalness)) : 0.18;
  if (emissiveOnly) {
    values.emissive = options.color ?? 0xffffff;
    values.emissiveIntensity = options.emissiveIntensity ?? 1;
    values.color = 0x000000;
    values.roughness = 0.72;
    values.metalness = 0;
  }
  return new THREE.MeshStandardMaterial(values);
}
function applyCombatMaterialProfile(material, id) {
  if (id === 'armor' || id === 'metal') {
    material.roughness = 0.5;
    material.metalness = 0.8;
  } else if (id === 'ceramic') {
    material.roughness = 0.7;
    material.metalness = 0.1;
  } else if (id === 'visor-red') {
    material.emissive.setHex(0xff0000);
    material.emissiveIntensity = 1.5;
  } else if (id === 'emissive') {
    material.emissive.copy(material.color);
    material.emissiveIntensity = 1.5;
  }
  material.envMapIntensity = 1.35;
  return material;
}
function createGameMesh(geometry, material) {
  const mesh = new THREE.Mesh(finalizeGameGeometry(geometry), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function createGameInstancedMesh(geometry, material, count) {
  const mesh = new THREE.InstancedMesh(finalizeGameGeometry(geometry), material, count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function roundedKitOutline(width, height, radius) {
  const x=width/2,y=height/2,r=Math.max(0.0001,Math.min(radius,x*.48,y*.48)),shape=new THREE.Shape();
  shape.moveTo(-x+r,-y);shape.lineTo(x-r,-y);shape.quadraticCurveTo(x,-y,x,-y+r);
  shape.lineTo(x,y-r);shape.quadraticCurveTo(x,y,x-r,y);shape.lineTo(-x+r,y);
  shape.quadraticCurveTo(-x,y,-x,y-r);shape.lineTo(-x,-y+r);shape.quadraticCurveTo(-x,-y,-x+r,-y);
  shape.closePath();return shape;
}
function createChamferedBlock(width=1,height=1,depth=1) {
  const d=Math.max(.001,depth),bevel=Math.min(width,height,d)*.018;
  const shape=roundedKitOutline(Math.max(.001,width-2*bevel),Math.max(.001,height-2*bevel),Math.min(width,height)*.055);
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.001,d-2*bevel),bevelEnabled:true,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:2,steps:1});
  geometry.translate(0,0,-d/2+bevel);geometry.userData.kitChamfer=true;
  return finalizeGameGeometry(geometry);
}
function createFacadePanel(width=1,height=1) {
  const x=width/2,y=height/2,geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-x,-y,0,x,-y,0,x,y,0,-x,y,0],3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  geometry.setIndex([0,1,2,0,2,3]);return finalizeGameGeometry(geometry);
}
function createProfiledArmor(source,kind,descriptor) {
  source.computeBoundingBox();
  const bounds=source.boundingBox,size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const raw=descriptor?.points||[[-.42,-.5],[.42,-.5],[.5,-.32],[.46,.36],[.28,.5],[-.28,.5],[-.46,.36],[-.5,-.32]];
  const minX=Math.min(...raw.map(p=>p[0])),maxX=Math.max(...raw.map(p=>p[0])),minY=Math.min(...raw.map(p=>p[1])),maxY=Math.max(...raw.map(p=>p[1]));
  let points=raw.map(p=>new THREE.Vector2((p[0]-minX)/(maxX-minX)-.5,(p[1]-minY)/(maxY-minY)-.5));
  if(!THREE.ShapeUtils.isClockWise(points))points.reverse();
  points.reverse(); // The outline runs counter-clockwise as viewed from the front.
  // Keep a broad armor face and short, crisp bevels. Calves and boots use almost straight corners.
  const shape=new THREE.Shape(),round=(kind==='thigh'||kind==='shin'||kind==='foot')?.008:.018;
  for(let i=0;i<points.length;i++){
    const p=points[i],before=points[(i+points.length-1)%points.length],after=points[(i+1)%points.length],enter=p.clone().lerp(before,round),leave=p.clone().lerp(after,round);
    if(i===0)shape.moveTo(enter.x,enter.y);else shape.lineTo(enter.x,enter.y);
    shape.quadraticCurveTo(p.x,p.y,leave.x,leave.y);
  }
  shape.closePath();
  const outline=shape.getSpacedPoints(24).slice(0,-1),columns=outline.length+1;
  // Flat working face, real shell depth, and one broad chamfer: no balloon-like calf or boot profile.
  const layers=[[-.5,.86],[-.43,.96],[-.34,1],[.34,1],[.43,.96],[.5,.82]];
  const positions=[],uvs=[],indices=[];
  for(let row=0;row<layers.length;row++){
    const [z,scale]=layers[row];
    for(let col=0;col<columns;col++){
      const p=outline[col%outline.length];positions.push(center.x+p.x*size.x*scale,center.y+p.y*size.y*scale,center.z+z*size.z);uvs.push(col/(columns-1),row/(layers.length-1));
    }
  }
  for(let row=0;row<layers.length-1;row++)for(let col=0;col<columns-1;col++){
    const a=row*columns+col,b=a+1,c=a+columns,d=c+1;indices.push(a,b,c,b,d,c);
  }
  for(const row of [0,layers.length-1]){
    const [z,scale]=layers[row],start=positions.length/3;positions.push(center.x,center.y,center.z+z*size.z);uvs.push(.5,.5);
    for(let col=0;col<columns;col++){const p=outline[col%outline.length];positions.push(center.x+p.x*size.x*scale,center.y+p.y*size.y*scale,center.z+z*size.z);uvs.push(p.x+.5,p.y+.5)}
    for(let col=0;col<columns-1;col++)if(row===0)indices.push(start,start+col+2,start+col+1);else indices.push(start,start+col+1,start+col+2);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);
  geometry.userData.kitArmorProfile=kind;return finalizeGameGeometry(geometry);
}
function refineKitArmor(root) {
  const nodes=root.userData.sculptRuntime?.nodes;if(!nodes)return;
  const subjects={'chest':'chest','head-shell':'head','shoulder-l':'shoulder','shoulder-r':'shoulder','forearm-l':'forearm','forearm-r':'forearm','thigh-l':'thigh','thigh-r':'thigh','shin-l':'shin','shin-r':'shin','foot-l':'foot','foot-r':'foot'};
  for(const [id,kind] of Object.entries(subjects)){
    const node=nodes[id],mesh=node?.children.find(child=>child.isMesh);if(!mesh)continue;
    const original=mesh.geometry;mesh.geometry=createProfiledArmor(original,kind,node.userData.sculptComponent?.geometryDescriptor?.profile2D);original.dispose();mesh.castShadow=true;mesh.receiveShadow=true;
    node.userData.authoredSurface='rounded cross-section loft with independently capped normals';
  }
}
function createDustEnvironment() {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const context=canvas.getContext('2d'),sky=context.createLinearGradient(0,0,0,128);
  sky.addColorStop(0,'#8394a4');sky.addColorStop(.43,'#c4c6c0');sky.addColorStop(.54,'#ba9e7b');sky.addColorStop(1,'#4b4135');
  context.fillStyle=sky;context.fillRect(0,0,256,128);
  const haze=context.createRadialGradient(65,32,1,65,32,34);haze.addColorStop(0,'rgba(255,243,212,1)');haze.addColorStop(.15,'rgba(255,239,205,.9)');haze.addColorStop(1,'rgba(255,226,179,0)');context.fillStyle=haze;context.fillRect(0,0,256,128);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.mapping=THREE.EquirectangularReflectionMapping;
  const generator=new THREE.PMREMGenerator(renderer),environment=generator.fromEquirectangular(texture);
  scene.environment=environment.texture;scene.userData.proceduralEnvironment=environment;
  texture.dispose();generator.dispose();
}
