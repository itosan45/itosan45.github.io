// Local-space panel finish. The existing GLB paint, normal maps and instance transforms stay intact.
(function(root){
 const finish=(material,tiles)=>{
  if(!material?.isMeshStandardMaterial||material.name==='lamp'||material.userData.panelFinish)return material;
  material.userData.panelFinish=true;
  material.customProgramCacheKey=()=> 'deck-panels-v1';
  material.onBeforeCompile=shader=>{
   shader.uniforms.panelDensity={value:tiles};
   const vary='varying vec3 platePosition; varying vec3 plateNormal;\n';
   shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    platePosition=position;
    plateNormal=normal;`);
   shader.fragmentShader=vary+'uniform float panelDensity;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 nPlate=abs(normalize(plateNormal));
    vec2 plateUV=nPlate.y>max(nPlate.x,nPlate.z)?platePosition.xz:
                 (nPlate.x>nPlate.z?platePosition.zy:platePosition.xy);
    plateUV=plateUV*panelDensity*vec2(.78,1.21)+vec2(.32,.18);
    vec2 footprint=fwidth(plateUV);
    float px=max(.002,max(footprint.x,footprint.y));
    float detail=1.-smoothstep(.075,.38,px);
    // Break up regular rows without moving seams when the camera moves.
    plateUV.x+=.37*mod(floor(plateUV.y),3.);
    vec2 cell=floor(plateUV);
    float variation=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
    vec2 edgeDist=abs(fract(plateUV)-.5);
    float edge=.5-max(edgeDist.x,edgeDist.y);
    float groove=1.-smoothstep(.009,.021+px,edge);
    float lip=1.-smoothstep(.006,.016+px,abs(edge-.038));
    float stud=1.-smoothstep(.014,.029+px,length(edgeDist-.416));
    float wear=lip*(.055+.18*variation)+stud*.38;
    diffuseColor.rgb*=1.+detail*(.26*(variation-.5)-.56*groove+wear);
    diffuseColor.rgb+=detail*wear*vec3(.064,.071,.078);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+detail*(.17*(variation-.5)+.21*groove-.32*wear),.26,.94);
   `);
  };
  return material;
 };
 root.ArmorFinish={finish,paint(group,density){
  group.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))finish(m,density)});
 }};
})(window);
