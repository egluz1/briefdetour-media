// Pin-tumbler lock, x-ray cutaway, Three.js (UMD r149). window.setup(A, TOTAL) then window.renderAt(t) -> jpeg dataURL
(function(){
const Wc=1080, Hc=1000;
const PAPER=0xfdfdfc, BRASS=0xd6aa48, STEEL=0x8f9aa8, INK=0x1c1e24, RED=0xd63a2f, GREEN=0x3c965a, ORANGE=0xf15a27;
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1); renderer.setSize(Wc,Hc); renderer.setClearColor(PAPER,1);
renderer.outputEncoding=THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(34,Wc/Hc,0.1,100);
scene.add(new THREE.HemisphereLight(0xffffff,0x8a8f99,0.95));
const sun=new THREE.DirectionalLight(0xffffff,0.85); sun.position.set(4,8,10); scene.add(sun);
const fill=new THREE.DirectionalLight(0xffffff,0.35); fill.position.set(-6,2,-4); scene.add(fill);
const mat=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,metalness:0.25,roughness:0.45},o));

const PX=[-2,-1,0,1,2];                 // pin x positions
const CUT=[0.30,-0.10,0.45,0.00,0.20];  // key height under each pin (= key-pin bottom when aligned)
const SHEAR=1.0, FLOOR=-0.5, DRV=0.9, TOP=3.05;
const KP=CUT.map(c=>SHEAR-c);           // key-pin lengths

// housing (x-ray shell + edges)
const hg=new THREE.BoxGeometry(6.4,4.6,2.6); hg.translate(0,0.9,0);
const housing=new THREE.Mesh(hg,mat(STEEL,{transparent:true,opacity:0.13,depthWrite:false}));
scene.add(housing);
scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(hg),new THREE.LineBasicMaterial({color:0x5a6472})));
// plug group (rotates when the key turns)
const plug=new THREE.Group(); scene.add(plug);
const pg=new THREE.CylinderGeometry(1,1,6.2,48,1,true); pg.rotateZ(Math.PI/2);
const plugMesh=new THREE.Mesh(pg,mat(BRASS,{transparent:true,opacity:0.34,depthWrite:false,side:THREE.DoubleSide}));
plug.add(plugMesh);
const pe=new THREE.CylinderGeometry(1,1,0.05,48); pe.rotateZ(Math.PI/2);
for(const x of [-3.1,3.1]){const ring=new THREE.Mesh(pe,mat(BRASS,{transparent:true,opacity:0.6})); ring.position.x=x; plug.add(ring);}
// pins
const keyPins=[],drvPins=[],springs=[];
for(let i=0;i<5;i++){
  const kg=new THREE.CylinderGeometry(0.27,0.27,KP[i],28); kg.translate(0,KP[i]/2,0);
  const coneB=new THREE.ConeGeometry(0.27,0.22,28); coneB.rotateX(Math.PI); coneB.translate(0,-0.11,0);
  const k=new THREE.Group(); k.add(new THREE.Mesh(kg,mat(BRASS,{metalness:0.35,roughness:0.35}))); k.add(new THREE.Mesh(coneB,mat(BRASS)));
  k.position.x=PX[i]; plug.add(k); keyPins.push(k);
  const dg=new THREE.CylinderGeometry(0.27,0.27,DRV,28); dg.translate(0,DRV/2,0);
  const dm=new THREE.Mesh(dg,mat(STEEL,{metalness:0.4,roughness:0.3,emissive:0x000000}));
  dm.position.x=PX[i]; scene.add(dm); drvPins.push(dm);
  // unit-length spring, scaled in y
  const pts=[]; for(let s=0;s<=260;s++){const a=s/260*7*2*Math.PI; pts.push(new THREE.Vector3(0.22*Math.cos(a),s/260,0.22*Math.sin(a)));}
  const sp=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),260,0.035,6,false),mat(0x6d7682,{metalness:0.5}));
  sp.position.x=PX[i]; scene.add(sp); springs.push(sp);
}
// key: profile in local x (tip at -2.9); top edge passes through CUT at each pin
function keyTop(u){
  if(u< -2.9) return null;
  const pts=[[-2.9,-0.35],[-2.45,-0.25]];
  for(let i=0;i<5;i++){pts.push([PX[i]-0.22,CUT[i]]);pts.push([PX[i]+0.22,CUT[i]]); if(i<4){pts.push([PX[i]+0.5,Math.min(CUT[i],CUT[i+1])-0.28]);}}
  pts.push([2.6,0.55],[3.4,0.55]);
  if(u>=3.4) return 0.55;
  for(let j=0;j<pts.length-1;j++){const [x0,y0]=pts[j],[x1,y1]=pts[j+1]; if(u>=x0&&u<=x1){return y0+(y1-y0)*(u-x0)/(x1-x0);}}
  return -0.35;
}
const ks=new THREE.Shape(); ks.moveTo(-2.9,-0.62);
for(let u=-2.9;u<=3.4;u+=0.02) ks.lineTo(u,keyTop(u));
ks.lineTo(4.2,0.55); ks.lineTo(4.2,1.2); ks.absarc(5.4,0.3,1.25,Math.PI*0.75,-Math.PI*0.75,true); ks.lineTo(4.2,-0.62); ks.lineTo(-2.9,-0.62);
const hole=new THREE.Path(); hole.absarc(5.8,0.3,0.35,0,Math.PI*2,true); ks.holes.push(hole);
const keyMesh=new THREE.Mesh(new THREE.ExtrudeGeometry(ks,{depth:0.16,bevelEnabled:true,bevelThickness:0.03,bevelSize:0.03,bevelSegments:2}),mat(0xc9ccd2,{metalness:0.55,roughness:0.3}));
keyMesh.position.z=-0.08; plug.add(keyMesh);
// shear line marker (front face of the plug top)
const shear=new THREE.Mesh(new THREE.BoxGeometry(6.6,0.06,0.06),new THREE.MeshBasicMaterial({color:RED,depthTest:false,transparent:true,opacity:0.9}));
shear.renderOrder=10; shear.position.set(0,SHEAR,0); scene.add(shear);

let A={},TOTAL=20;
const lerp=(a,b,e)=>a+(b-a)*e;
const ease=x=>{x=Math.min(Math.max(x,0),1);return x*x*(3-2*x);};
window.setup=(a,total)=>{A=a;TOTAL=total;};
window.renderAt=(t)=>{
  // camera: sweep in, drift, push in on the shear line, swing after the turn
  const kEnd=A.key+2.4;
  let az=lerp(72,32,ease(t/Math.max(A.pins,1))); if(t>A.pins) az=lerp(32,18,ease((t-A.pins)/(A.turn-A.pins)));
  if(t>A.turn) az=lerp(18,48,ease((t-A.turn)/2.2))+Math.max(0,t-A.turn-2.2)*9;
  let R=lerp(15,11.5,ease(t/Math.max(A.pins,1))), lx=1.3, ly=0.5;
  if(t>kEnd){const e=ease((t-kEnd)/1.6); R=lerp(11.5,8.6,e); lx=lerp(1.3,0.4,e); ly=lerp(0.5,1.0,e);}
  if(t>A.turn){const e=ease((t-A.turn)/1.8); R=lerp(8.6,11.5,e); lx=lerp(0.4,1.3,e); ly=lerp(1.0,0.5,e);}
  const azr=az*Math.PI/180, el=(t>A.turn?24:15)*Math.PI/180;
  cam.position.set(lx+R*Math.sin(azr)*Math.cos(el), ly+R*Math.sin(el), R*Math.cos(azr)*Math.cos(el));
  cam.lookAt(lx,ly,0);
  // x-ray reveal: shell and plug start solid, fade to see-through
  const rv=ease((t-0.5)/2.4);
  housing.material.opacity=lerp(0.92,0.13,rv); plugMesh.material.opacity=lerp(1.0,0.34,rv);
  housing.material.depthWrite=rv<0.5; plugMesh.material.depthWrite=rv<0.5;
  // key insertion
  let s=11;
  if(t>=A.key) s=11-11*ease((t-A.key)/2.4);
  keyMesh.position.x=s; keyMesh.visible=s<10.5;
  // turn
  let th=0;
  if(t>=A.turn) th=-Math.PI/2*ease((t-A.turn)/1.1);
  // jam wiggle (no key)
  if(t>=A.jam && t<A.key){const lt=t-A.jam; th=0.07*Math.sin(lt*34)*(0.45+0.55*Math.abs(Math.sin(lt*2.4)));}
  plug.rotation.x=th;
  const aligned = s<0.02;
  for(let i=0;i<5;i++){
    let b=FLOOR; const kt=keyTop(PX[i]-s); if(kt!==null && s<10.5) b=Math.max(FLOOR,kt);
    if(t>=A.turn) b=CUT[i];
    const pt=t-A.pins-i*0.28; const pop=(pt>0&&t<A.jam)?0.55*Math.exp(-3.2*pt)*Math.sin(Math.min(pt*9,Math.PI)+Math.max(0,pt*9-Math.PI)*1.6):0;
    b+=Math.max(pop,-0.2);
    keyPins[i].position.y=b;
    const top=b+KP[i];
    const dBot= t>=A.turn ? SHEAR : top;
    drvPins[i].position.y=dBot;
    springs[i].position.y=dBot+DRV; springs[i].scale.y=Math.max(0.15,TOP-(dBot+DRV));
    // pulse pins when introduced
    const pulse=(t>=A.pins&&t<A.jam)?0.5+0.5*Math.sin((t-A.pins)*7):0;
    drvPins[i].material.emissive.setHex(t>=A.jam&&t<A.key?0x7a1410:0x000000);
    drvPins[i].material.emissiveIntensity=t>=A.jam&&t<A.key?0.6+0.4*Math.sin(t*12):1;
    keyPins[i].children[0].material.emissive.setHex(0xf15a27); keyPins[i].children[0].material.emissiveIntensity=pulse*0.45;
  }
  shear.material.color.setHex(aligned||t>=A.turn?GREEN:(t>=A.jam?RED:0xb0b6bf));
  shear.scale.y=shear.scale.z=(aligned&&t<A.turn?2.2+0.9*Math.abs(Math.sin(t*5)):(aligned?2.2:1.4));
  renderer.render(scene,cam);
  return renderer.domElement.toDataURL('image/jpeg',0.93);
};
})();
