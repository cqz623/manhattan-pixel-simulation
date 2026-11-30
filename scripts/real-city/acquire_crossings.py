"""Bounded official point evidence; ramp/crossing points never become traversable geometry."""
import datetime,hashlib,json,pathlib,subprocess,urllib.parse
from shapely.geometry import shape,Point
from pyproj import Transformer
ROOT=pathlib.Path(__file__).resolve().parents[2]/'data/real-city'
boundary=shape(json.loads((ROOT/'manifest.json').read_text())['boundaryLonLat']);w,s,e,n=boundary.bounds
out=ROOT/'crossing-source';out.mkdir(exist_ok=True);records=[];points=[]
for name,id,field in [('pedestrian-ramps','ufzp-rrqu','the_geom'),('enhanced-crossings','6ax4-q5k4','the_geom'),('raised-crosswalks','uh2s-ftgh','wkt_geometry')]:
 def get(url,path):
  subprocess.run(['/usr/bin/curl','--fail','--silent','--show-error','--location','--max-time','45',url,'-o',str(path)],check=True);return json.loads(path.read_text())
 meta=get(f'https://data.cityofnewyork.us/api/views/{id}.json',out/(name+'-metadata.json'))
 query=f'https://data.cityofnewyork.us/resource/{id}.geojson?'+urllib.parse.urlencode({'$where':f'within_box({field}, {n+.0003}, {w-.0003}, {s-.0003}, {e+.0003})','$limit':5000})
 path=out/(name+'.geojson');data=get(query,path)
 features=data.get('features',[])
 if len(features)>=5000:raise ValueError('Query may be truncated')
 selected=[f for f in features if f.get('geometry') and boundary.covers(shape(f['geometry']))]
 records.append({'id':id,'name':name,'sourceURL':f'https://data.cityofnewyork.us/d/{id}','query':query,'queryCount':len(features),'insideStudyCount':len(selected),'rowsUpdatedAt':meta.get('rowsUpdatedAt'),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'geometryType':'Point','termsURL':'https://opendata.cityofnewyork.us/overview/#termsofuse'})
 project=Transformer.from_crs(4326,32618,always_xy=True);origin=json.loads((ROOT/'manifest.json').read_text())['originUTM']
 for f in selected:
  lon,lat=f['geometry']['coordinates'][:2];east,north=project.transform(lon,lat)
  points.append({'source':name,'sourceId':str(f['properties'].get('rampid',f['properties'].get('nodeid',len(points)))),'localMeters':[east-origin[0],north-origin[1]],'properties':f['properties'],'classification':'documented-ramp-point' if name=='pedestrian-ramps' else 'documented-crossing-point','navigationStatus':'Point evidence only; no verified continuous crossing polygon, ramp compliance or signal model.'})
report={'version':1,'retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sources':records,'points':points,'verifiedCrossingPolygons':[],'classification':'Official point evidence; all 22 geometric crossing candidates remain inferred and closed in the verified-only baseline.','limitations':['Ramp observations do not certify ADA compliance or connection continuity.','Published enhanced/raised crosswalk point tables are not a complete all-crosswalk inventory.','No verified crossing polygon geometry obtained from these sources.']}
(ROOT/'crossing-evidence.json').write_text(json.dumps(report,separators=(',',':'))+'\n');print(json.dumps(records,indent=2))
