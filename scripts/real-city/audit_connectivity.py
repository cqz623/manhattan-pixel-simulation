"""Offline designer-only vector/raster audit. Does not alter prepared environments or connect gaps."""
import json,pathlib,math,datetime,hashlib
import numpy as np,shapely
from shapely.geometry import shape,Point
from shapely.ops import unary_union,transform
from pyproj import Transformer
ROOT=pathlib.Path(__file__).resolve().parents[2];base=ROOT/'data/real-city';e=json.loads((base/'environment.json').read_text());g=json.loads((base/'geometry.json').read_text());u=e['urban'];w=e['grid']['width'];s=e['grid']['cellSizeMeters'];r=math.hypot(u['robot']['width'],u['robot']['length'])/2+u['robot']['minimumClearance']
boundary=shape(g['boundary']);buildings=unary_union([shape(b['geometry'])for b in g['buildings']]);trees=unary_union([Point(*t['positionLocalMeters']).buffer(t['trunkRadiusMeters'])for t in g['trees']]);side=unary_union([shape(b['geometry'])for b in g['sidewalks']]);cross=unary_union([shape(b['geometry'])for b in g['inferredCrossings']]);points=shapely.points((np.arange(w*e['grid']['height'])%w+.5)*s,u['heightMeters']-(np.arange(w*e['grid']['height'])//w+.5)*s)
def polygons(geom):return [geom]if geom.geom_type=='Polygon'else [p for p in getattr(geom,'geoms',[])if p.geom_type=='Polygon']
def describe(geom):
 parts=sorted(polygons(geom),key=lambda p:p.area,reverse=True);depot=e['layers']['semantic'].index('depot');dp=Point(*points[depot].coords[0]);return {'count':len(parts),'areaM2':geom.area,'tinyUnder1M2':sum(p.area<1 for p in parts),'components':[{'id':n,'areaM2':p.area,'touchesStudyBoundary':p.distance(boundary.boundary)<.01,'entrances':[a['id']for a in u['accessPoints']if p.covers(Point(*points[a['index']].coords[0]))],'depotAccessible':p.covers(dp)}for n,p in enumerate(parts)]}
def raster_components(allowed,prefix):
 available=set(np.flatnonzero(allowed).tolist());out=[]
 while available:
  start=min(available);available.remove(start);q=[start]
  for i in q:
   for j,key,at in [(i+1,'east',i),(i-1,'east',i-1),(i+w,'south',i),(i-w,'south',i-w)]:
    if j not in available or abs(j%w-i%w)+abs(j//w-i//w)!=1:continue
    if at<0 or u['edgeClearance'][prefix+key][at]<r:continue
    available.remove(j);q.append(j)
  out.append(q)
 return sorted(out,key=len,reverse=True)
result={'version':1,'generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'geometrySha256':hashlib.sha256((base/'geometry.json').read_bytes()).hexdigest(),'radiusMeters':r,'stages':{},'networks':{}}
for name,geom in [('clipped-source-sidewalks',side),('minus-buildings',side.difference(buildings)),('minus-buildings-and-tree-disks',side.difference(unary_union([buildings,trees])))]:result['stages'][name]=describe(geom)
proj=Transformer.from_crs(4326,32618,always_xy=True);origin=u['originUTM'];raw=json.loads((base/'source/sidewalks.geojson').read_text());rawside=unary_union([transform(lambda x,y,z=None:(x-origin[0],y-origin[1]),transform(proj.transform,shape(f['geometry'])))for f in raw['features']]);result['boundedQueryBeforeClipping']=describe(rawside);result['invalidPreparedGeometries']={name:sum(not shape(f['geometry']).is_valid for f in g[name])for name in ['buildings','sidewalks','roadbeds','inferredCrossings']}
for name,hypo in [('baseline',False),('hypothetical',True)]:
 ped=unary_union([side,cross])if hypo else side;ped=ped.difference(unary_union([buildings,trees]));safe=ped.buffer(-r,quad_segs=32);clear=np.array(u['crossingClearanceMeters'if hypo else'clearanceMeters']);allowed=(clear>=r)&np.array([t not in ['building','roadway','unverified','water','obstacle','road']and(t!='crossing'or hypo)for t in e['layers']['static']]);comps=raster_components(allowed,'cross-'if hypo else'');parts=sorted(polygons(safe),key=lambda p:p.area,reverse=True);part_tree=shapely.STRtree(parts);rows=[]
 for n,cells in enumerate(comps):
  vector_ids=set();
  for i in cells:
   vector_ids.update(map(int,part_tree.query(points[i],predicate='intersects')))
  rows.append({'id':n,'cells':len(cells),'cellAreaM2':len(cells)*s*s,'vectorCenterComponents':sorted(vector_ids),'entrances':[a['id']for a in u['accessPoints']if a['index']in set(cells)],'depotAccessible':any(e['layers']['semantic'][i]=='depot'for i in cells),'nearStudyBoundary':bool(np.any(shapely.distance(points[cells],boundary.boundary)<r+s*1.5)),'touchesGridEdge':any(i%w in[0,w-1]or i//w in[0,e['grid']['height']-1]for i in cells)})
 counts={i:sum(i in row['vectorCenterComponents']for row in rows)for i in range(len(parts))}
 result['networks'][name]={'unbufferedVector':describe(ped),'robotCenterVector':describe(safe),'rasterComponentCount':len(rows),'rasterNavigableCells':sum(map(len,comps)),'tinyRasterComponentsUnder10Cells':sum(len(c)<=10 for c in comps),'vectorComponentsSplitAcrossRasterComponents':{str(i):n for i,n in counts.items()if n>1},'vectorComponentsWithNoRasterCenters':sum(n==0 for n in counts.values()),'rasterComponents':rows}
result['retainedResolutionAudit']=json.loads((base/'manifest.json').read_text())['gridEvaluation'];result['recordedGeometryRepairs']=json.loads((base/'manifest.json').read_text())['geometryRepairs']
result['interpretation']=['These are geometric model components, not a survey of legal pedestrian connectivity.','Negative buffering models a circular robot center; rasterization adds rounded clearances, source-building pixel exclusion and cardinal swept links.','Preclip connectivity is limited to the acquired query envelope; it is not citywide truth.','Tiny components, boundary contacts and vector-to-raster splits are reported separately; no automatic connections were added.']
(ROOT/'docs/REAL_CITY_6D_CONNECTIVITY.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({k:{'vector':v['unbufferedVector']['count'],'robotCenterVector':v['robotCenterVector']['count'],'raster':v['rasterComponentCount'],'splitVectors':len(v['vectorComponentsSplitAcrossRasterComponents']),'noRaster':v['vectorComponentsWithNoRasterCenters']}for k,v in result['networks'].items()},indent=2))
