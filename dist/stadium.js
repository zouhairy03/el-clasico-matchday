import * as THREE from './vendor/three.module.min.js';
import {createSoftware} from './soft-render.js';
import {tiers,V,bowl,roofY,roofStructure,banks,topBanks} from './venue.js';
import {createFacilities,isTunnelSeat} from './facilities.js';
import {blockCameraPose,blockOrbit,mapOrbit,wrapAngle,BLOCK_SWEEP} from './camera-controls.js';
const $=id=>document.getElementById(id);
const C={navy:0x142c59,blue:0x2857a1,deep:0x18396c,claret:0x9c2444,cream:0xe3dccd,gray:0x879ab7,gold:0xe6b35b,green:0x61a553};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), fprice=n=>'€'+n, TAU=Math.PI*2;
function random(seed){let x=(seed*1664525+1013904223)>>>0;x^=x>>>13;x=Math.imul(x,1274126177);return ((x^(x>>>16))>>>0)/4294967295}
// Original user-provided club crest images, sampled as transparent display textures.
async function crestCanvas(team,sz=256){
 const img=new Image();img.src='./assets/'+(team==='barca'?'barcelona':'madrid')+'.jpg';await img.decode();
 const source=document.createElement('canvas');source.width=img.naturalWidth;source.height=img.naturalHeight;
 const g=source.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
 const w=source.width,h=source.height,pix=g.getImageData(0,0,w,h),d=pix.data;
 const bg=[d[0],d[1],d[2]], visited=new Uint8Array(w*h), queue=new Int32Array(w*h);let head=0,tail=0;
 const push=i=>{if(i<0||i>=w*h||visited[i])return;visited[i]=1;let k=i*4;
 // Only remove the contiguous photographic paper outside the crest, preserving white internal fields.
 if(Math.max(Math.abs(d[k]-bg[0]),Math.abs(d[k+1]-bg[1]),Math.abs(d[k+2]-bg[2]))<60){d[k+3]=0;queue[tail++]=i}};
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
 while(head<tail){let i=queue[head++],x=i%w;if(x>0)push(i-1);if(x<w-1)push(i+1);push(i-w);push(i+w)}
 let x0=w,y0=h,x1=0,y1=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 g.putImageData(pix,0,0);
 let cv=document.createElement('canvas');cv.width=cv.height=sz;let out=cv.getContext('2d');let sw=x1-x0+1,sh=y1-y0+1,f=(sz-8)/Math.max(sw,sh);out.drawImage(source,x0,y0,sw,sh,(sz-sw*f)/2,(sz-sh*f)/2,sw*f,sh*f);return cv
}
const [bc,rm]=await Promise.all([crestCanvas('barca'),crestCanvas('madrid')]);
const crests={barca:bc,madrid:rm};
const facilities=createFacilities(crests);
for(const [id,t] of [['barcaIcon','barca'],['madridIcon','madrid'],['ticketBarca','barca'],['ticketMadrid','madrid']]){const c=$(id);c.getContext('2d').drawImage(crests[t],0,0,c.width,c.height)}
const mosaic={};for(let t of ['barca','madrid'])mosaic[t]=crests[t].getContext('2d').getImageData(0,0,256,256).data;
const blocks=24;const all=[],byId=new Map(),allSeats=[];let selectedBlock=null,chosenSeat=null,mode='map',tierIndex=0,renderer=null,scene=null,camera=null,backMesh=null,seatMesh=null,hingeMesh=null,roof=null,exteriorRoof=null,exterior=false,frameId=null;const target=new THREE.Vector3(0,13,0),center=new THREE.Vector3(0,2,0);let busy=false,pitchLoaded=false,marked=null,previousBlock=null;
const stage=$('stage'),canvas=$('arena'),markerLayer=$('markers'),hover=$('hoverLabel');
let blockInward=null,stepDirection=1,lastSceneKey="",lastFrameAt=0;
let brighter=false,ambientKey=null,directionalKey=null,directionalFill=null;const spotlights=[],lampGlows=[];
function normalizeAngle(a){return ((a+Math.PI)%TAU+TAU)%TAU-Math.PI}
function standName(angle){let a=normalizeAngle(angle);if(Math.abs(normalizeAngle(a-Math.PI/2))<.66)return 'Barça stand';if(Math.abs(normalizeAngle(a+Math.PI/2))<.66)return 'Madrid stand';return Math.abs(a)<Math.PI/2?'East end':'West end'}
function baseSeatColor(angle,tier,r,seed){
 let side=Math.sin(angle)>0,base=side?(random(seed)>.78?0x2b5294:0x13336a):(random(seed)>.77?0x35599a:0x21467e);
 const team=side?'barca':'madrid',a0=side?Math.PI/2:-Math.PI/2,delta=normalizeAngle(angle-a0),yNorm=(tiers.slice(0,tier).reduce((n,t)=>n+t.rows,0)+r)/(tiers.reduce((n,t)=>n+t.rows,0)-1);
 // The same emblem is sampled across successive chair rows, as a tifo mosaic.
 let u=(delta/.89)+.5,v=1-yNorm;
 if(u>=0&&u<=1&&v>=0&&v<=1){let x=Math.min(255,Math.max(0,Math.floor(u*255))),y=Math.min(255,Math.max(0,Math.floor(v*255))),i=(y*256+x)*4,d=mosaic[team];if(d[i+3]>132){base=new THREE.Color().setRGB(d[i]/255,d[i+1]/255,d[i+2]/255,THREE.SRGBColorSpace).getHex()}}
 else if(side&&((Math.floor((angle*19+113))%13+13)%13===0))base=0x723447;
 let col=new THREE.Color(base);col.multiplyScalar(.88+random(seed+733)*.18);return col.getHex();
}
function makeSeats(){for(let tier=0;tier<tiers.length;tier++){const t=tiers[tier];for(let b=0;b<blocks;b++){const a0=-Math.PI+(b+.5)*TAU/blocks;const id=(tier+1)*100+b+1;let block={id,tier,b,angle:a0,stand:standName(a0),rows:[],center:bowl(a0,t.r+(t.rows-1)*t.step*.50,t.y+(t.rows-1)*t.rise*.50+1),price:t.price+(Math.abs(Math.sin(a0))>.82?20:0)};for(let r=0;r<t.rows;r++){let radial=t.r+r*t.step,y=t.y+r*t.rise,start=-Math.PI+b*TAU/blocks+.018,end=-Math.PI+(b+1)*TAU/blocks-.018;let length=0,last=bowl(start,radial);for(let k=1;k<=10;k++){let p=bowl(start+(end-start)*k/10,radial);length+=p.distanceTo(last);last=p}const count=clamp(Math.floor(length/.54),12,73),row=[];for(let i=0;i<count;i++){const angle=start+(end-start)*(i+.5)/count;const pos=bowl(angle,radial,y);if(isTunnelSeat(tier,r,pos.x,pos.z))continue;const inner=bowl(angle,radial-1,y),v=inner.clone().sub(pos).normalize();let s={idx:allSeats.length,block:id,tier,row:r+1,num:i+1,pos,angle:Math.atan2(v.x,v.z),dir:v,booked:random(id*100000+r*131+i*391)<.12,base:baseSeatColor(angle,tier,r,id*159+r*39+i*27)};row.push(s);allSeats.push(s)}block.rows.push(row)}block.seats=block.rows.flat();all.push(block);byId.set(id,block)}}}
makeSeats();
function blockOptions(){const select=$('block');select.innerHTML=all.filter(b=>b.tier===tierIndex).map(b=>'<option value="'+b.id+'">'+b.id+' · '+b.stand+'</option>').join('');let def=all.find(b=>b.tier===tierIndex&&b.b===17);if(def)select.value=String(def.id)}
function rowOptions(preferredRow,preferredSeat){$('row').innerHTML=selectedBlock.rows.map((r,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join('');$('row').value=String(clamp(preferredRow||Math.ceil(selectedBlock.rows.length*.55),1,selectedBlock.rows.length));seatOptions(preferredSeat)}
function seatOptions(preferred){let row=selectedBlock.rows[Number($('row').value)-1]||selectedBlock.rows[0];$('seat').innerHTML=row.map(s=>'<option value="'+s.num+'" '+(s.booked?'disabled':'')+'>'+s.num+(s.booked?' · Booked':'')+'</option>').join('');let pick=row.find(s=>s.num===preferred&&!s.booked)||row.slice(Math.floor(row.length*.35)).find(s=>!s.booked)||row.find(s=>!s.booked);if(pick){$('seat').value=String(pick.num);highlightSeat(pick);$('previewSeat').disabled=false;$('availableStatus').textContent='Available · '+fprice(selectedBlock.price)}else{$('previewSeat').disabled=true;$('availableStatus').textContent='No available seats in this row'}}
function selectedFromInputs(){if(!selectedBlock)return null;return selectedBlock.rows[Number($('row').value)-1]?.find(s=>s.num===Number($('seat').value))||null}
function displayMode(s){if(s!=='map')setExterior(false);mode=s;$('seatEditForm').hidden=true;$('changeSeat').setAttribute('aria-expanded','false');document.getElementById('app').dataset.view=s;$('mapForm').hidden=s!=='map';$('blockForm').hidden=s!=='block';$('seatForm').hidden=s!=='seat';$('seatTags').hidden=s==='map';const steps=$('stepLine').querySelectorAll('span');[0,2,4].forEach((n,i)=>steps[n].classList.toggle('on',i===(s==='map'?0:s==='block'?1:2)));$('gesture').textContent=s==='seat'?'DRAG TO LOOK AROUND':s==='block'?'DRAG TO LOOK LEFT / RIGHT · SCROLL TO ZOOM':'DRAG TO ROTATE · SCROLL TO ZOOM';$('arena').setAttribute('aria-label',s==='map'?'Interactive 3D stadium map: choose a stand':s==='block'?'Interactive seating block: choose an available seat':'View of the pitch from selected seat');if(s==='map'){$('title').textContent='Choose your block.';$('subtitle').textContent='Explore the stadium, choose a section, and find your view.';hideMarkers(false)}else if(s==='block'){$('title').textContent='Choose your seat.';$('subtitle').textContent='Block '+selectedBlock.id+' · '+selectedBlock.stand+' · '+tiers[selectedBlock.tier].name;$('seatTags').innerHTML='<span>BLOCK '+selectedBlock.id+'</span><span>'+selectedBlock.rows.length+' ROWS</span>';hideMarkers(true)}else{$('title').textContent='Row '+chosenSeat.row+' · Seat '+chosenSeat.num;$('subtitle').textContent='Block '+selectedBlock.id+' · '+selectedBlock.stand+' · '+tiers[selectedBlock.tier].name;$('seatTags').innerHTML='<span>YOUR VIEW</span><span>BLOCK '+selectedBlock.id+'</span>';$('seatPrice').textContent=fprice(selectedBlock.price);hideMarkers(true)}if(roof)roof.visible=s==='seat';$('roofToggle').hidden=s!=='map';markerLayer.style.visibility=s==='map'&&!exterior?'visible':'hidden';if(camera)resize()}
function hideMarkers(h){markerLayer.style.visibility=h?'hidden':'visible'}
let toastTime;function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toastTime);toastTime=setTimeout(()=>$('toast').classList.remove('show'),2300)}
function unmarkBlock(){if(!seatMesh||!previousBlock)return;for(const s of previousBlock.seats){backMesh.setColorAt(s.idx,new THREE.Color(s.base));seatMesh.setColorAt(s.idx,new THREE.Color(s.base).multiplyScalar(.92))}backMesh.instanceColor.needsUpdate=seatMesh.instanceColor.needsUpdate=true;previousBlock=null;marked=null}
function colorBlock(b){if(!backMesh)return;unmarkBlock();for(const s of b.seats){let col=s.booked?new THREE.Color(0x253347):new THREE.Color(s.base).multiplyScalar(1.10);backMesh.setColorAt(s.idx,col);seatMesh.setColorAt(s.idx,col.clone().multiplyScalar(.90))}backMesh.instanceColor.needsUpdate=seatMesh.instanceColor.needsUpdate=true;previousBlock=b}
function highlightSeat(s){if(!s||s.booked)return;chosenSeat=s;if(backMesh&&previousBlock){if(marked){let c=marked.booked?new THREE.Color(0x253347):new THREE.Color(marked.base).multiplyScalar(1.24);backMesh.setColorAt(marked.idx,c);seatMesh.setColorAt(marked.idx,c.clone().multiplyScalar(.90))}marked=s;backMesh.setColorAt(s.idx,new THREE.Color(C.gold));seatMesh.setColorAt(s.idx,new THREE.Color(C.gold));backMesh.instanceColor.needsUpdate=seatMesh.instanceColor.needsUpdate=true}}
function updateCamera(){if(camera){camera.lookAt(target);camera.updateMatrixWorld()}}
let tween=null;
function fly(to,look,duration=1.4,done,via=null){
 if(!camera){done?.();return}busy=true;tween?.kill();window.gsap.killTweensOf(camera.position);window.gsap.killTweensOf(target);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,d=reduced?.05:duration;
 tween=gsap.timeline({defaults:{duration:d,ease:'power3.inOut'},onUpdate:updateCamera,onComplete:()=>{busy=false;done?.()}});
 if(via&&!reduced){tween.to(camera.position,{x:via.x,y:via.y,z:via.z,duration:d*.45,ease:'power2.inOut'},0).to(camera.position,{x:to.x,y:to.y,z:to.z,duration:d*.55,ease:'power2.inOut'},d*.45)}
 else tween.to(camera.position,{x:to.x,y:to.y,z:to.z},0);
 tween.to(target,{x:look.x,y:look.y,z:look.z},0)
}
function mapPosition(){const a=stage.clientWidth/Math.max(1,stage.clientHeight),scale=Math.max(1,1.4/a);return new THREE.Vector3(156*scale,13+184*scale,194*scale)}
function goMap(){
 const previous=mode;setExterior(false);unmarkBlock();selectedBlock=null;chosenSeat=null;displayMode('map');
 if(camera){const via=previous==='map'?null:new THREE.Vector3(camera.position.x*.45,Math.max(camera.position.y+25,68),camera.position.z*.45);fly(mapPosition(),new THREE.Vector3(0,13,0),1.6,undefined,via)}createMarkers()
}
function goBlock(block){
 if(!block)return;const previous=mode;selectedBlock=block;tierIndex=block.tier;$('tier').value=String(tierIndex);blockOptions();$('block').value=String(block.id);colorBlock(block);rowOptions(chosenSeat?.block===block.id?chosenSeat.row:undefined,chosenSeat?.block===block.id?chosenSeat.num:undefined);displayMode('block');
 if(camera){
  blockInward=bowl(block.angle,tiers[block.tier].r-1).sub(bowl(block.angle,tiers[block.tier].r)).normalize();stepDirection=1;
  let c=block.center.clone(),distance=stage.clientWidth<850?Math.max(38,35/(stage.clientWidth/stage.clientHeight)):29;
  let look=c.clone();look.y+=.2;let p=blockCameraPose(look,blockInward,distance);
  let via=previous==='map'?new THREE.Vector3(p.x*.60,Math.max(70,p.y+25),p.z*.60):null;
  fly(p,look,1.55,undefined,via)
 }
}
let seatYaw=0,seatPitch=-.02;
function seatForward(){return new THREE.Vector3(Math.cos(seatPitch)*Math.sin(seatYaw),Math.sin(seatPitch),Math.cos(seatPitch)*Math.cos(seatYaw))}
function goSeat(s){if(!s||s.booked){toast('This seat is unavailable. Choose another.');return}chosenSeat=s;highlightSeat(s);rowOptions(s.row,s.num);displayMode('seat');if(camera){let p=s.pos.clone().addScaledVector(s.dir,.16);p.y+=1.32;let look=new THREE.Vector3(Math.abs(s.pos.z)>Math.abs(s.pos.x)*.6?(s.pos.x>0?-20:20):0,Math.max(2,s.pos.y*.10),Math.abs(s.pos.z)<=Math.abs(s.pos.x)*.6?(s.pos.z>0?-19:19):0);seatYaw=Math.atan2(look.x-p.x,look.z-p.z);seatPitch=Math.atan2(look.y-p.y,Math.hypot(look.x-p.x,look.z-p.z));fly(p,look,1.8,()=>{target.copy(camera.position).addScaledVector(seatForward(),60);updateCamera()})}}
function createMarkers(){markerLayer.innerHTML='';if(!renderer)return;for(const b of all.filter(x=>x.tier===tierIndex)){let button=document.createElement('button');button.type='button';button.className='block-marker';button.textContent=b.id;button.dataset.block=String(b.id);button.setAttribute('aria-label','Block '+b.id+', '+b.stand);button.title=b.stand+' · from '+fprice(b.price);button.addEventListener('click',()=>goBlock(b));markerLayer.appendChild(button);b.marker=button}}
function updateMarkers(){if(mode!=='map'||!camera||exterior)return;let w=stage.clientWidth,h=stage.clientHeight;for(const b of all){if(!b.marker||b.tier!==tierIndex)continue;let v=b.center.clone().add(new THREE.Vector3(0,1.3,0)).project(camera),x=(v.x*.5+.5)*w,y=(-v.y*.5+.5)*h;let visible=v.z>-1&&v.z<1&&x>29&&x<w-29&&y>85&&y<h-(w<600?218:145);b.marker.style.display=visible?'flex':'none';if(visible){b.marker.style.left=x+'px';b.marker.style.top=y+'px';b.marker.style.opacity='1'}}}
function updateSeatPin(){const pin=$('seatPin');if(!pin||!camera||mode!=='block'||!chosenSeat){if(pin)pin.hidden=true;return}let v=chosenSeat.pos.clone();v.y+=.67;v.project(camera);let w=stage.clientWidth,h=stage.clientHeight,x=(v.x*.5+.5)*w,y=(-v.y*.5+.5)*h;if(v.z>1||v.z<-1||x<25||x>w-25||y<78||y>h-155){pin.hidden=true;return}pin.hidden=false;pin.style.left=x+'px';pin.style.top=y+'px';pin.textContent='R'+chosenSeat.row+' · S'+chosenSeat.num;}
function resize(){if(!renderer||!camera)return;lastSceneKey='';let w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.fov=mode==='seat'?(w<h?78:69):42;camera.clearViewOffset();if(mode==='map'&&w<850)camera.setViewOffset(w,h,0,h*.095,w,h);else if(mode==='block'&&w<850)camera.setViewOffset(w,h,0,h*.075,w,h);camera.updateProjectionMatrix()}
function mesh(g,c,opts={}){let m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c,roughness:.76,...opts}));scene.add(m);return m}
function ringStrip(r1,r2,y1,y2,color,segments=240,opts={}){const {cutEntrance=false,...materialOpts}=opts;let v=[],idx=[],uv=[];for(let i=0;i<=segments;i++){const a=TAU*i/segments;let p=bowl(a,r1,y1),q=bowl(a,r2,y2);v.push(p.x,p.y,p.z,q.x,q.y,q.z);uv.push(i/segments*48,0,i/segments*48,1);if(i<segments){const k=i*2,mid=bowl(a+Math.PI/segments,r1,y1);if(!(cutEntrance&&mid.z<0&&Math.abs(mid.x)<3.75))idx.push(k,k+2,k+1,k+2,k+3,k+1)}}let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(idx);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return mesh(g,color,{side:THREE.DoubleSide,...materialOpts})}
function ringLine(r,y,c,thickness=.055){let pts=[];for(let i=0;i<=128;i++)pts.push(bowl(TAU*i/128,r,y));const curve=new THREE.CatmullRomCurve3(pts,true);return mesh(new THREE.TubeGeometry(curve,128,thickness,4,true),c,{metalness:.5,roughness:.5})}
function plane(w,h,c,x,y,z,rx=0,opts={}){let m=mesh(new THREE.PlaneGeometry(w,h),c,opts);m.position.set(x,y,z);m.rotation.x=rx;return m}
function box(w,h,d,c,x,y,z,opts={}){let m=mesh(new THREE.BoxGeometry(w,h,d),c,opts);m.position.set(x,y,z);return m}
function grassTex(){let cv=document.createElement('canvas');cv.width=1024;cv.height=664;let g=cv.getContext('2d');g.fillStyle='#346b27';g.fillRect(0,0,1024,664);for(let i=0;i<18;i++){g.fillStyle=i%2?'#619947':'#76a94e';g.fillRect(i*1024/18,0,1024/18+1,664)}let pix=g.getImageData(0,0,1024,664);for(let i=0;i<pix.data.length;i+=4){let r=(random(i+47)-.5)*29+Math.sin(i*.37)*4;pix.data[i]+=r;pix.data[i+1]+=r;pix.data[i+2]+=r}g.putImageData(pix,0,0);g.strokeStyle='#f4f8ee';g.lineWidth=2.7;const x=18,y=18,w=988,h=628;g.strokeRect(x,y,w,h);g.beginPath();g.moveTo(512,18);g.lineTo(512,646);g.stroke();g.beginPath();g.arc(512,332,86,0,TAU);g.stroke();g.fillStyle='#f4f8ee';g.beginPath();g.arc(512,332,3,0,TAU);g.fill();for(const side of [0,1]){const left=side?1006:18,dir=side?-1:1;g.strokeRect(left,142,dir*155,380);g.strokeRect(left,245,dir*53,174);g.beginPath();g.arc(left+dir*104,332,2.8,0,TAU);g.fill();g.beginPath();g.arc(left+dir*104,332,86,side?Math.PI-.95:-.95,side?Math.PI+.95:.95);g.stroke()}return new THREE.CanvasTexture(cv)}
function beam(a,b,r,c){let v=new THREE.Vector3().subVectors(b,a);let m=mesh(new THREE.CylinderGeometry(r,r,v.length(),6,1),c,{metalness:.3});m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return m}
function makeGoal(x){let back=x>0?1:-1;const z=3.66,h=2.44,depth=1.8,c=0xededdf;beam(new THREE.Vector3(x,0,-z),new THREE.Vector3(x,h,-z),.055,c);beam(new THREE.Vector3(x,0,z),new THREE.Vector3(x,h,z),.055,c);beam(new THREE.Vector3(x,h,-z),new THREE.Vector3(x,h,z),.055,c);beam(new THREE.Vector3(x,h,-z),new THREE.Vector3(x+back*depth,h,-z),.035,c);beam(new THREE.Vector3(x,h,z),new THREE.Vector3(x+back*depth,h,z),.035,c);let pts=[];for(let n=0;n<=12;n++){let a=-z+n*2*z/12;pts.push(x+back*depth,0,a,x+back*depth,h,a,x,h,a,x+back*depth,h,a)}for(let i=0;i<7;i++){let y=i*h/6;pts.push(x+back*depth,y,-z,x+back*depth,y,z,x,y,-z,x+back*depth,y,-z,x,y,z,x+back*depth,y,z)}let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));scene.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xe5eef9,transparent:true,opacity:.55})))}
function bannerTex(team,title){const cv=document.createElement('canvas');cv.width=1024;cv.height=256;const g=cv.getContext('2d');g.fillStyle=team==='barca'?'#142b54':'#192b48';g.fillRect(0,0,1024,256);g.fillStyle=team==='barca'?'#9c2444':'#d4c9ad';g.fillRect(0,0,1024,10);g.fillRect(0,246,1024,10);g.drawImage(crests[team],28,23,210,210);g.fillStyle='#fff';g.textAlign='left';g.font='bold 66px Arial';g.fillText(title,255,145);g.font='26px Arial';g.fillText('EL CLÁSICO • MATCHDAY CONCEPT',258,190);let t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t}
function board(angle,r,y,team,title,w=26,h=6.5){let m=mesh(new THREE.PlaneGeometry(w,h),0xffffff,{map:bannerTex(team,title),side:THREE.DoubleSide,emissive:0x11243d,emissiveIntensity:.35});m.position.copy(bowl(angle,r,y));m.lookAt(0,y,0);return m}
function surfaceTexture(kind){
 const cv=document.createElement('canvas');cv.width=256;cv.height=256;const g=cv.getContext('2d');const im=g.createImageData(256,256);
 for(let i=0;i<im.data.length;i+=4){let x=i/4%256,y=Math.floor(i/1024),v=kind==='metal'?220:205;
 v+=(random(i+91)-.5)*(kind==='metal'?18:49);v+=Math.sin(x*.07)*3+Math.sin(y*.17)*2;
 if(kind==='metal'&&(x<2||y<2))v-=35;
 im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}g.putImageData(im,0,0);
 let t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t
}
function glowTexture(){const cv=document.createElement('canvas');cv.width=cv.height=128;let g=cv.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,250,1)');gr.addColorStop(.12,'rgba(230,242,255,.8)');gr.addColorStop(.34,'rgba(172,207,255,.25)');gr.addColorStop(1,'rgba(100,170,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);let t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t}
function stadiumFixtures(){
 // Exterior service slits and lit concourses; the seat aisles are real concrete gaps.
 const steel=0x7d8794,concrete=surfaceTexture('concrete'),dummy=new THREE.Object3D();
 const rails=[],treads=[],nosings=[];
 for(let tier=0;tier<tiers.length;tier++){const q=tiers[tier];
  for(let b=0;b<24;b++){const a=-Math.PI+b*TAU/24;let railA=[];
   for(let r=0;r<q.rows;r++){const rad=q.r+r*q.step,y=q.y+r*q.rise;let c=bowl(a,rad,y-.02),inner=bowl(a,rad-1,y),direction=inner.clone().sub(c).normalize();
    if(isTunnelSeat(tier,r,c.x,c.z))continue;let rotation=Math.atan2(direction.x,direction.z);treads.push({c,rotation,step:q.step});
    if(r%3===0){let h=bowl(a,rad,y+.95);rails.push([new THREE.Vector3(c.x,y,c.z),h]);railA.push(h)}
    nosings.push({c:new THREE.Vector3(c.x+direction.x*.39,y+.025,c.z+direction.z*.39),rotation});
   }
   for(let j=1;j<railA.length;j++)rails.push([railA[j-1],railA[j]]);
  }
 }
 const treadMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1.35,.055,1),new THREE.MeshStandardMaterial({color:0x777e87,map:concrete,roughness:1}),treads.length),nosingMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1.28,.025,.035),new THREE.MeshStandardMaterial({color:0xc39a67,roughness:.86}),nosings.length),railMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.027,.027,1,7),new THREE.MeshStandardMaterial({color:steel,metalness:.55,roughness:.4}),rails.length);
 treads.forEach(({c,rotation,step},i)=>{dummy.position.copy(c);dummy.rotation.set(0,rotation,0);dummy.scale.set(1,1,step*.99);dummy.updateMatrix();treadMesh.setMatrixAt(i,dummy.matrix)});
 nosings.forEach(({c,rotation},i)=>{dummy.position.copy(c);dummy.rotation.set(0,rotation,0);dummy.scale.set(1,1,1);dummy.updateMatrix();nosingMesh.setMatrixAt(i,dummy.matrix)});
 rails.forEach(([a,b],i)=>{let v=b.clone().sub(a);dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());dummy.scale.set(1,v.length(),1);dummy.updateMatrix();railMesh.setMatrixAt(i,dummy.matrix)});
 scene.add(treadMesh,nosingMesh,railMesh);
 // Floodlight arrays mounted onto dark steel housings beneath the open roof.
 const glow=glowTexture(),lampMat=new THREE.MeshBasicMaterial({color:0xfffdf2,toneMapped:false,side:THREE.DoubleSide}),panelMat=new THREE.MeshStandardMaterial({color:0x20262c,metalness:.49,roughness:.44});
 for(const bank of [...topBanks,...banks]){
  const loc=bank.loc.clone(),a=bank.angle,inward=bowl(a,(bank.roof?V.roofInner:V.signRadius)-2.0,loc.y).sub(loc).normalize();
  let grp=new THREE.Group();grp.position.copy(loc);grp.rotation.y=Math.atan2(inward.x,inward.z);if(bank.roof)roof.add(grp);else scene.add(grp);
  let housing=new THREE.Mesh(new THREE.BoxGeometry(bank.roof?5.4:6.8,1.22,.5),panelMat);grp.add(housing);
  for(let x=bank.roof?-2.35:-2.96;x<=(bank.roof?2.36:2.97);x+=.48){for(let y of [-.38,0,.38]){let bulb=new THREE.Mesh(new THREE.PlaneGeometry(.41,.31),lampMat);bulb.position.set(x,y,.27);grp.add(bulb)}}
  const material=new THREE.SpriteMaterial({map:glow,color:0xe8efff,transparent:true,opacity:.81,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  let gl=new THREE.Sprite(material);gl.scale.set(8.0,5.7,1);gl.position.copy(loc).addScaledVector(inward,.72);gl.renderOrder=10;lampGlows.push(gl);if(bank.roof)roof.add(gl);else scene.add(gl);
 }
 // Camera-visible LED bars and edge lights are self-lit, independent of scene exposure.
 const whiteRail=ringStrip(V.roofInner+.55,V.roofInner+.66,V.roofBeam+.58,V.roofBeam+.58,0xdce9ff,192);
 whiteRail.material.dispose();whiteRail.material=new THREE.MeshBasicMaterial({color:0xdceaff,toneMapped:false,side:THREE.DoubleSide});scene.remove(whiteRail);roof.add(whiteRail);
 const crown=ringStrip(V.wall-.85,V.wall-.85,V.wallTop+.55,V.wallTop+.70,0xe1edff,192);
 crown.material.dispose();crown.material=new THREE.MeshBasicMaterial({color:0xd1e6ff,toneMapped:false,side:THREE.DoubleSide});
 for(let t=1;t<tiers.length;t++){let q=tiers[t],r=q.r-.53;
   const side=ringStrip(r,r,q.y-.47,q.y-.39,0xaeceff,192);
   side.material.dispose();side.material=new THREE.MeshBasicMaterial({color:0x9abbe7,side:THREE.DoubleSide,toneMapped:false});
 }
 // Bright field; cooler spectator seating, no possible blowout of the unlit grass texture.
 for(let i=0;i<8;i++){let a=TAU*i/8,light=new THREE.SpotLight(i%2?0xdae9ff:0xfff1da,480,190,Math.PI/3,.84,2);light.position.copy(bowl(a,10,V.roofBeam));light.target.position.set(Math.cos(a)*22,0,Math.sin(a)*15);scene.add(light,light.target);spotlights.push(light)}
}
function concourse(){
 const colors=[0x757d85,0x6a727b,0x606b77,0x59626b],concrete=surfaceTexture("concrete"),metal=surfaceTexture("metal");
 for(let t=0;t<tiers.length;t++){
  let q=tiers[t];for(let r=0;r<q.rows;r++){let R=q.r+r*q.step,Y=q.y+r*q.rise;ringStrip(R-q.step*.5,R+q.step*.5,Y-.06,Y-.06,colors[t],144,{map:concrete,roughness:1,cutEntrance:t===0&&r<=5});ringStrip(R+q.step*.5,R+q.step*.5,Y-.06,Y+q.rise-.06,0x414a54,144,{map:concrete,cutEntrance:t===0&&r<=5})}
  let rend=q.r+(q.rows-1)*q.step+.45,yend=q.y+(q.rows-1)*q.rise;
  ringStrip(rend,rend+1.3,yend,yend,0x535e68,160,{map:concrete});ringLine(rend+.75,yend+.95,0xd6cdb5,.055);ringLine(rend+.75,yend+.45,0x8a9299,.042);
  if(t<tiers.length-1){
   const next=tiers[t+1],r=next.r-.52;
   ringStrip(rend+1.25,r,yend-.1,next.y-.35,0x121f33,192,{map:concrete});
   ringStrip(r,r,next.y-.9,next.y-.30,0x1c3969,192,{emissive:0x425d9e,emissiveIntensity:.35});
   ringLine(r,next.y-.27,0xc4cdd2,.038);
   for(let b=0;b<24;b++){let a=b*TAU/24;let entrance=box(2.4,1.95,.38,0x101722,0,0,0);entrance.position.copy(bowl(a,r+.08,next.y-.9));entrance.lookAt(0,next.y-.9,0)}
  }
 }
 // Silver/white ribbed façade and open concourse bands, close to the aerial reference.
 ringStrip(V.wall,V.wall,0,V.wallTop,0x66737d,192,{map:metal,metalness:.23});
 for(const [y,h,c] of [[4.0,1.0,0xcecfd0],[13,1.7,0x273a4f],[24,1.7,0x2f435a],[36,1.7,0x293a4c],[44.4,.9,0xcfd5d8]])ringStrip(V.wall+.13,V.wall+.13,y,y+h,c,192,{metalness:.25});
 ringStrip(V.wall,V.wall+2.0,V.wallTop,V.wallTop+.3,0xc3cbd0,192,{metalness:.34});
 const ribs=new THREE.InstancedMesh(new THREE.BoxGeometry(.52,45.6,1.15),new THREE.MeshStandardMaterial({color:0xc2c6c8,metalness:.28,roughness:.63}),112),dummy=new THREE.Object3D();
 for(let i=0;i<112;i++){let a=i*TAU/112,p=bowl(a,V.wall+.32,22.8);dummy.position.copy(p);dummy.rotation.set(0,Math.atan2(p.x,p.z),0);dummy.updateMatrix();ribs.setMatrixAt(i,dummy.matrix)}scene.add(ribs);
 // Towers enclosing stairs / vertical circulation in four rounded corners.
 for(let a of [Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4]){
  let p=bowl(a,V.wall+1.5,17.5);let tower=mesh(new THREE.CylinderGeometry(4.8,5.4,35,28),0x9da7ad,{map:metal,metalness:.3});tower.position.copy(p);
  for(let y=3;y<=34;y+=3){let band=mesh(new THREE.CylinderGeometry(5.2,5.2,.32,28),0xd0d2ce,{metalness:.34});band.position.copy(p);band.position.y=y}
 }
 // Thin silver exterior roof rim remains visible from map; the full roof opens in seat view.
 ringStrip(V.wall+.4,V.roofOuter,V.wallTop+.3,V.roofTop,0xb8c3cc,192,{map:metal,metalness:.38,roughness:.42});
 ringStrip(V.roofOuter,V.roofOuter,V.roofTop-.28,V.roofTop+.16,0xe0e6e8,192,{metalness:.35});
 ringStrip(-1.25,-1.25,0,1.05,0x203c77,192,{emissive:0x234899,emissiveIntensity:.25,cutEntrance:true});ringStrip(-1.24,-1.24,1.045,1.10,0xb9c5d7,192,{cutEntrance:true});
 roof=new THREE.Group();scene.add(roof);exteriorRoof=ringStrip(V.roofInner,V.roofOuter,V.roofLip+.12,V.roofTop+.12,0xd8e1e2,240,{metalness:.33,map:metal,roughness:.48});exteriorRoof.visible=exterior;
 let roofDeck=ringStrip(V.roofInner,V.roofOuter,V.roofLip,V.roofTop,0x40474d,240,{metalness:.38,map:metal,roughness:.65});scene.remove(roofDeck);roof.add(roofDeck);
 let fascia=ringStrip(V.roofInner,V.roofInner,V.roofBeam,V.roofLip,0x888f92,192,{metalness:.4,side:THREE.DoubleSide,transparent:true,opacity:.18});scene.remove(fascia);roof.add(fascia);
 // Instanced structural lattice keeps the high-detail roof fast.
 let members=roofStructure(),parts=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,6),new THREE.MeshStandardMaterial({color:0xadb2b4,roughness:.5,metalness:.4}),members.length);
 for(let i=0;i<members.length;i++){let {a,b,r}=members[i],d=b.clone().sub(a);dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());dummy.scale.set(r,d.length(),r);dummy.updateMatrix();parts.setMatrixAt(i,dummy.matrix)}roof.add(parts);
 // Closely spaced corrugated panel ribs read as real roof construction.
 for(let i=0;i<17;i++){const r=V.roofInner+(V.roofOuter-V.roofInner)*i/16;let l=ringLine(r,roofY(r)-.13,0x777e80,.052);scene.remove(l);roof.add(l)}
 roof.visible=false;
 board(Math.PI/2,V.signRadius,V.signY,'barca','FC BARCELONA',31,4.4);
 board(-Math.PI/2,V.signRadius,V.signY,'madrid','REAL MADRID',31,4.4);
 board(0,-1.9,1.1,'barca','BARÇA',10,2);board(Math.PI,-1.9,1.1,'madrid','MADRID',10,2);
}
function roundedGeometry(w,h,d,rad){let g=new THREE.BoxGeometry(w,h,d,2,2,2),p=g.attributes.position;let v=new THREE.Vector3(),core=new THREE.Vector3(),delta=new THREE.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);core.set(clamp(v.x,-w/2+rad,w/2-rad),clamp(v.y,-h/2+rad,h/2-rad),clamp(v.z,-d/2+rad,d/2-rad));delta.copy(v).sub(core).normalize().multiplyScalar(rad);v.copy(core).add(delta);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();return g}
function buildChairs(){const n=allSeats.length;const mat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.42,metalness:.04});backMesh=new THREE.InstancedMesh(roundedGeometry(.46,.51,.135,.055),mat,n);seatMesh=new THREE.InstancedMesh(roundedGeometry(.43,.115,.43,.046),mat.clone(),n);hingeMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(.35,.28,.10),new THREE.MeshStandardMaterial({color:0x354356,roughness:.7}),n);
let dummy=new THREE.Object3D(),p=new THREE.Vector3(),color=new THREE.Color();for(const s of allSeats){dummy.position.copy(s.pos).addScaledVector(s.dir,-.17);dummy.position.y+=.51;dummy.rotation.set(-.14,s.angle,0,'YXZ');dummy.updateMatrix();backMesh.setMatrixAt(s.idx,dummy.matrix);backMesh.setColorAt(s.idx,color.set(s.base));dummy.position.copy(s.pos).addScaledVector(s.dir,.035);dummy.position.y+=.28;dummy.rotation.set(0,s.angle,0);dummy.updateMatrix();seatMesh.setMatrixAt(s.idx,dummy.matrix);seatMesh.setColorAt(s.idx,color.set(s.base).multiplyScalar(.92));dummy.position.copy(s.pos).addScaledVector(s.dir,-.13);dummy.position.y+=.15;dummy.updateMatrix();hingeMesh.setMatrixAt(s.idx,dummy.matrix)}scene.add(backMesh,seatMesh,hingeMesh);backMesh.instanceColor.needsUpdate=seatMesh.instanceColor.needsUpdate=true}
function buildPitch(){let outer=plane(116,79,0x24457d,0,0,0,-Math.PI/2);outer.position.y=.01;let tex=grassTex();tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());let pitch=new THREE.Mesh(new THREE.PlaneGeometry(105,68),new THREE.MeshBasicMaterial({map:tex,color:0xffffff,toneMapped:false}));pitch.rotation.x=-Math.PI/2;pitch.position.set(0,.035,0);scene.add(pitch);let asphalt=plane(256,225,0x0c192d,0,-.13,0,-Math.PI/2);makeGoal(52.5);makeGoal(-52.5);
 for(let sx of [-1,1])for(let sz of [-1,1]){const x=sx*52.1,z=sz*33.7;beam(new THREE.Vector3(x,0,z),new THREE.Vector3(x,1.6,z),.032,0xf9e4b7);let flag=plane(.43,.27,sx===1?C.claret:C.cream,x,1.47,z,0,{side:THREE.DoubleSide});flag.rotation.y=Math.PI/2}
}
function buildFacilities(){
 for(let b of facilities.boxes)box(b.w,b.h,b.d,b.color,b.x,b.y,b.z,{roughness:.6,metalness:.12});
 for(let f of facilities.surfaces){let arr=f.v.flatMap(v=>[v.x,v.y,v.z]),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();mesh(g,f.c,{side:THREE.DoubleSide,roughness:.35,metalness:.17,transparent:f.alpha!==1,opacity:f.alpha,depthWrite:f.alpha===1})}
 for(let l of facilities.lines)beam(l.a,l.b,l.r,l.c);
 for(let s of facilities.signs){let tex=new THREE.CanvasTexture(s.cv);tex.colorSpace=THREE.SRGBColorSpace;const material=new THREE.MeshBasicMaterial({map:tex,toneMapped:false,side:THREE.FrontSide});let m=new THREE.Mesh(new THREE.PlaneGeometry(s.width,s.height),material);m.position.copy(s.center);m.lookAt(s.center.clone().add(s.normal));scene.add(m)}
}
function setup3d(){try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;renderer.setClearColor(0x000000,0);scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.12,1200);camera.position.copy(mapPosition());camera.lookAt(target);ambientKey=new THREE.HemisphereLight(0xdbe8ff,0x293344,1.32);scene.add(ambientKey);directionalKey=new THREE.DirectionalLight(0xfff3d9,1.48);directionalKey.position.set(-85,150,52);scene.add(directionalKey);directionalFill=new THREE.DirectionalLight(0x90b6ff,.48);directionalFill.position.set(98,65,-81);scene.add(directionalFill);
buildPitch();concourse();stadiumFixtures();buildChairs();buildFacilities();resize();createMarkers();animate();pitchLoaded=true;return true}catch(e){console.error('3D render unavailable',e);renderer?.dispose();renderer=null;camera=null;scene=null;try{camera=new THREE.PerspectiveCamera(42,1,.12,1200);camera.position.copy(mapPosition());camera.lookAt(target);renderer=createSoftware({canvas,stage,getCamera:()=>camera,getTarget:()=>target,getMode:()=>mode,getSelected:()=>selectedBlock,getMarked:()=>chosenSeat,getExterior:()=>exterior,getBrighter:()=>brighter,allSeats,tiers,bowl,crests,facilities});resize();createMarkers();animate();document.querySelector('.tag span').textContent='3D SEAT PREVIEW · COMPATIBILITY';document.getElementById('app').dataset.renderer='compatibility';return true}catch(err){console.error('Compatibility renderer unavailable',err);renderer=null;camera=null;$('fallback').hidden=false;canvas.style.visibility='hidden';return false}}}
function animate(now=performance.now()){
 if(!renderer||!camera)return;frameId=requestAnimationFrame(animate);
 // Don't continuously redraw a static stadium. Prioritize DOM inputs over an expensive render loop.
 const key=[camera.position.x.toFixed(3),camera.position.y.toFixed(3),camera.position.z.toFixed(3),camera.quaternion.x.toFixed(5),camera.quaternion.y.toFixed(5),camera.quaternion.z.toFixed(5),camera.quaternion.w.toFixed(5),camera.fov,camera.aspect,stage.clientWidth,stage.clientHeight,mode,tierIndex,selectedBlock?.id,chosenSeat?.idx,exterior,brighter].join('|');
 if(lastSceneKey===key)return;
 if(renderer.isSoftware&&now-lastFrameAt<34)return;
 lastSceneKey=key;lastFrameAt=now;renderer.render(scene,camera);if(mode==='map')updateMarkers();updateSeatPin()
}
function closestSeat(x,y){if(!camera||!selectedBlock)return null;let rect=stage.getBoundingClientRect(),best=null,bestD=Infinity;for(let s of selectedBlock.seats){let p=s.pos.clone();p.y+=.42;p.addScaledVector(s.dir,-.1);p.project(camera);if(p.z<-1||p.z>1)continue;let cx=(p.x*.5+.5)*rect.width,cy=(-p.y*.5+.5)*rect.height,d=Math.hypot(cx-x,cy-y);if(d<bestD){bestD=d;best=s}}return bestD<(rect.width<600?23:19)?best:null}
function closestBlock(x,y){if(!camera||exterior)return null;let w=stage.clientWidth,h=stage.clientHeight,best,bestD=Infinity;for(const b of all.filter(x=>x.tier===tierIndex)){let p=b.center.clone().project(camera),px=(p.x*.5+.5)*w,py=(-p.y*.5+.5)*h,d=Math.hypot(px-x,py-y);if(d<bestD){bestD=d;best=b}}return bestD<(w<600?55:85)?best:null}
let pointer=null,lastHover=0;canvas.addEventListener('pointerdown',e=>{if(busy)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};canvas.setPointerCapture?.(e.pointerId);hover.classList.remove('show')});
function constrainedPosition(dx=0,dy=0,zoom=1){
 if(mode==='block'&&blockInward){
  const limit=Math.max(90,stage.clientWidth<850?95/(stage.clientWidth/stage.clientHeight):90);
  return blockOrbit({position:camera.position,target,inward:blockInward,dx,dy,zoom,maxRadius:limit});
 }
 let resetDistance=mapPosition().distanceTo(new THREE.Vector3(0,13,0));
 return mapOrbit({position:camera.position,target,dx,dy,zoom,minRadius:Math.max(225,resetDistance*.72),maxRadius:Math.max(500,resetDistance*1.6)});
}
function orbit(dx,dy){
 if(!camera||busy)return;
 if(mode==='seat'){seatYaw-=dx*.0045;seatPitch=clamp(seatPitch+dy*.004,-.85,.6);target.copy(camera.position).addScaledVector(seatForward(),60)}
 else camera.position.copy(constrainedPosition(dx,dy));
 updateCamera()
}
function rotateStep(){
 if(!camera||busy)return;
 if(mode==='block'&&blockInward){
  let v=camera.position.clone().sub(target),theta=Math.atan2(v.x,v.z),center=Math.atan2(blockInward.x,blockInward.z),offset=wrapAngle(theta-center);
  if(offset<=-BLOCK_SWEEP+.045)stepDirection=-1;
  if(offset>=BLOCK_SWEEP-.045)stepDirection=1;
  orbit(55*stepDirection,0)
 }else orbit(60,0)
}
canvas.addEventListener('pointermove',e=>{if(busy)return;if(pointer){let dx=e.clientX-pointer.lastX,dy=e.clientY-pointer.lastY;if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>5)pointer.moved=true;if(pointer.moved)orbit(dx,dy);pointer.lastX=e.clientX;pointer.lastY=e.clientY}else if(e.pointerType==='mouse'&&mode!=='seat'&&performance.now()-lastHover>65){lastHover=performance.now();let r=stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let s=mode==='block'?closestSeat(x,y):null,b=mode==='map'?closestBlock(x,y):null;if(s||b){hover.textContent=s?'Row '+s.row+' · Seat '+s.num+(s.booked?' · Booked':' · '+fprice(selectedBlock.price)):'Block '+b.id+' · '+fprice(b.price);hover.style.left=clamp(x,0,r.width-190)+'px';hover.style.top=y+'px';hover.classList.add('show')}else hover.classList.remove('show')}});
canvas.addEventListener('pointerup',e=>{if(!pointer)return;let p=pointer;pointer=null;if(p.moved||busy)return;let rect=stage.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;if(mode==='map'){let b=closestBlock(x,y);if(b)goBlock(b)}else if(mode==='block'){let s=closestSeat(x,y);if(s&&!s.booked){highlightSeat(s);$('row').value=String(s.row);seatOptions(s.num);toast('Row '+s.row+' · Seat '+s.num+' selected')}else if(s)toast('Already booked')}});canvas.addEventListener('pointercancel',()=>pointer=null);canvas.addEventListener('pointerleave',()=>hover.classList.remove('show'));
function zoom(mult){
 if(!camera||busy)return;
 if(mode==='seat'){camera.fov=clamp(camera.fov*mult,35,80);camera.updateProjectionMatrix()}
 else{camera.position.copy(constrainedPosition(0,0,mult));updateCamera()}
}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.07:.93)},{passive:false});
function setExterior(on){
 exterior=!!on;if(exteriorRoof)exteriorRoof.visible=exterior;
 $('roofToggle').setAttribute('aria-pressed',String(exterior));
 $('roofToggle').title=exterior?'Open seating map':'Show the roof exterior';
 markerLayer.style.visibility=mode==='map'&&!exterior?'visible':'hidden';
 if(mode==='map'){
  $('title').textContent=exterior?'The stadium.':'Choose your block.';
  $('subtitle').textContent=exterior?'Rotate the Bernabéu-inspired exterior or open the seating map.':'Explore the stadium, choose a section, and find your view.';
 }
}
$('roofToggle').onclick=()=>setExterior(!exterior);
function updateLighting(){
 $('lightToggle').setAttribute('aria-pressed',String(brighter));
 $('lightToggle').title=brighter?'Use balanced floodlights':'Increase stadium brightness';
 document.getElementById('app').dataset.lights=brighter?'bright':'match';
 if(renderer&&!renderer.isSoftware){
  renderer.toneMappingExposure=brighter?1.13:1.02;
  if(ambientKey)ambientKey.intensity=brighter?1.62:1.32;
  if(directionalKey)directionalKey.intensity=brighter?1.72:1.48;
  if(directionalFill)directionalFill.intensity=brighter?.65:.48;
  spotlights.forEach(l=>{l.intensity=brighter?600:480});
  lampGlows.forEach(g=>{g.material.opacity=brighter?.95:.81});
 }
}
$('lightToggle').onclick=()=>{brighter=!brighter;updateLighting();toast(brighter?'Brighter match lighting':'Balanced match lighting')};
// Seat editing is independent from camera animation. Until Apply is pressed, the
// current seat, displayed price and ticket remain unchanged.
function getPendingSeat(){
 if(!selectedBlock)return null;
 return selectedBlock.rows[Number($('editRow').value)-1]?.find(x=>x.num===Number($('editSeat').value))||null
}
function updateEditStatus(){
 const candidate=getPendingSeat(),button=$('applySeatChange');
 const same=candidate?.idx===chosenSeat?.idx;
 button.disabled=!candidate||candidate.booked||same;
 $('editAvailable').textContent=!candidate?'No available seats':candidate.booked?'Unavailable':same?'Current seat':'Available · '+fprice(selectedBlock.price)
}
function fillEditSeats(preferred){
 const row=selectedBlock?.rows[Number($('editRow').value)-1]||[];
 $('editSeat').innerHTML=row.map(s=>'<option value="'+s.num+'" '+(s.booked?'disabled':'')+'>'+s.num+(s.booked?' · Booked':s.idx===chosenSeat?.idx?' · Current':'')+'</option>').join('');
 const seat=row.find(s=>s.num===preferred&&!s.booked)||row.find(s=>!s.booked&&s.idx!==chosenSeat?.idx)||row.find(s=>!s.booked);
 if(seat)$('editSeat').value=String(seat.num);else $('editSeat').selectedIndex=-1;
 updateEditStatus()
}
function openSeatEditor(){
 if(mode!=='seat'||!chosenSeat||!selectedBlock)return;
 $('editRow').innerHTML=selectedBlock.rows.map((r,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join('');
 $('editRow').value=String(chosenSeat.row);
 fillEditSeats(chosenSeat.num);
 $('seatForm').hidden=true;$('seatEditForm').hidden=false;
 $('changeSeat').setAttribute('aria-expanded','true');
 $('editRow').focus()
}
function closeSeatEditor(){
 $('seatEditForm').hidden=true;$('seatForm').hidden=mode!=='seat';
 $('changeSeat').setAttribute('aria-expanded','false')
}
$('editRow').onchange=()=>fillEditSeats(undefined);
$('editSeat').onchange=updateEditStatus;
$('applySeatChange').onclick=()=>{const seat=getPendingSeat();if(!seat||seat.booked||seat.idx===chosenSeat?.idx)return;goSeat(seat)};
$('viewBlock').onclick=()=>{closeSeatEditor();goBlock(selectedBlock)};
$('cancelSeatChange').onclick=()=>{closeSeatEditor();$('changeSeat').focus()};
$('zoomIn').onclick=()=>zoom(.85);$('zoomOut').onclick=()=>zoom(1.17);$('rotate').onclick=rotateStep;$('reset').onclick=goMap;$('tier').onchange=()=>{tierIndex=Number($('tier').value);blockOptions();createMarkers()};$('block').onchange=()=>{const b=byId.get(Number($('block').value));if(b){markerLayer.querySelectorAll('button').forEach(x=>x.classList.toggle('active',Number(x.dataset.block)===b.id))}};$('selectBlock').onclick=()=>goBlock(byId.get(Number($('block').value)));$('row').onchange=()=>seatOptions();$('seat').onchange=()=>{let s=selectedFromInputs();if(s)highlightSeat(s)};$('previewSeat').onclick=()=>goSeat(selectedFromInputs());$('changeSeat').onclick=openSeatEditor;
$('info').onclick=()=>$('about').hidden=false;document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{$('about').hidden=true;$('ticketModal').hidden=true});
$('reserve').onclick=()=>{if(!chosenSeat)return;$('ticketDetails').innerHTML='<b>Block '+selectedBlock.id+'</b> · '+tiers[selectedBlock.tier].name+'<br>Row '+chosenSeat.row+' &nbsp; · &nbsp; Seat '+chosenSeat.num+'<br>Illustrative price: '+fprice(selectedBlock.price)+'<br><small>Concept ticket. No event reservation.</small>';$('ticketModal').hidden=false};
$('downloadTicket').onclick=()=>{if(!chosenSeat)return;let cv=document.createElement('canvas');cv.width=1000;cv.height=560;let g=cv.getContext('2d');g.fillStyle='#0b1d38';g.fillRect(0,0,1000,560);g.fillStyle='#e9bb71';g.fillRect(0,0,1000,9);g.fillStyle='#fff';g.font='bold 36px Arial';g.fillText('EL CLÁSICO',48,75);g.drawImage(crests.barca,54,103,110,110);g.drawImage(crests.madrid,836,103,110,110);g.textAlign='center';g.font='bold 34px Arial';g.fillText('FC BARCELONA  VS  REAL MADRID',500,170);g.strokeStyle='#7189aa';g.setLineDash([10,9]);g.beginPath();g.moveTo(48,246);g.lineTo(952,246);g.stroke();g.setLineDash([]);g.textAlign='left';g.fillStyle='#eeb776';g.font='bold 46px Arial';g.fillText('BLOCK '+selectedBlock.id,48,325);g.fillStyle='#fff';g.font='bold 30px Arial';g.fillText('ROW '+chosenSeat.row+'   ·   SEAT '+chosenSeat.num,48,386);g.font='21px Arial';g.fillText(tiers[selectedBlock.tier].name+'  ·  '+selectedBlock.stand,48,424);g.fillStyle='#ffcb8b';g.font='bold 23px Arial';g.fillText('DEMO ONLY — NOT VALID FOR ENTRY',48,514);let a=document.createElement('a');a.download='El-Clasico-demo-block-'+selectedBlock.id+'-row-'+chosenSeat.row+'-seat-'+chosenSeat.num+'.png';cv.toBlob(blob=>{if(!blob){toast('Could not render ticket.');return}let url=URL.createObjectURL(blob);a.href=url;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);let img=$('ticketImage');img.src=cv.toDataURL('image/png');img.hidden=false;toast('Demo ticket prepared. You can also save the image.')},'image/png')};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('seatEditForm').hidden){closeSeatEditor();$('changeSeat').focus();return}$('about').hidden=$('ticketModal').hidden=true;if(mode==='seat')goBlock(selectedBlock);else if(mode==='block')goMap()}if(document.activeElement===canvas&&e.key.startsWith('Arrow')){e.preventDefault();orbit(e.key==='ArrowLeft'?-35:e.key==='ArrowRight'?35:0,e.key==='ArrowUp'?-22:e.key==='ArrowDown'?22:0)}});
window.addEventListener('resize',()=>{resize();if(mode==='map'&&!busy&&camera){camera.position.copy(mapPosition());updateCamera()}});
blockOptions();displayMode('map');requestAnimationFrame(()=>{const ok=setup3d();updateLighting();$('loading').hidden=true;if(!ok)toast('3D is unavailable in this browser; seat selectors remain available.')});
window.__clasico={get summary(){return {blocks:all.length,seats:allSeats.length,mode,selectedBlock:selectedBlock?.id,seat:chosenSeat?.num,row:chosenSeat?.row,webgl:!!renderer&&!renderer.isSoftware}},selectBlock:id=>goBlock(byId.get(id)),selectSeat:(r,n)=>{let s=selectedBlock?.rows[r-1]?.find(x=>x.num===n);if(s&&!s.booked)goSeat(s)},getBlocks:()=>all.map(b=>({id:b.id,tier:b.tier,rows:b.rows.length,available:b.seats.filter(s=>!s.booked).length}))};
