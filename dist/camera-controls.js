import * as THREE from './vendor/three.module.min.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const BLOCK_SWEEP=.58; // Stay inside the pitch-facing side of the selected stand.
export const BLOCK_MIN_RADIUS=22;
export function blockCameraPose(target,inward,distance=29){
 const v=inward.clone();v.y=0;v.normalize();
 const p=target.clone().addScaledVector(v,distance);p.y+=Math.max(14.8,distance*.43);
 return p;
}
export function blockOrbit({position,target,inward,dx=0,dy=0,zoom=1,maxRadius=90}){
 const v=position.clone().sub(target),s=new THREE.Spherical().setFromVector3(v);
 const center=Math.atan2(inward.x,inward.z);
 let angle=wrapAngle(s.theta-center);
 angle=clamp(angle-dx*.0048,-BLOCK_SWEEP,BLOCK_SWEEP);
 const radius=clamp(s.radius*zoom,BLOCK_MIN_RADIUS,maxRadius);
 const phi=clamp(s.phi-dy*.004,.52,1.13);
 return target.clone().add(new THREE.Vector3().setFromSpherical(new THREE.Spherical(radius,phi,center+angle)));
}
export function mapOrbit({position,target,dx=0,dy=0,zoom=1,minRadius=225,maxRadius=700}){
 const v=position.clone().sub(target),s=new THREE.Spherical().setFromVector3(v);
 s.theta-=dx*.0048;s.phi=clamp(s.phi-dy*.004,.31,1.06);
 s.radius=clamp(s.radius*zoom,minRadius,maxRadius);
 return target.clone().add(new THREE.Vector3().setFromSpherical(s));
}
