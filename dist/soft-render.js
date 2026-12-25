// Compatibility renderer: actual camera-space projection of the same 3D seat positions.
// Canvas 2D is used only if the browser cannot create a WebGL context.
import * as THREE from './vendor/three.module.min.js';
import {V,roofY,roofStructure,banks,topBanks} from './venue.js';
const TAU=Math.PI*2, clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function createSoftware({canvas,stage,getCamera,getTarget,getMode,getSelected,getMarked,getExterior,getBrighter,allSeats,tiers,bowl,crests,facilities}){
const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('Canvas 2D unavailable');let width=0,height=0,ratio=1,lastKey='',pv=new THREE.Matrix4(),view=new THREE.Matrix4(),faces=[],roofFaces=[],lineObjects=[],boards=[];
const color=(hex,m=1)=>{let h=typeof hex==='number'?hex:parseInt(String(hex).replace('#',''),16);return 'rgb('+[16,8,0].map(shift=>Math.round(clamp(((h>>shift)&255)*m,0,255))).join(',')+')'};
const p=(x,y,z)=>({x,y,z});
function face(v,c,outline=false){faces.push({v,c,outline})}
function band(r1,r2,y1,y2,c,N=88,into=faces,cutEntrance=false){for(let i=0;i<N;i++){let a=i*TAU/N,b=(i+1)*TAU/N,shade=.66+.33*Math.abs(Math.cos(a+.45))+.022*Math.sin(i*23.4);let mid=bowl((a+b)/2,r1,y1);if(cutEntrance&&mid.z<0&&Math.abs(mid.x)<3.75)continue;let v=[bowl(a,r1,y1),bowl(b,r1,y1),bowl(b,r2,y2),bowl(a,r2,y2)];into.push({v,c:color(c,shade),outline:false})}}
// Four steep balconies, exposed fascia, blue LED ribbons, white structural frame.
const exteriorRoof=[],details=[],rails=[],lightPoints=[...topBanks,...banks],roofMembers=roofStructure();
for(let t=0;t<tiers.length;t++){
 let q=tiers[t];
 for(let r=0;r<q.rows;r++){let R=q.r+r*q.step,Y=q.y+r*q.rise;
  band(R-q.step*.5,R+q.step*.5,Y-.05,Y-.05,t===0?0x777d85:0x535c67,112,faces,t===0&&r<=5);
  band(R+q.step*.5,R+q.step*.5,Y-.05,Y+q.rise-.05,0x333d48,112,faces,t===0&&r<=5)}
 let end=q.r+(q.rows-1)*q.step+.44,y=q.y+(q.rows-1)*q.rise;
 band(end,end+1.3,y,y,0x4a555f,112);
 band(end+.7,end+.82,y+.75,y+.75,0xb0b3b0,112);
 if(t<tiers.length-1){let n=tiers[t+1],r=n.r-.52;band(end+1.3,r,y-.1,n.y-.35,0x17212d,144);
 band(r,r,n.y-1.05,n.y-.33,0x243a5d,144);band(r,r+.06,n.y-.44,n.y-.37,0x91b4e2,144);}
 for(let b=0;b<24;b++){
  const a=-Math.PI+b*TAU/24,span=.0085;
  let handrails=[];
  for(let r=0;r<q.rows;r++){
   let rad=q.r+r*q.step,y=q.y+r*q.rise+.012;
   let pts=[bowl(a-span,rad-q.step/2,y),bowl(a+span,rad-q.step/2,y),bowl(a+span,rad+q.step/2,y),bowl(a-span,rad+q.step/2,y)];
   details.push({v:pts,c:r%2?'#9c8467':'#75624e',outline:false});
   details.push({v:[bowl(a-span,rad-q.step/2,y),bowl(a+span,rad-q.step/2,y),bowl(a+span,rad-q.step/2+.04,y),bowl(a-span,rad-q.step/2+.04,y)],c:'#c8b795',outline:false});
   if(r%3===0){let h=bowl(a,rad,y+.95);rails.push({a:bowl(a,rad,y),b:h,r:.032,kind:'handrail'});handrails.push(h)}
  }
  for(let k=1;k<handrails.length;k++)rails.push({a:handrails[k-1],b:handrails[k],r:.034,kind:'handrail'});
  if(t<tiers.length-1&&b%2===0){let n=tiers[t+1],rad=n.r-.48;details.push({v:[bowl(a-.015,rad,n.y-.35),bowl(a+.015,rad,n.y-.35),bowl(a+.015,rad,n.y-2.15),bowl(a-.015,rad,n.y-2.15)],c:'#111821',outline:true})}
 }
}
band(V.wall,V.wall,0,V.wallTop,0x69747d,144);
for(const [y,h,c] of [[4,1,0xd0d3d3],[13,1.8,0x24384b],[24,1.7,0x293d51],[36,1.7,0x293e54],[44.4,.9,0xc4c8c8]])band(V.wall+.13,V.wall+.13,y,y+h,c,144);
for(let i=0;i<112;i++){let a=i*TAU/112,w=.00185;
 face([bowl(a-w,V.wall+.34,0),bowl(a+w,V.wall+.34,0),bowl(a+w,V.wall+.34,V.wallTop),bowl(a-w,V.wall+.34,V.wallTop)],color(0xc3c7c9,.68+.25*Math.abs(Math.cos(a))),false)}
band(V.wall+.4,V.roofOuter,V.wallTop+.3,V.roofTop,0xb9c0c3,144);
band(V.roofOuter,V.roofOuter,V.roofTop-.28,V.roofTop+.16,0xd6dadc,144);band(V.wall-.85,V.wall-.85,V.wallTop+.55,V.wallTop+.70,0xd8eaff,192);
function cylinder(cx,cz,r,y0,y1,col){for(let j=0;j<28;j++){let a=j*TAU/28,b=(j+1)*TAU/28,shade=.66+.3*Math.cos(a-.4);face([p(cx+Math.cos(a)*r,y0,cz+Math.sin(a)*r),p(cx+Math.cos(b)*r,y0,cz+Math.sin(b)*r),p(cx+Math.cos(b)*r,y1,cz+Math.sin(b)*r),p(cx+Math.cos(a)*r,y1,cz+Math.sin(a)*r)],color(col,Math.max(.4,shade)))}}
for(let a of [Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4]){
 let c=bowl(a,V.wall+1.5,0);cylinder(c.x,c.z,5.4,0,35,0xa2aaad);
 for(let y=3;y<35;y+=3)cylinder(c.x,c.z,5.55,y,y+.27,0xd0d3d0);
}
band(-1.25,-1.25,0,1.05,0x213b71,144,faces,true);band(-1.24,-1.24,.93,1.1,0xaec1d3,144,faces,true);
// Dark ribbed roof with a bright exposed lattice beneath, like the reference.
for(let i=0;i<176;i++){
 let a=i*TAU/176,b=(i+1)*TAU/176;
 let shade=.63+.14*Math.abs(Math.cos(a))+.09*Math.sin(i*7.12);
 roofFaces.push({v:[bowl(a,V.roofInner,V.roofLip),bowl(b,V.roofInner,V.roofLip),bowl(b,V.roofOuter,V.roofTop),bowl(a,V.roofOuter,V.roofTop)],c:color(0x62676b,shade),outline:false});
}
band(V.roofInner+.55,V.roofInner+.66,V.roofBeam+.58,V.roofBeam+.58,0xe4f1ff,192,roofFaces);
for(let i=0;i<18;i++){let r=V.roofInner+(V.roofOuter-V.roofInner)*i/17;band(r,r+.10,roofY(r)-.05,roofY(r)-.05,0x8b8d8d,144,roofFaces)}
for(let i=0;i<160;i++){let a=i*TAU/160,b=(i+1)*TAU/160,shade=.82+.14*Math.abs(Math.cos(a))+.025*Math.sin(i*13);
 exteriorRoof.push({v:[bowl(a,V.roofInner,V.roofLip+.12),bowl(b,V.roofInner,V.roofLip+.12),bowl(b,V.roofOuter,V.roofTop+.12),bowl(a,V.roofOuter,V.roofTop+.12)],c:color(0xd1d5d4,shade),outline:false});
 exteriorRoof.push({v:[bowl(a,V.roofInner,V.roofLip+.14),bowl(a+.0014,V.roofInner,V.roofLip+.14),bowl(a+.0014,V.roofOuter,V.roofTop+.14),bowl(a,V.roofOuter,V.roofTop+.14)],c:'#829296',outline:false});
}

function rect(x1,x2,z1,z2,y=0){return[p(x1,y,z1),p(x2,y,z1),p(x2,y,z2),p(x1,y,z2)]}
function line(points,c='#e5f6e8',w=1){lineObjects.push({points,c,w})}
const field={stripes:[],markings:[]};
// Fine, isotropic turf grain with long mown bands. The texture is mapped into perspective.
const grass=document.createElement('canvas');grass.width=1024;grass.height=664;
const gg=grass.getContext('2d'),gp=gg.createImageData(1024,664);
function noise(i){let x=(i*1664525+1013904223)>>>0;x^=x>>>13;x=Math.imul(x,1274126177);return ((x^(x>>>16))>>>0)/4294967295}
for(let y=0;y<664;y++)for(let x=0;x<1024;x++){let k=(y*1024+x)*4,base=Math.floor(x/1024*18)%2?0:9;
 let shade=(noise(k+47)-.5)*22+Math.sin(x*.31)*2+Math.sin(y*.25)*2.4+Math.cos((y/664-.5)*Math.PI)*5;
 gp.data[k]=89+base+shade;gp.data[k+1]=145+base+shade;gp.data[k+2]=57+base+shade*.64;gp.data[k+3]=255;
}gg.putImageData(gp,0,0);
function drawGrass(){
 const under=projectFace({v:rect(-52.5,52.5,-34,34,.019),c:'#5b9140'});if(under)poly(under.points,under.c);
 // Project each quad as two affine triangles; the actual camera controls the pitch perspective.
 const W=14,H=8;
 function tri(src,pt){
  if(pt.some(q=>!q))return;let [A,B,C]=src,[a,b,c]=pt;
  let det=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);if(!det)return;
  let m1=((b.x-a.x)*(C[1]-A[1])-(c.x-a.x)*(B[1]-A[1]))/det,m2=((b.y-a.y)*(C[1]-A[1])-(c.y-a.y)*(B[1]-A[1]))/det,m3=((c.x-a.x)*(B[0]-A[0])-(b.x-a.x)*(C[0]-A[0]))/det,m4=((c.y-a.y)*(B[0]-A[0])-(b.y-a.y)*(C[0]-A[0]))/det;
  ctx.save();const cx=(a.x+b.x+c.x)/3,cy=(a.y+b.y+c.y)/3;const extend=q=>{let dx=q.x-cx,dy=q.y-cy,k=1+1.15/Math.max(1,Math.hypot(dx,dy));return {x:cx+dx*k,y:cy+dy*k}};let aa=extend(a),bb=extend(b),cc=extend(c);ctx.beginPath();ctx.moveTo(aa.x,aa.y);ctx.lineTo(bb.x,bb.y);ctx.lineTo(cc.x,cc.y);ctx.closePath();ctx.clip();
  ctx.transform(m1,m2,m3,m4,a.x-m1*A[0]-m3*A[1],a.y-m2*A[0]-m4*A[1]);let x=Math.max(0,Math.min(A[0],B[0],C[0])-3),y=Math.max(0,Math.min(A[1],B[1],C[1])-3),w=Math.min(1024,Math.max(A[0],B[0],C[0])+3)-x,h=Math.min(664,Math.max(A[1],B[1],C[1])+3)-y;ctx.drawImage(grass,x,y,w,h,x,y,w,h);ctx.restore()
 }
 for(let i=0;i<W;i++)for(let j=0;j<H;j++){let u=i/W,v=j/H,U=(i+1)/W,V=(j+1)/H;let A=[u*1024,v*664],B=[U*1024,v*664],C=[U*1024,V*664],D=[u*1024,V*664];let q=[A,B,C,D].map(([x,z])=>project(p(-52.5+x/1024*105,.02,-34+z/664*68)));
  tri([A,B,C],[q[0],q[1],q[2]]);tri([A,C,D],[q[0],q[2],q[3]]);
 }
}
function pitchline(a,c='#edf5e6',w=1.7){field.markings.push({points:a.map(([x,z])=>p(x,.04,z)),c,w})}
pitchline([[-52.5,-34],[52.5,-34],[52.5,34],[-52.5,34],[-52.5,-34]]);pitchline([[0,-34],[0,34]]);pitchline(Array.from({length:49},(_,i)=>[9.15*Math.cos(i*TAU/48),9.15*Math.sin(i*TAU/48)]));for(let side of [-1,1]){let x=52.5*side,X=x-16.5*side;pitchline([[x,-20.16],[X,-20.16],[X,20.16],[x,20.16]]);pitchline([[x,-9.16],[x-5.5*side,-9.16],[x-5.5*side,9.16],[x,9.16]]);pitchline(Array.from({length:25},(_,i)=>[x-11*side-side*9.15*Math.cos(-.87+i*1.74/24),9.15*Math.sin(-.87+i*1.74/24)]));}
for(let x of [-52.5,52.5]){let d=x>0?1:-1;line([p(x,0,-3.66),p(x,2.44,-3.66),p(x,2.44,3.66),p(x,0,3.66)],'#fff',1.8);line([p(x,2.44,-3.66),p(x+d*1.7,2.44,-3.66),p(x+d*1.7,2.44,3.66),p(x,2.44,3.66)],'#c8e0e6',1);for(let z=-3.66;z<=3.66;z+=.61)line([p(x,2.44,z),p(x+d*1.7,2.44,z),p(x+d*1.7,0,z)],'#b4c9d5',.55)}
for(let [angle,team,title] of [[Math.PI/2,'barca','FC BARCELONA'],[-Math.PI/2,'madrid','REAL MADRID']]){let c=bowl(angle,V.signRadius,V.signY),nv=bowl(angle,V.signRadius-1,V.signY).sub(c).normalize(),u={x:nv.z,y:0,z:-nv.x};let w=31,h=4.4;let v=[p(c.x-u.x*w/2,c.y+h/2,c.z-u.z*w/2),p(c.x+u.x*w/2,c.y+h/2,c.z+u.z*w/2),p(c.x+u.x*w/2,c.y-h/2,c.z+u.z*w/2),p(c.x-u.x*w/2,c.y-h/2,c.z-u.z*w/2)];boards.push({v,team,title})}
const facilityFaces=[];
for(const b of facilities.boxes){
 let x=b.x,y=b.y,z=b.z,X=b.w/2,Y=b.h/2,Z=b.d/2,verts=[p(x-X,y-Y,z-Z),p(x+X,y-Y,z-Z),p(x+X,y-Y,z+Z),p(x-X,y-Y,z+Z),p(x-X,y+Y,z-Z),p(x+X,y+Y,z-Z),p(x+X,y+Y,z+Z),p(x-X,y+Y,z+Z)];
 for(const [indices,sh] of [[[0,1,2,3],.58],[[4,5,6,7],1.05],[[0,1,5,4],.75],[[1,2,6,5],.83],[[2,3,7,6],.95],[[3,0,4,7],.78]])facilityFaces.push({v:indices.map(i=>verts[i]),c:color(b.color,sh),alpha:1});
}
for(const f of facilities.surfaces)facilityFaces.push({v:f.v,c:color(f.c),alpha:f.alpha});
function drawFacilitySign(sign){
 let q=sign.v.map(project);if(q.some(v=>!v))return;let w=Math.hypot(q[1].x-q[0].x,q[1].y-q[0].y),h=Math.hypot(q[3].x-q[0].x,q[3].y-q[0].y);if(w<3||h<2)return;
 // Cull back of screen when looking away from its front surface.
 const cam=getCamera();if(cam.position.clone().sub(sign.center).dot(sign.normal)<0)return;
 poly(q,'#111a25','#66768b');
 ctx.save();ctx.transform((q[1].x-q[0].x)/w,(q[1].y-q[0].y)/w,(q[3].x-q[0].x)/h,(q[3].y-q[0].y)/h,q[0].x,q[0].y);ctx.drawImage(sign.cv,0,0,w,h);ctx.restore();
}
function drawFacilities(focal,mode){
 const opaque=[],transparent=[];for(const f of facilityFaces){let q=projectFace(f);if(q){q.alpha=f.alpha;(f.alpha<1?transparent:opaque).push(q)}}
 const draw=qs=>{qs.sort((a,b)=>b.d-a.d);for(const o of qs){ctx.save();ctx.globalAlpha=o.alpha;poly(o.points,o.c);ctx.restore()}}
 draw(opaque);draw(transparent);
 for(const l of facilities.lines)drawMember({a:l.a,b:l.b,r:l.r,kind:'facility',c:l.c},focal,false);
 for(const sign of facilities.signs)drawFacilitySign(sign)
}
function setSize(w,h){width=w;height=h;ratio=Math.min(window.devicePixelRatio||1,1.35);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);lastKey=''}
function setupProjection(camera){camera.updateMatrixWorld();view.copy(camera.matrixWorldInverse);pv.multiplyMatrices(camera.projectionMatrix,view)}
function project(v){let e=pv.elements,ve=view.elements,x=v.x,y=v.y,z=v.z,cw=e[3]*x+e[7]*y+e[11]*z+e[15];if(cw<.13)return null;let nx=(e[0]*x+e[4]*y+e[8]*z+e[12])/cw,ny=(e[1]*x+e[5]*y+e[9]*z+e[13])/cw;let depth=-(ve[2]*x+ve[6]*y+ve[10]*z+ve[14]);return {x:(nx*.5+.5)*width,y:(-.5*ny+.5)*height,d:depth}}
function projectFace(f){let points=f.v.map(project);if(points.some(q=>!q))return null;let minx=Math.min(...points.map(q=>q.x)),maxx=Math.max(...points.map(q=>q.x)),miny=Math.min(...points.map(q=>q.y)),maxy=Math.max(...points.map(q=>q.y));if(maxx<-15||minx>width+15||maxy<-15||miny>height+15)return null;return {points,d:points.reduce((n,q)=>n+q.d,0)/points.length,c:f.c,outline:f.outline,team:f.team,title:f.title}}
function poly(pts,c,stroke){ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].x,pts[i].y);ctx.closePath();ctx.fillStyle=c;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.55;ctx.stroke()}}
function drawLine(l){let pts=l.points.map(project);ctx.beginPath();let moved=false;for(let q of pts){if(!q){moved=false;continue}if(!moved){ctx.moveTo(q.x,q.y);moved=true}else ctx.lineTo(q.x,q.y)}ctx.strokeStyle=l.c;ctx.lineWidth=l.w;ctx.stroke()}
function drawBoard(o){let q=o.points;poly(q,o.team==='barca'?'#122642':'#1a2943','#b0c1db');let w=Math.hypot(q[1].x-q[0].x,q[1].y-q[0].y),h=Math.hypot(q[3].x-q[0].x,q[3].y-q[0].y);if(w<18||h<8)return;ctx.save();ctx.transform((q[1].x-q[0].x)/w,(q[1].y-q[0].y)/w,(q[3].x-q[0].x)/h,(q[3].y-q[0].y)/h,q[0].x,q[0].y);ctx.drawImage(crests[o.team],w*.05,h*.13,h*.74,h*.74);ctx.font='800 '+Math.max(6,h*.24)+'px Arial';ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.fillText(o.title,w*.29,h*.55,w*.68);ctx.restore()}
function roundPoly(pts,c,stroke){ctx.beginPath();for(let i=0;i<pts.length;i++){let a=pts[(i+pts.length-1)%pts.length],b=pts[i],d=pts[(i+1)%pts.length],p1={x:b.x+(a.x-b.x)*.13,y:b.y+(a.y-b.y)*.13},p2={x:b.x+(d.x-b.x)*.13,y:b.y+(d.y-b.y)*.13};if(i===0)ctx.moveTo(p1.x,p1.y);else ctx.lineTo(p1.x,p1.y);ctx.quadraticCurveTo(b.x,b.y,p2.x,p2.y)}ctx.closePath();ctx.fillStyle=c;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.65;ctx.stroke()}}
function drawDetailedSeat(s,center,base,depth){let inward=s.dir,right={x:inward.z,z:-inward.x},at=(side,u,y)=>p(s.pos.x+right.x*side+inward.x*u,s.pos.y+y,s.pos.z+right.z*side+inward.z*u);let back=[at(-.213,-.20,.29),at(.213,-.20,.29),at(.213,-.20,.76),at(-.213,-.20,.76)].map(project);let top=[at(-.20,-.20,.76),at(.20,-.20,.76),at(.20,-.10,.73),at(-.20,-.10,.73)].map(project);let pan=[at(-.20,-.15,.33),at(.20,-.15,.33),at(.20,.24,.33),at(-.20,.24,.33)].map(project);let front=[at(-.20,.24,.33),at(.20,.24,.33),at(.20,.24,.25),at(-.20,.24,.25)].map(project); // orientation chooses what is in front of the chair.
if(pan.every(Boolean)){let gr=ctx.createLinearGradient(pan[0].x,pan[0].y,pan[2].x,pan[2].y);gr.addColorStop(0,color(base,.55));gr.addColorStop(.42,color(base,1.04));gr.addColorStop(1,color(base,.75));roundPoly(pan,gr,'#192437')}if(front.every(Boolean))roundPoly(front,color(base,.58));if(back.every(Boolean)){let gr=ctx.createLinearGradient(back[2].x,back[2].y,back[0].x,back[0].y);gr.addColorStop(0,color(base,1.46));gr.addColorStop(.13,color(base,1.2));gr.addColorStop(.3,color(base,.95));gr.addColorStop(.74,color(base,.63));gr.addColorStop(1,color(base,.4));roundPoly(back,gr,'#182636');let b0=back[2],b1=back[3];ctx.strokeStyle=color(base,1.25);ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(b0.x*.87+b1.x*.13,b0.y*.87+b1.y*.13);ctx.lineTo(b0.x*.13+b1.x*.87,b0.y*.13+b1.y*.87);ctx.stroke()}if(top.every(Boolean))roundPoly(top,color(base,1.15));}
function drawSeat(s,cp,base,focal,mode){let z=cp.d;let size=Math.max(.65,focal*.44/z);if(z<42&&mode!=='map'){drawDetailedSeat(s,cp,base,z);return}const w=Math.max(.7,size*.94),h=Math.max(.65,size*(mode==='map'?.75:.96));ctx.fillStyle=color(base,.54);ctx.fillRect(cp.x-w*.48+.27,cp.y-h*.36+.35,w,h);ctx.fillStyle=color(base,1.12);ctx.fillRect(cp.x-w*.5,cp.y-h*.5,w,h*.62);if(size>2.2){ctx.fillStyle=color(base,.81);ctx.fillRect(cp.x-w*.43,cp.y+h*.08,w*.85,Math.max(.4,h*.25))}}
function drawMember(o,focal,isRoof=false){
 let a=project(o.a),b=project(o.b);if(!a||!b)return;
 if(Math.max(a.x,b.x)<-20||Math.min(a.x,b.x)>width+20||Math.max(a.y,b.y)<-20||Math.min(a.y,b.y)>height+20)return;
 let d=(a.d+b.d)/2,w=clamp(focal*o.r*2/d,.45,isRoof?13:6);
 ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
 ctx.lineWidth=w+Math.min(1.65,w*.5);ctx.strokeStyle=isRoof?'#1c232b':'#26313a';ctx.stroke();
 ctx.lineWidth=w;ctx.strokeStyle=o.c!==undefined?color(o.c):o.kind==='column'?'#7b8185':isRoof?(o.kind==='chord'?'#aeb3b1':o.kind==='purlin'?'#6f797c':'#919b9b'):'#a6a5a0';ctx.stroke();
 if(w>1.6){ctx.lineWidth=Math.max(.45,w*.23);ctx.strokeStyle=isRoof?'#e5e4d6':'#dedbd0';ctx.stroke()}
 ctx.lineCap='butt';
}
let renders=0;
function render(_scene,camera){let mode=getMode(),selected=getSelected(),marked=getMarked();let key=[camera.position.x.toFixed(3),camera.position.y.toFixed(3),camera.position.z.toFixed(3),camera.quaternion.x.toFixed(4),camera.quaternion.y.toFixed(4),camera.quaternion.z.toFixed(4),camera.quaternion.w.toFixed(4),camera.fov,width,height,mode,getExterior?.(),getBrighter?.(),selected?.id,marked?.idx].join('|');if(lastKey===key)return;lastKey=key;renders++;setupProjection(camera);ctx.clearRect(0,0,width,height);if(mode!=='seat'){let q=project(bowl(0,0,-.14)),m=project(p(0,-.14,0));if(m&&q){let rx=Math.abs(q.x-m.x)*1.8+90,ry=rx*.48;ctx.save();ctx.translate(m.x,m.y+30);ctx.scale(1,ry/rx);let gr=ctx.createRadialGradient(0,0,rx*.4,0,0,rx);gr.addColorStop(0,'#020916cb');gr.addColorStop(1,'#02091600');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,rx,0,TAU);ctx.fill();ctx.restore()}}let ground=projectFace({v:rect(-120,120,-101,101,-.1),c:'#162131'});if(ground){poly(ground.points,ground.c)}let turf=projectFace({v:rect(-58,58,-40,40,.001),c:'#284a85'});if(turf)poly(turf.points,turf.c);drawGrass();
for(let marking of field.markings)drawLine(marking);for(let l of lineObjects)drawLine(l);
let objects=[],seats=[],caps=[],signs=[];for(let f of [...faces,...details]){let q=projectFace(f);if(q)objects.push(q)}if(mode==='seat'||getExterior?.())for(let f of (getExterior?.()?exteriorRoof:roofFaces)){let q=projectFace(f);if(q)caps.push(q)}
for(let f of boards){let q=projectFace(f);if(q)signs.push(q)}
const focal=height/2/Math.tan(camera.fov*Math.PI/360);for(let s of allSeats){let q=project({x:s.pos.x-s.dir.x*.12,y:s.pos.y+.54,z:s.pos.z-s.dir.z*.12});if(!q||q.x<-9||q.y<-9||q.x>width+9||q.y>height+9)continue;if(q.d<.25)continue;let b=s.base;if(selected&&s.block===selected.id&&mode==='block')b=s.booked?0x27374f:s.base;if(marked?.idx===s.idx)b=0xeebb72;seats.push({seat:s,cp:q,d:q.d,base:b})}
// Painter-sort the actual depth of seats, terraces, logo boards, and roof panels together.
objects.sort((a,b)=>b.d-a.d);for(let o of objects)poly(o.points,o.c,o.outline?'#26384b':null);
seats.sort((a,b)=>b.d-a.d);for(let o of seats)drawSeat(o.seat,o.cp,o.base,focal,mode);
if(mode!=='map')for(let rail of rails)drawMember(rail,focal,false);
signs.sort((a,b)=>b.d-a.d);for(let o of signs)drawBoard(o);
drawFacilities(focal,mode);
caps.sort((a,b)=>b.d-a.d);for(let o of caps)poly(o.points,o.c);
if(mode==='seat')for(let member of roofMembers)drawMember(member,focal,true);
// Actual fixtures and soft optical bloom. Light is localized, preserving the contrast of the roof and stands.
for(let lamp of lightPoints){if((lamp.roof&&mode!=='seat')||getExterior?.())continue;let q=project(lamp.loc);if(!q||q.x<-20||q.x>width+20||q.y<-20||q.y>height+20)continue;
 let sz=clamp(focal*(lamp.roof?2.55:2.45)/q.d,1.5,34),halo=sz*(getBrighter?.()?4.5:3.9);
 let gr=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,halo);gr.addColorStop(0,getBrighter?.()?'rgba(255,253,240,.92)':'rgba(255,253,240,.77)');gr.addColorStop(.16,'rgba(224,238,255,.30)');gr.addColorStop(.55,'rgba(186,216,255,.075)');gr.addColorStop(1,'rgba(159,207,255,0)');ctx.fillStyle=gr;ctx.fillRect(q.x-halo,q.y-halo,halo*2,halo*2);
 const base=lamp.loc,a=lamp.angle,inward=bowl(a,(lamp.roof?V.roofInner:V.signRadius)-1,base.y).sub(base).normalize(),right={x:inward.z,z:-inward.x};
 let W=lamp.roof?5.2:6.6,H=1.18;
 const at=(x,y)=>p(base.x+right.x*x+inward.x*.26,base.y+y,base.z+right.z*x+inward.z*.26);
 let pts=[at(-W/2,-H/2),at(W/2,-H/2),at(W/2,H/2),at(-W/2,H/2)].map(project);
 if(pts.every(Boolean))poly(pts,'#333c46');
 for(let x=-W/2+.24;x<W/2;x+=.48)for(let y of [-.38,0,.38]){const lampPts=[at(x-.185,y-.14),at(x+.185,y-.14),at(x+.185,y+.14),at(x-.185,y+.14)].map(project);if(lampPts.every(Boolean))poly(lampPts,'#fffde8')}

}


}
return {isSoftware:true,setSize,render,dispose(){},get renders(){return renders},capabilities:{getMaxAnisotropy:()=>1}}
}
