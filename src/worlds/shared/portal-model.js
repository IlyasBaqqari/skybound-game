import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lit } from '../../effects/energy.js'

export const aqua = 0x44ffed

// The pad and its beam. Returns the parts that change as the portal fills and opens.
export function portalModel(root) {
  const metal = 0x283552,
    gold = 0xffad32
  function add(geometry, color, y, bright = false) {
    const mat = bright
      ? new T.MeshBasicMaterial({ color })
      : new T.MeshStandardMaterial({ color, metalness: 0.28, roughness: 0.32 })
    const obj = new T.Mesh(geometry, mat)
    obj.position.y = y
    root.add(obj)
    return obj
  }
  function circle(inner, outer, y, color, glow = false) {
    const obj = add(
      new T.RingGeometry(inner, outer, 200, 1, Math.PI / 2, -2 * Math.PI),
      color,
      y,
      glow,
    )
    obj.rotation.x = -Math.PI / 2
    obj.material.side = T.DoubleSide
    return obj
  }
  // A machined base: a flat deck, a bevelled shoulder and a lit groove round the side.
  const turned = (points) =>
    new T.LatheGeometry(
      // Each corner is doubled, which keeps the edges crisp.
      points.flatMap(([x, y], i) => {
        const p = new T.Vector2(x, y)
        return i && i < points.length - 1 ? [p, p.clone()] : [p]
      }),
      96,
    )
  add(
    turned([
      [5.82, -0.6],
      [5.82, -0.04],
      [5.72, 0.02],
      [5.72, 0.09],
      [5.78, 0.13],
      [5.52, 0.25],
      [0, 0.25],
    ]),
    metal,
    0,
  )
  const groove = add(new T.CylinderGeometry(5.735, 5.735, 0.06, 96, 1, true), gold, 0.055, true)
  // Matching pieces set round the middle, `far` out at each angle, drawn as one.
  const around = (geometry, far, angles) =>
    mergeGeometries(
      angles.map((a) =>
        geometry
          .clone()
          .rotateY(a)
          .translate(far * Math.sin(a), 0, far * Math.cos(a)),
      ),
    )
  const angles = (count, shift = 0) =>
    Array.from({ length: count }, (_, i) => ((i + shift) * 2 * Math.PI) / count)
  // Eight clamps grip the rim, each with its own lamp.
  const clamp = turned([
    [0.3, 0],
    [0.3, 0.09],
    [0.22, 0.15],
    [0, 0.15],
  ]).scale(1.25, 1, 0.8)
  add(around(clamp, 5.58, angles(8, 0.5)), 0x55668a, 0.17)
  const lamps = add(
    around(new T.BoxGeometry(0.3, 0.05, 0.09), 5.58, angles(8, 0.5)),
    gold,
    0.325,
    true,
  )
  const hub = add(new T.CylinderGeometry(3.91, 3.91, 0.11, 64), 0x8496af, 0.235)
  circle(3.94, 4.06, 0.28, 0xdce4f4)
  circle(4.2, 4.86, 0.28, 0x0c172b)
  const progress = circle(4.21, 4.85, 0.3, gold, true)
  const channel = circle(4.97, 5.37, 0.272, 0x166373)
  const outer = circle(5, 5.34, 0.3, aqua, true)
  const long = angles(8),
    short = angles(40).filter((_, i) => i % 5)
  add(around(new T.BoxGeometry(0.062, 0.046, 0.57), 4.52, short), metal, 0.31)
  add(around(new T.BoxGeometry(0.16, 0.046, 0.88), 4.52, long), metal, 0.31)
  // These light up one at a time, so each stays separate.
  const marks = long.map((a) => {
    const mark = add(new T.BoxGeometry(0.38, 0.065, 0.38), gold, 0.32, true)
    mark.position.x = 3.36 * Math.sin(a)
    mark.position.z = 3.36 * Math.cos(a)
    mark.rotation.y = a + Math.PI / 4
    return mark
  })
  for (let i = 0; i < 3; i++) circle(1.24 + i * 0.53, 1.32 + i * 0.53, 0.315, metal)
  const beam = new T.Mesh(
    new T.CylinderGeometry(3.98, 3.98, 5, 64, 1, true),
    new T.ShaderMaterial({
      ...lit,
      side: T.DoubleSide,
      uniforms: { time: { value: 0 }, charge: { value: 0 }, fade: { value: 1 } },
      vertexShader:
        'varying vec2 v;varying vec3 n,eye;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;eye=-p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec2 v;varying vec3 n,eye;uniform float time,charge,fade;
void main(){
 // A tube of light: thin face on, dense where the wall turns away.
 float rim=1.-abs(dot(normalize(n),normalize(eye)));
 float up=1.-v.y;
 float cell=v.x*48.,id=floor(cell),x=fract(cell)-.5;
 float seed=fract(sin(id*91.7)*4373.5);
 float line=exp(-x*x*70.);
 // Packets of light race up fine wires in the wall.
 float run=fract(v.y*(.7+.5*seed)-time*(.35+.5*seed)-seed*7.);
 float packet=line*pow(run,9.)*1.6;
 float wire=line*(.16+.2*seed);
 float wave=pow(max(0.,cos(v.y*10.-time*3.)),16.);
 float foot=exp(-v.y*13.);
 float a=up*up*(.16+.5*pow(rim,1.6)+wire+.2*wave)+up*packet+.62*foot+.3*charge*up;
 a*=smoothstep(0.,.25,up)*fade;
 if(a<.004)discard;
 float hot=clamp(packet*.9+foot*.8+.35*wave*up,0.,1.);
 a=min(a,1.);
 gl_FragColor=vec4(mix(vec3(1.,.42,.035),vec3(1.,.9,.6),hot),1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*.42);
}`,
    }),
  )
  beam.position.y = 2.78
  root.add(beam)
  return { groove, lamps, hub, progress, channel, outer, marks, beam }
}
