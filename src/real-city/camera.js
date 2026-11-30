import { containsPoint } from './diagnostics.js';
/** Display collision only; this ground truth never changes robot memory or decisions. */
export function cameraPointClear(geometry,p,margin=.22){if(p.y<.18)return false;return !geometry.buildings.some(b=>p.y<b.displayHeightMeters+.1&&[[0,0],[margin,0],[-margin,0],[0,margin],[0,-margin],[margin,margin],[margin,-margin],[-margin,margin],[-margin,-margin]].some(([dx,dz])=>containsPoint(b.geometry,p.x+dx,-p.z-dz)));}
export function safeFollowPose(environment,geometry,agent,mode='follow'){
 const s=environment.grid.cellSizeMeters,x=(agent.position.x+.5)*s,z=-environment.urban.heightMeters+(agent.position.y+.5)*s,h=agent.heading||0,height=mode==='street'?Math.max(.85,environment.urban.robot.height+.25):2.1;
 const target={x:x+Math.cos(h)*1.1,y:Math.max(.45,environment.urban.robot.height*.7),z:z+Math.sin(h)*1.1};
 const anchor={x,y:height,z};
 for(const turn of [0,.6,-.6,1.2,-1.2,Math.PI]){const yaw=h+turn;for(const distance of mode==='street'?[.15]:[3.2,2,1,.35]){const p={x:x-Math.cos(yaw)*distance,y:height,z:z-Math.sin(yaw)*distance};const clear=cameraSegmentClear(geometry,anchor,p);if(clear)return {position:p,target,heightMeters:height};}}
 // Over the actual robot center is inside its validated pedestrian footprint.
 return {position:anchor,target,heightMeters:height};
}
const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
export function cameraSegmentClear(geometry,from,to,margin=.22){
 if(!cameraPointClear(geometry,to,margin)||!cameraPointClear(geometry,from,margin))return false;
 for(const building of geometry.buildings){if(Math.min(from.y,to.y)>building.displayHeightMeters+.1)continue;for(const [dx,dz]of [[0,0],[margin,margin],[margin,-margin],[-margin,margin],[-margin,-margin]]){const ax=from.x+dx,ay=-from.z-dz,bx=to.x+dx,by=-to.z-dz;
 for(const rings of (building.geometry.type==='Polygon'?[building.geometry.coordinates]:building.geometry.coordinates))for(const ring of rings)for(let n=1;n<ring.length;n++){const p=ring[n-1],q=ring[n],rx=bx-ax,ry=by-ay,sx=q[0]-p[0],sy=q[1]-p[1],d=cross(rx,ry,sx,sy);if(Math.abs(d)<1e-10)continue;const t=cross(p[0]-ax,p[1]-ay,sx,sy)/d,u=cross(p[0]-ax,p[1]-ay,rx,ry)/d;if(t>=0&&t<=1&&u>=0&&u<=1)return false;}}
 }return true;
}
