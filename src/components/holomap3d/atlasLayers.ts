import * as THREE from 'three';
import { GALACTIC_CARTOGRAPHY as chart, type GalacticCartographySnapshot } from '../../engine/galaxyTerritories';
import { CORE_CENTER_X, CORE_CENTER_Y, MAP_WIDTH, MAP_HEIGHT } from '../../engine/galaxyMapViewport';
import { getReachabilityColors, SMUGGLING_CORRIDORS } from '../../engine/atlasPresentation';
import type { ProjectedPlanet3D } from '../../engine/holomap3dUtils';
import type { CharacterState } from '../../engine/types';

export type AtlasLayer = 'territories' | 'grid' | 'hyperlanes' | 'smuggling' | 'frontlines' | 'labels';
export type AtlasLayers = Record<AtlasLayer, boolean>;
export const DEFAULT_ATLAS_LAYERS: AtlasLayers = {territories:true,grid:true,hyperlanes:true,smuggling:true,frontlines:true,labels:true};
const SCALE = .024;
export const mapPosition = (x:number,y:number,height:number) => new THREE.Vector3((x-CORE_CENTER_X)*SCALE,height,(y-CORE_CENTER_Y)*SCALE);

type AtlasLabel = {name:string; position:THREE.Vector3; color:string; layer:AtlasLayer; id?:string; kind?:'lane'|'front'};
export type AtlasChart = {group: THREE.Group; layers: Record<Exclude<AtlasLayer,'labels'>,THREE.Group>; labels:AtlasLabel[]};

/** Rasterize the very same cartography geometry used by the 2D SVG onto the 3D deck. */
function chartPlane(draw:(ctx:CanvasRenderingContext2D)=>void, height:number) {
 const canvas=document.createElement('canvas');canvas.width=MAP_WIDTH*2;canvas.height=MAP_HEIGHT*2;
 const ctx=canvas.getContext('2d')!;
 ctx.scale(2,2);draw(ctx);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(MAP_WIDTH*SCALE,MAP_HEIGHT*SCALE),
   new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
 plane.rotation.x=-Math.PI/2;plane.position.copy(mapPosition(MAP_WIDTH/2,MAP_HEIGHT/2,height));
 return plane;
}
function line(points:THREE.Vector3[],color:string,opacity=.8,dashed=false) {
 const geo=new THREE.BufferGeometry().setFromPoints(points);
 const common={color,opacity,transparent:true,depthWrite:false,toneMapped:false};
 const obj=new THREE.Line(geo,dashed?new THREE.LineDashedMaterial({...common,dashSize:.16,gapSize:.10}):new THREE.LineBasicMaterial(common));
 if(dashed)obj.computeLineDistances();
 return obj;
}
export function routeArc(a:ProjectedPlanet3D,b:ProjectedPlanet3D,lift=.45) {
 const start=new THREE.Vector3(a.x,a.y,a.z), end=new THREE.Vector3(b.x,b.y,b.z);
 const mid=start.clone().lerp(end,.5);mid.y+=lift;
 return new THREE.QuadraticBezierCurve3(start,mid,end).getPoints(16);
}
export function buildAtlasChart(snapshot:GalacticCartographySnapshot, worlds:Map<string,ProjectedPlanet3D>,state:CharacterState):AtlasChart {
 const group=new THREE.Group();
 const layers={territories:new THREE.Group(),grid:new THREE.Group(),hyperlanes:new THREE.Group(),smuggling:new THREE.Group(),frontlines:new THREE.Group()};
 group.add(...Object.values(layers));
 const labels:AtlasLabel[]=[];
 layers.grid.add(chartPlane(ctx=>{
   const {left,right,top,bottom,columns,rows}=chart.grid;
   ctx.strokeStyle='#35536e';ctx.lineWidth=.7;ctx.globalAlpha=.75;
   for(let i=0;i<=columns.length;i++){const x=left+(right-left)*i/columns.length;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();}
   for(let i=0;i<=rows;i++){const y=top+(bottom-top)*i/rows;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();}
   ctx.globalAlpha=1;ctx.font='10px monospace';ctx.textAlign='center';ctx.fillStyle='#b0c7da';
   columns.forEach((c,i)=>ctx.fillText(c,left+(right-left)*(i+.5)/columns.length,top-6));
   for(let i=0;i<rows;i++)ctx.fillText(String(i+1),left-12,top+(bottom-top)*(i+.6)/rows);
   for(const r of chart.galacticRings){ctx.beginPath();ctx.ellipse(chart.grid.coreCenterX,chart.grid.coreCenterY,r.rx,r.ry,0,0,Math.PI*2);ctx.strokeStyle=r.stroke;ctx.lineWidth=1.8;ctx.stroke();}
   ctx.strokeStyle='#bd7a8a';ctx.setLineDash([6,6]);ctx.stroke(new Path2D(chart.unknownRegionsBarrier));ctx.setLineDash([]);
 },.75));
 for(const r of chart.galacticRings)labels.push({name:r.label,position:mapPosition(chart.grid.coreCenterX,chart.grid.coreCenterY+r.labelOffsetY,.85),color:'#789ab7',layer:'grid'});
 labels.push({name:'UNKNOWN REGIONS',position:mapPosition(108,62,.85),color:'#c18b99',layer:'grid'},{name:'WILD SPACE',position:mapPosition(900,508,.85),color:'#789ab7',layer:'grid'});
 layers.territories.add(chartPlane(ctx=>{
   for(const t of snapshot.territories) {
     const path=new Path2D(t.pathD);
     ctx.fillStyle=t.fillColor;ctx.globalAlpha=t.kind==='enclave'?.24:.16;ctx.fill(path);
     ctx.strokeStyle=t.strokeColor;ctx.globalAlpha=.8;ctx.lineWidth=1.8;ctx.setLineDash(t.kind==='enclave'?[5,3]:[]);ctx.stroke(path);
   }
 },.79));
 for(const t of snapshot.territories)if(t.isPrimaryLabel)labels.push({name:t.shortName,position:mapPosition(t.labelX,t.labelY,.88),color:t.labelColor,layer:'territories'});
 for(const [aId,bId] of chart.regionalSpurs){const a=worlds.get(aId),b=worlds.get(bId);if(a&&b)layers.hyperlanes.add(line([new THREE.Vector3(a.x,a.y,a.z),new THREE.Vector3(b.x,b.y,b.z)],'#6087ac',.38));}
 for(const lane of chart.namedHyperlanes){
   const pts=lane.planets.map(id=>worlds.get(id)).filter((p):p is ProjectedPlanet3D=>!!p);
   for(let i=1;i<pts.length;i++)layers.hyperlanes.add(line(routeArc(pts[i-1],pts[i]),lane.color,.84));
   if(pts.length>1){const i=Math.floor((pts.length-1)/2),p=routeArc(pts[i],pts[i+1]);labels.push({name:lane.shortName,position:p[8],color:lane.color,layer:'hyperlanes',id:lane.id,kind:'lane'});}
 }
 for(const lane of SMUGGLING_CORRIDORS){
   const a=worlds.get(lane.from),b=worlds.get(lane.to);if(!a||!b)continue;
   const tier=state.underworldNetwork?.routes?.[lane.id]?.controlTier??'outsider';
   const color=tier==='monopoly'?'#FDE68A':tier==='dominant'?'#4EBA87':tier==='contested'?'#E0A43E':tier==='foothold'?'#38BDF8':'#E07A3E';
   const pts=routeArc(a,b,1.0);layers.smuggling.add(line(pts,color,tier==='outsider'?.48:.88,tier!=='monopoly'&&tier!=='dominant'));
   labels.push({name:lane.label,position:pts[8],color,layer:'smuggling'});
 }
 for(const f of snapshot.frontLines){
   const col=f.intensity==='skirmish'?'#FBBF24':'#F87171';
   const a=mapPosition(f.x1,f.y1,1.02),b=mapPosition(f.x2,f.y2,1.02);
   layers.frontlines.add(line([a,b],col,.95,true));
   const mid=mapPosition(f.midX,f.midY,1.2);
   const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.12),new THREE.MeshBasicMaterial({color:col,toneMapped:false}));marker.position.copy(mid);layers.frontlines.add(marker);
   labels.push({name:f.label,position:mid,color:col,layer:'frontlines',kind:'front',id:f.id});
 }
 return {group,layers,labels};
}
export function buildTravelArc(a:ProjectedPlanet3D,b:ProjectedPlanet3D) {
 return line(routeArc(a,b,1.1),getReachabilityColors(b.status).arcStroke,.98,true);
}
