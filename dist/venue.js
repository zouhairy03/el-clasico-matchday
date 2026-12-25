// Bernabéu-inspired architectural reference model. All dimensions / seats are illustrative.
import * as THREE from './vendor/three.module.min.js';
export const TAU=Math.PI*2;
export const tiers=[
 {r:0,rows:17,y:1.05,step:.76,rise:.51,name:'Lower tier',price:155},
 {r:14,rows:12,y:12.0,step:.83,rise:.64,name:'First balcony',price:125},
 {r:26,rows:12,y:23.4,step:.88,rise:.72,name:'Second balcony',price:95},
 {r:38.7,rows:12,y:35.8,step:.88,rise:.78,name:'Upper tier',price:75}
];
export const V={outer:50.8,wall:47.8,wallTop:45.4,roofOuter:51.4,roofInner:8.6,roofTop:50.8,roofLip:45.8,roofBeam:43.5,signRadius:47.4,signY:43};
export function bowl(a,r,y=0){
 const cos=Math.cos(a),sin=Math.sin(a),n=5.2,k=(Math.abs(cos)**n+Math.abs(sin)**n)**(-1/n);
 return new THREE.Vector3(cos*k*(59+r),y,sin*k*(40.6+r));
}
export const roofY=r=>V.roofLip+(r-V.roofInner)/(V.roofOuter-V.roofInner)*(V.roofTop-V.roofLip);
export function roofStructure(){
 // Structural steel: inner ring, radial lattice trusses, diagonal gussets and secondary purlins.
 const members=[];
 const add=(a,b,r=.075,kind='steel')=>members.push({a,b,r,kind});
 const steps=48;
 for(let i=0;i<steps;i++){
  const a=i*TAU/steps,b=(i+1)*TAU/steps;
  for(let r of [V.roofInner,17,26,35,44,V.roofOuter]){
   const h=roofY(r);
   add(bowl(a,r,h-.23),bowl(b,r,h-.23),.10,'purlin');
  }
  for(let k=0;k<7;k++){
   const r=V.roofInner+(V.roofOuter-V.roofInner)*k/7,R=V.roofInner+(V.roofOuter-V.roofInner)*(k+1)/7,
   y=roofY(r),Y=roofY(R),h=k===0?V.roofBeam:y-2.2,H=Y-2.2;
   let t=bowl(a,r,y-.2),T=bowl(a,R,Y-.2),d=bowl(a,r,h),D=bowl(a,R,H);
   add(t,T,.14,'chord');add(d,D,.135,'chord');add(t,d,.073);add(t,D,.075);add(d,T,.075);
  }
  let x=bowl(a,V.roofInner,V.roofLip-.12),X=bowl(b,V.roofInner,V.roofLip-.12),
      z=bowl(a,V.roofInner,V.roofBeam),Z=bowl(b,V.roofInner,V.roofBeam);
  add(x,X,.18,'chord');add(z,Z,.15,'chord');add(x,Z,.11);add(z,X,.11);add(x,z,.10);
  add(bowl(a,V.wall,V.wallTop-1),bowl(a,V.roofOuter,V.roofTop-.5),.22,'column');
 }
 return members;
}
export const banks=Array.from({length:48},(_,i)=>({angle:i*TAU/48,loc:bowl(i*TAU/48,V.roofInner+.22,V.roofBeam-.24),roof:true}));
// Four independent large corner lighting arrays across the top stand.
export const topBanks=Array.from({length:24},(_,i)=>({angle:(i+.5)*TAU/24,loc:bowl((i+.5)*TAU/24,V.signRadius-1.05,V.wallTop+1.15),roof:false}));
