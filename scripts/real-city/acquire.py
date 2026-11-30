"""Bounded official-source snapshot. System curl uses verified system TLS; GIS is offline after acquisition."""
import argparse, datetime, hashlib, json, pathlib, subprocess, urllib.parse
ROOT=pathlib.Path(__file__).resolve().parents[2]/'data/real-city'
p=argparse.ArgumentParser();p.add_argument('--bbox',nargs=4,type=float,default=[-73.9705,40.8005,-73.9585,40.8095]);p.add_argument('--refresh',action='store_true');args=p.parse_args()
if (ROOT/'source/manifest.json').exists() and not args.refresh:p.error('Snapshot exists; use --refresh intentionally.')
ROOT.joinpath('source').mkdir(parents=True,exist_ok=True)
w,s,e,n=args.bbox
records=[]
def request(name,url):
 path=ROOT/'source'/name
 subprocess.run(['/usr/bin/curl','--fail','--location','--silent','--show-error','--retry','1','--max-time','90',url,'-o',str(path)],check=True)
 return json.loads(path.read_text()),path

def soda(name,id,fields):
 meta,mp=request(name+'-metadata.json',f'https://data.cityofnewyork.us/api/views/{id}.json')
 params={'$where':f"intersects(the_geom, 'POLYGON(({w} {s},{e} {s},{e} {n},{w} {n},{w} {s}))')",'$select':fields,'$limit':'5000'}
 url=f'https://data.cityofnewyork.us/resource/{id}.geojson?'+urllib.parse.urlencode(params)
 value,path=request(name+'.geojson',url);features=value.get('features',[])
 if value.get('type')!='FeatureCollection' or len(features)>=5000:raise RuntimeError(f'{name}: invalid or truncated query')
 records.append({'name':name,'dataset':id,'query':url,'sourceURL':f'https://data.cityofnewyork.us/d/{id}','features':len(features),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'crs':'EPSG:4326 (GeoJSON export)','sourceRowsUpdatedAt':meta.get('rowsUpdatedAt'),'license':'NYC Open Data terms; no CC/ODbL license assertion','termsURL':'https://opendata.cityofnewyork.us/overview/#termsofuse'})
 print(name,len(features),flush=True)
base='https://services6.arcgis.com/yG5s3afENB5iO9fj/arcgis/rest/services/BUILDING_view/FeatureServer/0'
meta,_=request('buildings-metadata.json',base+'?f=pjson')
params={'f':'geojson','where':'1=1','geometry':','.join(map(str,args.bbox)),'geometryType':'esriGeometryEnvelope','inSR':'4326','outSR':'4326','spatialRel':'esriSpatialRelIntersects','outFields':'OBJECTID,DOITT_ID,BIN,NAME,HEIGHT_ROOF,GROUND_ELEVATION,CONSTRUCTION_YEAR,GEOM_SOURCE,FEATURE_CODE','resultRecordCount':'2000'}
url=base+'/query?'+urllib.parse.urlencode(params);value,path=request('buildings.geojson',url)
if value.get('type')!='FeatureCollection' or value.get('exceededTransferLimit') or len(value['features'])>=2000:raise RuntimeError('Building query invalid or truncated')
records.append({'name':'buildings','query':url,'sourceURL':'https://data.cityofnewyork.us/City-Government/BUILDING/3g6p-4u5s','service':base,'features':len(value['features']),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'crs':'EPSG:4326 export from service EPSG:3857; native source EPSG:2263','heightUnits':'feet, roof above ground; multiply by 0.3048','groundUnits':'feet, lowest building-ground elevation (NAVD88 where available)','sourceEditingInfo':meta.get('editingInfo'),'license':'NYC Open Data terms; public access; attribution retained','termsURL':'https://opendata.cityofnewyork.us/overview/#termsofuse'})
print('buildings',len(value['features']),flush=True)
soda('sidewalks','52n9-sdep','the_geom,source_id,sub_code,feat_code,status')
soda('roadbeds','i36f-5ih7','the_geom,source_id,sub_code,feat_code,status')
soda('streets','inkn-q76z','the_geom,full_street_name,physicalid,rw_type')
# This census table has latitude/longitude attributes but no geometry column.
tree_params={'$where':f"latitude between {s} and {n} AND longitude between {w} and {e} AND status='Alive'",'$select':'tree_id,tree_dbh,spc_common,status,longitude,latitude','$limit':'2000'}
tree_url='https://data.cityofnewyork.us/resource/uvpi-gqnh.json?'+urllib.parse.urlencode(tree_params)
trees,tree_path=request('trees.json',tree_url)
if len(trees)>=2000:raise RuntimeError('Tree query may be truncated; narrow the query or paginate.')
features=[{'type':'Feature','geometry':{'type':'Point','coordinates':[float(t['longitude']),float(t['latitude'])]},'properties':t} for t in trees]
path=ROOT/'source/trees.geojson';path.write_text(json.dumps({'type':'FeatureCollection','features':features}))
records.append({'name':'trees','dataset':'uvpi-gqnh','query':tree_url,'sourceURL':'https://data.cityofnewyork.us/d/uvpi-gqnh','features':len(trees),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'crs':'EPSG:4326 from longitude/latitude fields','units':'DBH inches; positions from 2015 census. Not current tree-survival verification.','license':'NYC Open Data terms','termsURL':'https://opendata.cityofnewyork.us/overview/#termsofuse'})
(ROOT/'source/manifest.json').write_text(json.dumps({'retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'queryBoundsLonLat':args.bbox,'records':records,'notes':'Only bounded feature queries are saved. Official map-only view and deprecated nyn4-qq63 are not assumed tabular endpoints. Raw source geometry is not loaded by the browser.'},indent=2)+'\n')
