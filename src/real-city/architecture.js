import { polygons } from './geometry.js';
import { containsPoint } from './diagnostics.js';
/** All additions are procedural display details; source footprint/roof vertices are never changed. */
export function facadeLayout(building){
 const h=building.displayHeightMeters,ground=Math.min(4,h*.4),floors=Math.max(1,Math.round((h-ground)/3.15)),pitch=(h-ground)/floors,faces=[];
 for(const rings of polygons(building.geometry))for(const ring of rings)for(let n=1;n<ring.length;n++){const a=ring[n-1],b=ring[n],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<1.8)continue;const dx=(b[0]-a[0])/length,dy=(b[1]-a[1])/length;let nx=dy,ny=-dx;if(containsPoint(building.geometry,(a[0]+b[0])/2+nx*.1,(a[1]+b[1])/2+ny*.1)){nx=-nx;ny=-ny;}faces.push({a,b,length,dx,dy,nx,ny,angle:Math.atan2(dy,dx),bays:Math.max(1,Math.floor(length/2.9))});}
 return {height:h,ground,floors,pitch,faces,procedural:true};
}
export function addArchitecturalDetails(view){
 const T=view.three,m=view.materials,glass=[],frames=[],bands=[],doors=[],storefronts=[],parapets=[],shadow=[];
 const record=(face,t,y,width,height,depth=.012)=>({x:face.a[0]+face.dx*t+face.nx*.006,z:-(face.a[1]+face.dy*t+face.ny*.006),y,angle:face.angle,width,height,depth});
 for(const b of view.geometry.buildings){const layout=facadeLayout(b);for(const face of layout.faces){const center=face.length/2;
  parapets.push(record(face,center,layout.height-.2,face.length,.4,.12));
  for(let floor=0;floor<layout.floors;floor++){const y=layout.ground+floor*layout.pitch;
   bands.push(record(face,center,y,face.length,.085,.025));
   for(let bay=0;bay<face.bays;bay++){const t=(bay+.5)*face.length/face.bays,width=Math.min(1.25,face.length/face.bays*.45),height=Math.min(1.8,layout.pitch*.57);glass.push(record(face,t,y+layout.pitch*.49,width,height));frames.push(record(face,t,y+layout.pitch*.49,width+.14,height+.14,.008));}
  }
  shadow.push(record(face,center,.08,face.length,.16,.04));
 }
 const access=view.getEnvironment().urban.accessPoints.find(p=>p.buildingId===b.id);if(access){const p=access.edgeLocalMeters;const face=layout.faces.reduce((best,f)=>{const t=Math.max(0,Math.min(f.length,(p[0]-f.a[0])*f.dx+(p[1]-f.a[1])*f.dy)),d=Math.hypot(p[0]-f.a[0]-f.dx*t,p[1]-f.a[1]-f.dy*t);return !best||d<best.d?{f,t,d}:best;},null);if(face){doors.push(record(face.f,face.t,1.15,1.0,2.3));
  // A small demonstrative shopfront is a visual hypothesis on long prewar facades, never a land-use classification.
  if(face.f.length>12&&Number(b.properties.CONSTRUCTION_YEAR)<1940){const t=face.t>face.f.length/2?2.2:face.f.length-2.2;storefronts.push(record(face.f,t,1.5,2.7,2.6));}
 }}
 }
 const batch=(items,material,name)=>{const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material,items.length),dummy=new T.Object3D();items.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.y=p.angle;dummy.scale.set(p.width,p.height,p.depth);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.userData.detail=name;mesh.castShadow=false;mesh.receiveShadow=true;view.static.add(mesh);return mesh;};
 // Frame boxes remain a little farther inside the wall than glass; source outlines stay fixed.
 batch(frames,m.trim,'procedural-window-reveals');batch(glass,m.window,'procedural-window-rhythm');batch(bands,m.trim,'procedural-floor-bands');batch(parapets,m.trim,'procedural-roof-parapets');batch(doors,m.window,'inferred-entry-doors');batch(storefronts,m.window,'hypothetical-storefronts');batch(shadow,m.contact,'subtle-contact-band');
 view.architecturalStats={windows:glass.length,doors:doors.length,storefronts:storefronts.length,sourceBuildingCount:view.geometry.buildings.length,status:'Procedural materials/details; storefronts are visual hypotheses, not surveyed commercial use.'};
}
