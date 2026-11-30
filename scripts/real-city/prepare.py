"""Offline bounded architectural/semantic preparation. No source geometry is invented.
A 1m raster and a 0.5m evaluation are compared. All non-surveyed crossings/entrances are labeled inferred.
"""
import argparse, datetime, hashlib, json, math, pathlib, time
import numpy as np
import shapely
from shapely.geometry import shape, mapping, Polygon, Point, LineString, box
from shapely.ops import transform, unary_union, nearest_points
from pyproj import Transformer
ROOT=pathlib.Path(__file__).resolve().parents[2]/'data/real-city'
p=argparse.ArgumentParser();p.add_argument('--boundary',help='Optional GeoJSON Polygon in EPSG:4326');p.add_argument('--cell-size',type=float,default=1.0);p.add_argument('--output',type=pathlib.Path,default=ROOT);args=p.parse_args()
if args.cell_size not in [0.5,1.0,2.0]:p.error('Supported cell sizes: 0.5, 1, 2 meters')
manifest=json.loads((ROOT/'source/manifest.json').read_text())
forward=Transformer.from_crs(4326,32618,always_xy=True);inverse=Transformer.from_crs(32618,4326,always_xy=True)
raw={name:json.loads((ROOT/'source'/f'{name}.geojson').read_text())['features'] for name in ['buildings','sidewalks','roadbeds','streets','trees']}
for record in manifest['records']:
 assert hashlib.sha256((ROOT/'source'/f"{record['name']}.geojson").read_bytes()).hexdigest()==record['sha256']
roads={name:unary_union([shape(f['geometry']) for f in raw['streets'] if f['properties']['full_street_name']==name]) for name in ['BROADWAY','AMSTERDAM AVE','W  114 ST','CATHEDRAL PKWY']}
# Broadway has two carriageway intersections; centroid gives their documented centerline midpoint.
corners=[roads[a].intersection(roads[b]).centroid for a,b in [('BROADWAY','CATHEDRAL PKWY'),('AMSTERDAM AVE','CATHEDRAL PKWY'),('AMSTERDAM AVE','W  114 ST'),('BROADWAY','W  114 ST')]]
if any(c.is_empty for c in corners):raise ValueError('Boundary streets did not intersect; inspect source names/geometry.')
boundary_ll=shape(json.loads(pathlib.Path(args.boundary).read_text()).get('geometry',json.loads(pathlib.Path(args.boundary).read_text()))) if args.boundary else Polygon([(c.x,c.y) for c in corners])
boundary_abs=transform(forward.transform,boundary_ll);minx,miny,maxx,maxy=boundary_abs.bounds;origin=[math.floor(minx),math.floor(miny)]
def local(geom):return transform(lambda x,y,z=None:(x-origin[0],y-origin[1]),transform(forward.transform,geom))
boundary=local(boundary_ll);widthM=math.ceil(maxx-origin[0]);heightM=math.ceil(maxy-origin[1]);repairs=[]
def extract(name):
 out=[]
 for f in raw[name]:
  g=local(shape(f['geometry']))
  if not g.is_valid: g=shapely.make_valid(g);repairs.append([name,f.get('id',f['properties'].get('source_id'))])
  g=g.intersection(boundary)
  if g.is_empty or g.area<.05:continue
  if g.geom_type=='GeometryCollection':g=unary_union([p for p in g.geoms if p.geom_type in ['Polygon','MultiPolygon']])
  if g.geom_type not in ['Polygon','MultiPolygon']:continue
  properties=f['properties'];id=str(properties.get('DOITT_ID') or properties.get('source_id') or f.get('id'))
  out.append({'id':name+'-'+id,'geometry':mapping(g),'properties':properties})
 return out
buildings=extract('buildings');sidewalks=extract('sidewalks');roadbeds=extract('roadbeds')
trees=[]
for f in raw['trees']:
 point=local(shape(f['geometry']))
 if boundary.covers(point):
  dbh=float(f['properties'].get('tree_dbh') or 0);radius=max(.12,dbh*.0254/2)
  trees.append({'id':'tree-'+str(f['properties']['tree_id']),'positionLocalMeters':[point.x,point.y],'trunkRadiusMeters':radius,'properties':f['properties'],'status':'2015 census location; current presence/height/canopy unverified; canopy is procedural.'})
treeUnion=unary_union([Point(*t['positionLocalMeters']).buffer(t['trunkRadiusMeters']) for t in trees])
buildUnion=unary_union([shape(f['geometry']) for f in buildings]);sideUnion=unary_union([shape(f['geometry']) for f in sidewalks]).difference(unary_union([buildUnion,treeUnion]));roadUnion=unary_union([shape(f['geometry']) for f in roadbeds]).difference(buildUnion)
for f in buildings:
 props=f['properties'];roof=props.get('HEIGHT_ROOF');ground=props.get('GROUND_ELEVATION')
 f['roofHeightMeters']=float(roof)*.3048 if roof is not None and float(roof)>0 else None
 f['displayHeightMeters']=f['roofHeightMeters'] if f['roofHeightMeters'] is not None else 6.0
 f['heightStatus']='source roof attribute, feet converted to meters' if f['roofHeightMeters'] is not None else 'missing source height; 6m DISPLAY estimate, not measured'
 f['groundElevationMeters']=float(ground)*.3048 if ground is not None else None
 f['facadeStatus']='Procedural visual approximation; construction-year-informed palette, not surveyed facade.'
# Candidate crossings are explicitly hypothetical. Actual pedestrian baseline does NOT enable them.
parts=list(sideUnion.geoms) if hasattr(sideUnion,'geoms') else [sideUnion];crossings=[];seen=set()
for fa in raw['streets']:
 ga=local(shape(fa['geometry']))
 if not ga.intersects(boundary):continue
 for fb in raw['streets']:
  if fa['properties']['physicalid']>=fb['properties']['physicalid']:continue
  if fa['properties']['full_street_name']==fb['properties']['full_street_name']:continue
  inter=ga.intersection(local(shape(fb['geometry'])))
  points=list(inter.geoms) if inter.geom_type=='MultiPoint' else [inter] if inter.geom_type=='Point' else []
  for pt in points:
   if not boundary.covers(pt):continue
   near=sorted([g for g in parts if g.distance(pt)<22],key=lambda g:g.distance(pt))[:4]
   for i,a in enumerate(near):
    for b in near[i+1:]:
     pa=nearest_points(a,pt)[0];pb=nearest_points(b,pt)[0];line=LineString([pa,pb]);key=tuple(sorted([(round(pa.x),round(pa.y)),(round(pb.x),round(pb.y))]))
     if key in seen or not 4<line.length<28:continue
     surface=line.buffer(1.75,cap_style='square').intersection(boundary)
     if surface.intersection(buildUnion).area>.01 or line.intersection(roadUnion).length<2:continue
     seen.add(key);crossings.append({'id':f'inferred-crossing-{len(crossings)+1}','geometry':mapping(surface),'inferred':True,'baselineEnabled':False,'assumption':'Hypothetical accessible crossing connector derived from street intersections and sidewalk edges; no surveyed crossing/ramp or signal data.'})
crossUnion=unary_union([shape(f['geometry']) for f in crossings]);freeSpace=boundary.difference(unary_union([buildUnion,treeUnion]))
withCross=unary_union([sideUnion,crossUnion]).difference(unary_union([buildUnion,treeUnion]))

def raster(size,export=False):
 t=time.perf_counter();w=math.ceil(widthM/size);h=math.ceil(heightM/size)
 xs=(np.tile(np.arange(w),h)+.5)*size;ys=h*size-(np.repeat(np.arange(h),w)+.5)*size;points=shapely.points(xs,ys)
 inside=shapely.covers(boundary,points);building=shapely.intersects(buildUnion,shapely.box(xs-size/2,ys-size/2,xs+size/2,ys+size/2))
 sidewalk=shapely.covers(sideUnion,points);roadway=shapely.covers(roadUnion,points);cross=shapely.covers(crossUnion,points)
 # Exact center clearance plus capsule-swept cardinal edges for a circumscribed robot footprint.
 clearance=np.where(sidewalk,shapely.distance(points,sideUnion.boundary),-1)
 freeClear=np.where(shapely.covers(freeSpace,points),shapely.distance(points,freeSpace.boundary),-1)
 freeClear=np.floor(np.maximum(-1,freeClear)*100)/100
 crossClear=np.where(shapely.covers(withCross,points),shapely.distance(points,withCross.boundary),-1)
 clearance=np.floor(np.maximum(-1,clearance)*100)/100;crossClear=np.floor(np.maximum(-1,crossClear)*100)/100
 radius=math.hypot(.6,.8)/2+.15
 nav=inside&~building&(clearance>=radius);optional=inside&~building&(crossClear>=radius)
 def components(mask):
  available=set(np.flatnonzero(mask).tolist());out=[]
  while available:
   first=next(iter(available));available.remove(first);q=[first]
   for index in q:
    for nxt in [index-1 if index%w else -1,index+1 if index%w<w-1 else -1,index-w,index+w]:
     if nxt in available:available.remove(nxt);q.append(nxt)
   out.append(q)
  return sorted(out,key=len,reverse=True)
 edges={}
 for key,dx,dy in [('east',size,0),('south',0,-size)]:
  segments=shapely.linestrings(np.stack([np.stack([xs,ys],axis=1),np.stack([xs+dx,ys+dy],axis=1)],axis=1))
  edges['free-'+key]=np.floor(np.where(shapely.covers(freeSpace,segments),shapely.distance(segments,freeSpace.boundary),-1)*100)/100
  edges[key]=np.floor(np.where(shapely.covers(sideUnion,segments),shapely.distance(segments,sideUnion.boundary),-1)*100)/100
  edges['cross-'+key]=np.floor(np.where(shapely.covers(withCross,segments),shapely.distance(segments,withCross.boundary),-1)*100)/100
 # Components must use the same swept-edge constraints as runtime.
 def linked_components(mask,prefix=''):
  available=set(np.flatnonzero(mask).tolist());out=[]
  while available:
   first=next(iter(available));available.remove(first);q=[first]
   for index in q:
    for nxt,clear in [(index+1,edges[prefix+'east'][index]),(index-1,edges[prefix+'east'][index-1] if index%w else -1),(index+w,edges[prefix+'south'][index]),(index-w,edges[prefix+'south'][index-w] if index>=w else -1)]:
     if nxt in available and clear>=radius:available.remove(nxt);q.append(nxt)
   out.append(q)
  return sorted(out,key=len,reverse=True)
 comps=linked_components(nav);extra=linked_components(optional,'cross-')
 report={'cellSizeMeters':size,'width':w,'height':h,'cells':w*h,'pedestrianCells':int(nav.sum()),'components':len(comps),'largestComponent':len(comps[0]) if comps else 0,'withInferredCrossingsLargestComponent':len(extra[0]) if extra else 0,'estimatedMemoryBytesPerAgentLowerBound':w*h*24,'preparationSeconds':time.perf_counter()-t,'fitsExisting512CellDimensionLimit':max(w,h)<=512}
 if not export:return report
 classes=np.full(w*h,'unverified',dtype=object);classes[roadway]='roadway';classes[sidewalk]='sidewalk';classes[cross&~sidewalk]='crossing';classes[shapely.covers(treeUnion,points)]='obstacle';classes[building]='building';classes[~inside]='unverified'
 # A source-backed facade access CANDIDATE, explicitly inferred, nearest safe pedestrian cell per building.
 access=[];validIndices=np.flatnonzero(nav);safePoints=points[validIndices]
 for f in buildings:
  g=shape(f['geometry']);distances=shapely.distance(safePoints,g)
  if len(distances)==0:continue
  n=int(np.argmin(distances));index=int(validIndices[n]);distance=float(distances[n])
  if distance>4.5:continue
  edge=nearest_points(g,safePoints[n])[0];buildingX=max(0,min(w-1,int(edge.x/size)));buildingY=max(0,min(h-1,int((h*size-edge.y)/size)));buildingCell=buildingY*w+buildingX
  # Preserve unique doorsteps across source building parts.
  if any(a['index']==index for a in access):continue
  access.append({'id':'entrance-'+f['id'],'buildingId':f['id'],'index':index,'buildingIndex':buildingCell,'position':{'x':index%w,'y':index//w},'buildingPosition':{'x':buildingX,'y':buildingY},'edgeLocalMeters':[round(edge.x,3),round(edge.y,3)],'distanceToFootprintMeters':round(distance,3),'inferred':True,'status':'Candidate adjacent sidewalk access; not a surveyed entrance, gate or door.'})
 static=classes.tolist();total=w*h
 layers={'static':static,'dynamic':[None]*total,'semantic':[None]*total,'overlays':[None]*total}
 largest=set(comps[0]);eligible=[a for a in access if a['index'] in largest]
 # Prefer the connected pedestrian component with the most candidate building access points.
 ranked=sorted(comps,key=lambda c:sum(a['index'] in set(c) for a in access),reverse=True)
 if ranked:largest=set(ranked[0]);eligible=[a for a in access if a['index'] in largest]
 depot=eligible[0]['index'] if eligible else next(iter(largest));layers['semantic'][depot]='depot'
 for index in sorted(largest)[:2]:layers['dynamic'][index]='robot'
 env={'schemaVersion':1,'name':'Morningside Heights · source geometry','grid':{'width':w,'height':h,'cellSizeMeters':size},'rules':{'parkCost':2,'constructionMode':'blocked','constructionCost':6,'crowdWeight':2},'source':{'kind':'gis','description':'Bounded official NYC footprints/height attributes and planimetric sidewalks/roadbeds. Inferred entrances/crossings and procedural facade visuals are labeled; flat ground display, no surveyed terrain model.','crs':'EPSG:32618','bounds':[origin[0],origin[1],origin[0]+w*size,origin[1]+h*size],'dataId':datasetId,'attribution':'NYC OTI / NYC Open Data; source terms and processing manifest in data/real-city/manifest.json'},'layers':layers,'simulation':{'activeArea':{'id':'real-neighborhood','name':'Morningside Heights','x':0,'y':0,'width':w,'height':h},'agentMode':'explorer-courier','taskBudget':4},'urban':{'version':1,'navigationVersion':2,'buildingInventory':[{'id':f['id'],'name':f['properties'].get('NAME')} for f in buildings],'datasetId':datasetId,'cellSizeMeters':size,'originUTM':origin,'heightMeters':h*size,'boundaryLonLat':mapping(boundary_ll),'boundaryLocal':mapping(boundary),'navigationMask':nav.tolist(),'freeClearanceMeters':freeClear.tolist(),'clearanceMeters':clearance.tolist(),'crossingClearanceMeters':crossClear.tolist(),'crossingsEnabled':False,'edgeClearance':{key:values.tolist() for key,values in edges.items()},'accessPoints':access,'robot':{'width':.6,'length':.8,'height':.55,'speedMps':1.2,'explorerSpeedMps':1.0,'minimumClearance':.15,'cargoCapacity':5},'designMask':{},'hypotheticalEdits':[],'groundModel':'Flat local display plane; verified building-base elevations retained as attributes, not a reconstructed DTM.'}}
 return env,report,{'candidates':len(access),'inLargestSelectedComponent':len(eligible)}
datasetId='morningside-'+hashlib.sha256(json.dumps([mapping(boundary_ll),args.cell_size,[r['sha256'] for r in manifest['records']]],sort_keys=True).encode()).hexdigest()[:12]
reports=[raster(size) for size in [.5,1.0]];environment,selected,accessReport=raster(args.cell_size,True)
if max(environment['grid']['width'],environment['grid']['height'])>512:raise ValueError('Chosen grid exceeds current architecture; choose 1m or smaller extent.')
geometry={'version':1,'datasetId':datasetId,'crs':'EPSG:32618 relative local meters','originUTM':origin,'widthMeters':widthM,'heightMeters':heightM,'boundary':mapping(boundary),'buildings':buildings,'sidewalks':sidewalks,'roadbeds':roadbeds,'inferredCrossings':crossings,'trees':trees,'visualAssumptions':'Footprints and available roof heights are source-backed. Flat extruded roofs, facade materials/windows/parapets/storefronts and furniture are procedural approximations, not exact architectural surveys.'}
output=args.output;output.mkdir(parents=True,exist_ok=True)
(output/'geometry.json').write_text(json.dumps(geometry,separators=(',',':'))+'\n');(output/'environment.json').write_text(json.dumps(environment,separators=(',',':'))+'\n')
result={'version':1,'preparedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sources':manifest,'boundaryMethod':'Intersections of official street centerlines: Broadway/Amsterdam with W114/Cathedral Pkwy (W110); midpoint of Broadway carriageway intersections. --boundary permits a custom polygon.','boundaryLonLat':mapping(boundary_ll),'metricCRS':'EPSG:32618','originalHeightUnits':'feet','heightConversion':.3048,'coordinateControls':[{'longitude':pt.x,'latitude':pt.y,'utmEast':forward.transform(pt.x,pt.y)[0],'utmNorth':forward.transform(pt.x,pt.y)[1]} for pt in [*corners,boundary_ll.centroid]],'originUTM':origin,'dimensionsMeters':[widthM,heightM],'features':{'buildings':len(buildings),'sidewalks':len(sidewalks),'roadbeds':len(roadbeds),'inferredCrossings':len(crossings),'verifiedCrosswalks':0,'trees':len(trees)},'geometryRepairs':repairs,'gridEvaluation':reports,'selectedGrid':selected,'accessPoints':accessReport,'missingRoofHeights':sum(f['roofHeightMeters'] is None for f in buildings),'limitations':['No verified entrances, crosswalks, signals, continuous terrain or facade appearance acquired. Inferred crossing candidates disabled in baseline.','Robot footprint uses a circumscribed disk and capsule-swept edges; it does not certify legal accessibility or grades.','Flat visual ground plane; no claimed elevation physics.','Robot dimensions/speeds/costs and household demand are illustrative.']}
(output/'manifest.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({**result['features'],'extent':result['dimensionsMeters'],'grid':selected,'access':accessReport},indent=2))
