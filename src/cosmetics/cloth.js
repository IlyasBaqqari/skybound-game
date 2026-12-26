import * as T from 'three'
import { roles } from './sculpt.js'

// One material dresses the whole runner. It looks up each piece's colour and finish
// by role, weaves the fabric, and lets scarves, capes and hair hang in the wind.

// Roughness, metal, glow and how much weave shows.
const finish = {
  shell: [0.94, 0, 0, 1],
  trim: [0.94, 0, 0, 1],
  base: [0.95, 0, 0, 1],
  plate: [0.66, 0, 0, 0.15],
  light: [0.4, 0, 0.9, 0],
  glass: [0.1, 0, 0, 0],
  pack: [0.82, 0, 0, 0.5],
  ear: [0.5, 0, 0, 0.1],
  skin: [0.85, 0, 0, 0],
  hair: [0.74, 0, 0, 0.35],
  sole: [0.92, 0, 0, 0.4],
  steel: [0.34, 0.55, 0, 0],
}

export function dressCloth(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms)
  shader.vertexShader =
    `attribute vec3 suit;
varying vec3 vSuit;
varying vec3 vWeave;
uniform vec4 suitWind,suitStride;
` +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
 vSuit=suit;
 vWeave=position;
 if(suit.z>0.){
  float loose=suit.z,ripple=suitWind.z*loose;
  float beat=suitWind.x-loose*9.+position.x*5.;
  float lift=suitWind.y+ripple*.55*sin(beat);
  transformed.y+=loose*(1.-cos(lift));
  transformed.z+=loose*sin(lift)+.09*ripple*sin(beat*1.7+2.);
  transformed.x+=loose*(suitWind.w+.16*suitWind.z*sin(beat*.72+position.x*7.));
 }else if(suit.z<0.){
  vec2 push=mix(suitStride.xy,suitStride.zw,smoothstep(-.12,.12,position.x));
  float face=smoothstep(-.05,.07,position.z);
  float out_=mix(push.x,push.y,face)*-suit.z;
  transformed.z+=mix(-1.,1.,face)*out_*.92;
  transformed.y+=out_*.3;
 }
`,
    )
  shader.fragmentShader =
    `varying vec3 vSuit;
varying vec3 vWeave;
uniform vec3 suitColor[${roles.length}];
uniform vec4 suitFinish[${roles.length}];
` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 int suitRole=int(vSuit.x+.5);
 vec4 suitOf=suitFinish[suitRole];
 diffuseColor.rgb*=suitColor[suitRole]*mix(vec3(.62,.6,.78),vec3(1.),vSuit.y)*vSuit.y;
 float threads=sin(vWeave.x*620.+vWeave.z*300.)*sin(vWeave.y*640.);
 float seen=1.-smoothstep(.0008,.0032,fwidth(vWeave.y)+fwidth(vWeave.x));
 float slub=sin(vWeave.y*41.+sin(vWeave.x*37.)*2.+vWeave.z*23.);
 diffuseColor.rgb*=1.+suitOf.w*(.07*threads*seen+.035*slub);
`,
      )
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=suitOf.x;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=suitOf.y;`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 totalEmissiveRadiance+=diffuseColor.rgb*suitOf.z;
`,
      )
}

export function createCloth() {
  const wind = new T.Vector4(0, 0.1, 0.2, 0),
    // How far each thigh swings: left forward, left back, right forward, right back.
    stride = new T.Vector4()
  const uniforms = {
    suitWind: { value: wind },
    suitStride: { value: stride },
    suitColor: { value: roles.map(() => new T.Color()) },
    suitFinish: { value: roles.map((role) => new T.Vector4(...finish[role])) },
  }
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide })
  material.onBeforeCompile = (shader) => dressCloth(shader, uniforms)
  material.customProgramCacheKey = () => 'suit'
  function dye(colors, metals = []) {
    roles.forEach((role, i) => {
      uniforms.suitColor.value[i].copy(colors[role])
      const now = uniforms.suitFinish.value[i].set(...finish[role])
      if (metals.includes(role)) now.set(0.32, 0.5, 0.08, 0)
    })
  }
  return { material, uniforms, wind, stride, dye }
}
