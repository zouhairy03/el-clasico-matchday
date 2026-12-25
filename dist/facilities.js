// Shared pitch-side geometry and screen artwork for both renderers.
import * as THREE from './vendor/three.module.min.js';
import {V,bowl} from './venue.js';
const TUNNEL_Z=-40.4, TUNNEL_WIDTH=6.4;
export const isTunnelSeat=(tier,row,x,z)=>tier===0&&row<=5&&z<0&&Math.abs(x)<TUNNEL_WIDTH/2+.25;
export function createFacilities(crests){
 const boxes=[],surfaces=[],lines=[],signs=[];
 const p=(x,y,z)=>new THREE.Vector3(x,y,z),box=(x,y,z,w,h,d,color)=>boxes.push({x,y,z,w,h,d,color});
 const surface=(v,c,alpha=1)=>surfaces.push({v,c,alpha});
 const line=(a,b,c=0xa0b1c1,r=.06)=>lines.push({a,b,c,r});
 const makeCanvas=(w,h)=>{let cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv};
 function scoreboard(){
  const cv=makeCanvas(1024,320),g=cv.getContext('2d');
  const gr=g.createLinearGradient(0,0,1024,320);gr.addColorStop(0,'#0e2446');gr.addColorStop(.5,'#101c30');gr.addColorStop(1,'#162e52');g.fillStyle=gr;g.fillRect(0,0,1024,320);
  g.fillStyle='#6789c2';g.fillRect(0,0,1024,4);g.fillRect(0,316,1024,4);
  g.drawImage(crests.barca,35,88,130,130);g.drawImage(crests.madrid,859,88,130,130);
  g.textAlign='center';g.fillStyle='#d9e3f0';g.font='600 28px Arial';g.fillText('EL CLÁSICO  •  MATCHDAY',512,48);
  g.font='800 58px Arial';g.fillStyle='#f0f3f9';g.fillText('FCB     0  –  0     RMA',512,175);
  g.fillStyle='#aebfd3';g.font='700 27px Arial';g.fillText('PRE-MATCH  /  CONCEPT',512,261);return cv
 }
 function label(text,color='#263e65',logo){
  const cv=makeCanvas(640,128),g=cv.getContext('2d');g.fillStyle=color;g.fillRect(0,0,640,128);
  g.fillStyle='#d6e2f2';g.fillRect(0,0,640,4);if(logo)g.drawImage(crests[logo],12,15,98,98);g.fillStyle='#f4f6fa';g.font='bold 37px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,logo?370:320,64);return cv
 }
 function panel(center,width,height,normal,cv){
  // First three vertices define the surface frame, facing the viewing area.
  const right=new THREE.Vector3(normal.z,0,-normal.x);
  let a=center.clone().addScaledVector(right,-width/2).add(p(0,height/2,0)),
      b=center.clone().addScaledVector(right,width/2).add(p(0,height/2,0)),
      c=center.clone().addScaledVector(right,width/2).add(p(0,-height/2,0)),
      d=center.clone().addScaledVector(right,-width/2).add(p(0,-height/2,0));
  signs.push({v:[a,b,c,d],cv,normal,width,height,center});
 }
 // Dedicated jumbotrons at both ends plus a smaller match screen above the center touchlines.
 const art=scoreboard();
 for(const a of [0,Math.PI]){
  let c=bowl(a,V.signRadius-.25,43.4),n=bowl(a,V.signRadius-1.25,43.4).sub(c).normalize();
  panel(c,26,7.8,n,art);
 }
 for(const a of [Math.PI/2,-Math.PI/2]){
  let c=bowl(a,V.signRadius-1.15,40.9),n=bowl(a,V.signRadius-2.15,40.9).sub(c).normalize();
  panel(c,19,5.6,n,art);
 }
 // Two proper molded-seat dugouts, one for each team, on the opposite touchline.
 for(const [x0,team,accent] of [[-13,'barca',0x902b50],[13,'madrid',0xd1d2d4]]){
  const z=-37.85,W=15.4,D=2.3,front=z+D/2,back=z-D/2;
  box(x0,.10,z,W,.18,D,0x394858);
  box(x0,.32,back+.17,W,.45,.26,0x172131);
  // Curved smoked polycarbonate shell with metallic framing, not a flat solid block.
  const cross=[];for(let j=0;j<=8;j++){let t=j/8;cross.push({z:back+(front-back)*t,y:.55+1.78*Math.sin(t*Math.PI*.88)})}
  for(let j=0;j<8;j++){let a=cross[j],b=cross[j+1];surface([p(x0-W/2,a.y,a.z),p(x0+W/2,a.y,a.z),p(x0+W/2,b.y,b.z),p(x0-W/2,b.y,b.z)],j<2?0x657c90:0x506a83,.38)}
  for(let i=0;i<6;i++){let x=x0-W/2+W*i/5;for(let j=0;j<8;j++)line(p(x,cross[j].y,cross[j].z),p(x,cross[j+1].y,cross[j+1].z),0x9eacbb,.045)}
  line(p(x0-W/2,cross[8].y,cross[8].z),p(x0+W/2,cross[8].y,cross[8].z),0xa4aebb,.062);
  for(let i=0;i<13;i++){let x=x0-W/2+.62+i*(W-1.24)/12;
    box(x,.57,z+.21,.8,.18,.59,accent);box(x,1.03,z-.12,.81,.83,.18,accent);box(x,.27,z+.06,.12,.53,.39,0x3b4654);
  }
  panel(p(x0,2.4,back+.04),W,0.65,p(0,0,1),label(team==='barca'?'FC BARCELONA • DUGOUT':'REAL MADRID • DUGOUT',team==='barca'?'#263b64':'#354a68',team));
  // Coach technical boxes and standing zone markings.
  const y=.06,z1=-34.5,z2=-36.6,x1=x0-6.5,x2=x0+6.5;
  for(let i=0;i<10;i++){let u=x1+(x2-x1)*i/10;line(p(u,y,z1),p(u+(x2-x1)*.065,y,z1),0xd5d8d8,.027)}
  for(let x of [x1,x2])line(p(x,y,z1),p(x,y,z2),0xd5d8d8,.028);
  // Small equipment cart and a cooler beside the technical area.
  box(x0+(x0<0?-6.9:6.9),.38,-36.85,.64,.66,.6,0xb8c4cd);
 }
 // Player entrance / access tunnel at midfield. Actual seats are omitted above the tunnel.
 const Z=TUNNEL_Z,half=TUNNEL_WIDTH/2,H=3.6;
 box(0,.08,Z-2.0,TUNNEL_WIDTH,.16,6.1,0x25374a);
 // Dark recessed inner shadow, outer concrete portal, side walls and lit ceiling.
 box(-half,.5*H,Z-2.0,.48,H,5.3,0x57606a);box(half,.5*H,Z-2.0,.48,H,5.3,0x57606a);
 box(0,H,Z-2.0,TUNNEL_WIDTH+.85,.5,5.3,0x656d76);
 surface([p(-half,0,Z-4.55),p(half,0,Z-4.55),p(half,H-.2,Z-4.55),p(-half,H-.2,Z-4.55)],0x070c15);
 panel(p(0,H+.22,Z+.69),TUNNEL_WIDTH+.65,.58,p(0,0,1),label('PLAYERS’ TUNNEL','#172949'));
 for(let x of [-half+.11,half-.11])line(p(x,.05,Z+.64),p(x,H-.13,Z+.64),0xb7d9f5,.055);
 line(p(-half+.1,H-.13,Z+.64),p(half-.1,H-.13,Z+.64),0xd5e5f6,.068);
 // Low red-carpet walkway connecting tunnel to the pitch-side boundary.
 box(0,.045,-38.8,4.0,.05,3.5,0x86324b);
 return {boxes,surfaces,lines,signs}
}
