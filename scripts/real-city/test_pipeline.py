import json, pathlib, unittest, math
import numpy as np
import shapely
from shapely.geometry import shape,Point
from shapely.ops import unary_union
ROOT=pathlib.Path(__file__).resolve().parents[2]/'data/real-city'
class SpatialPreparation(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.env=json.loads((ROOT/'environment.json').read_text());cls.geometry=json.loads((ROOT/'geometry.json').read_text());cls.report=json.loads((ROOT/'manifest.json').read_text())
 def test_actual_building_heights_and_geometry(self):
  self.assertEqual(self.env['urban']['datasetId'],self.geometry['datasetId'])
  for building in self.geometry['buildings']:
   self.assertTrue(shape(building['geometry']).is_valid);self.assertTrue(building['id'].startswith('buildings-'))
   roof=building['properties'].get('HEIGHT_ROOF')
   if roof and float(roof)>0:self.assertAlmostEqual(building['roofHeightMeters'],float(roof)*.3048)
   else:self.assertIsNone(building['roofHeightMeters']);self.assertIn('estimate',building['heightStatus'])
 def test_pedestrian_centers_and_capsules_exclude_buildings_and_roadways(self):
  e=self.env;u=e['urban'];w=e['grid']['width'];size=e['grid']['cellSizeMeters'];r=math.hypot(u['robot']['width'],u['robot']['length'])/2+u['robot']['minimumClearance']
  source=unary_union([shape(f['geometry']) for f in self.geometry['sidewalks']]);buildings=unary_union([shape(f['geometry']) for f in self.geometry['buildings']]);trees=unary_union([Point(*t['positionLocalMeters']).buffer(t['trunkRadiusMeters']) for t in self.geometry['trees']]);ped=source.difference(unary_union([buildings,trees]))
  indices=np.flatnonzero(u['navigationMask']);xs=(indices%w+.5)*size;ys=u['heightMeters']-(indices//w+.5)*size;points=shapely.points(xs,ys)
  self.assertTrue(np.all(shapely.covers(ped,points)));self.assertTrue(np.all(shapely.distance(points,ped.boundary)>=r-1e-7))
  self.assertTrue(all(e['layers']['static'][i] not in ['building','roadway','unverified'] for i in indices))
  for key,dx,dy in [('east',size,0),('south',0,-size)]:
   eligible=[int(i) for i in indices if u['edgeClearance'][key][i]>=r]
   if eligible:
    x=(np.array(eligible)%w+.5)*size;y=u['heightMeters']-(np.array(eligible)//w+.5)*size
    segments=shapely.linestrings(np.stack([np.stack([x,y],1),np.stack([x+dx,y+dy],1)],1));self.assertTrue(np.all(shapely.covers(ped,segments)));self.assertTrue(np.all(shapely.distance(segments,ped.boundary)>=r-1e-7))
 def test_resolution_and_inferred_access(self):
  self.assertEqual([r['cellSizeMeters'] for r in self.report['gridEvaluation']],[.5,1]);self.assertFalse(self.report['gridEvaluation'][0]['fitsExisting512CellDimensionLimit']);self.assertTrue(self.report['selectedGrid']['fitsExisting512CellDimensionLimit'])
  self.assertFalse(self.env['urban']['crossingsEnabled']);self.assertEqual(self.report['features']['verifiedCrosswalks'],0)
  self.assertGreaterEqual(len(self.env['urban']['accessPoints']),5)
  for access in self.env['urban']['accessPoints']:
   self.assertTrue(access['inferred']);self.assertTrue(self.env['urban']['navigationMask'][access['index']]);self.assertLessEqual(access['distanceToFootprintMeters'],4.5)
 def test_crossing_evidence_is_bounded_point_evidence_not_navigation_geometry(self):
  evidence=json.loads((ROOT/'crossing-evidence.json').read_text());boundary=shape(self.env['urban']['boundaryLocal'])
  self.assertEqual(len(evidence['verifiedCrossingPolygons']),0)
  self.assertEqual(sum(p['classification']=='documented-ramp-point' for p in evidence['points']),38)
  for point in evidence['points']:
   self.assertTrue(boundary.covers(Point(*point['localMeters'])))
   self.assertIn('Point evidence only',point['navigationStatus'])
 def test_building_inventory_and_archival_source_snapshots_are_complete(self):
  self.assertEqual(len(self.env['urban']['buildingInventory']),len(self.geometry['buildings']))
  self.assertEqual({b['id'] for b in self.env['urban']['buildingInventory']},{b['id'] for b in self.geometry['buildings']})
  import hashlib
  evidence=json.loads((ROOT/'crossing-evidence.json').read_text())
  for source in evidence['sources']:
   self.assertEqual(hashlib.sha256((ROOT/'crossing-source'/(source['name']+'.geojson')).read_bytes()).hexdigest(),source['sha256'])
 def test_vector_raster_component_audit_preserves_metric_area_and_geometry_validity(self):
  audit=json.loads((ROOT.parents[1]/'docs/REAL_CITY_6D_CONNECTIVITY.json').read_text())
  self.assertEqual(audit['networks']['baseline']['unbufferedVector']['count'],12)
  self.assertEqual(audit['networks']['baseline']['rasterComponentCount'],102)
  self.assertTrue(all(count==0 for count in audit['invalidPreparedGeometries'].values()))
  radius=audit['radiusMeters'];source=unary_union([shape(f['geometry'])for f in self.geometry['sidewalks']]);buildings=unary_union([shape(f['geometry'])for f in self.geometry['buildings']]);trees=unary_union([Point(*t['positionLocalMeters']).buffer(t['trunkRadiusMeters'])for t in self.geometry['trees']]);safe=source.difference(unary_union([buildings,trees])).buffer(-radius,quad_segs=32)
  self.assertAlmostEqual(safe.area,audit['networks']['baseline']['robotCenterVector']['areaM2'],places=5)
  for network in audit['networks'].values():
   self.assertTrue(all(c['cellAreaM2']==c['cells']*self.env['grid']['cellSizeMeters']**2 for c in network['rasterComponents']))
   self.assertGreater(len(network['vectorComponentsSplitAcrossRasterComponents']),0)
if __name__=='__main__':unittest.main()
