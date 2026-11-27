"""Rebuild the compact offline plan. Usage: python3 scripts/import-survey.py SURVEY_DIR
No projection round-trip: preserve the supplied z17 pixel grid. Clip roads and both
canal banks at the model's cut line. OSM relation members can run backwards.
"""
import json, math, sys
from pathlib import Path
s=Path(sys.argv[1])
m=json.loads((s/'cdut_manifest.json').read_text()); g=json.loads((s/'cdut_survey_geometry.json').read_text())
bound=m['perimeter']
def inside(p):
 x,y=p; hit=False
 for a,b in zip(bound,bound[1:]+bound[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:hit=not hit
 return hit
def clip(line):
 runs=[]
 for a,b in zip(line,line[1:]):
  x,y=a; dx=b[0]-x;dy=b[1]-y; cuts=[0,1]
  for c,d in zip(bound,bound[1:]+bound[:1]):
   ex=d[0]-c[0];ey=d[1]-c[1]; den=dx*ey-dy*ex
   if abs(den)<1e-9:continue
   t=((c[0]-x)*ey-(c[1]-y)*ex)/den; u=((c[0]-x)*dy-(c[1]-y)*dx)/den
   if 0<t<1 and 0<=u<=1:cuts.append(t)
  cuts.sort()
  for t,u in zip(cuts,cuts[1:]):
   v=(u+t)/2
   if not inside((x+dx*v,y+dy*v)):continue
   p=[round(x+t*dx,2),round(y+t*dy,2)];q=[round(x+u*dx,2),round(y+u*dy,2)]
   if p==q:continue
   if runs and runs[-1][-1]==p:runs[-1].append(q)
   else:runs.append([p,q])
 return runs
def assemble(parts):
 pool=[x['pts'][:] for x in parts]; loops=[]
 while pool:
  ring=pool.pop(0)
  while ring[0]!=ring[-1]:
   for i,q in enumerate(pool):
    if q[0]==ring[-1]:ring+=q[1:]
    elif q[-1]==ring[-1]:ring+=q[::-1][1:]
    else:continue
    pool.pop(i);break
   else:raise ValueError(('open way',ring[-1]))
  loops.append(ring[:-1])
 return loops
rels=[]
for r in g['rel_buildings']:
 rings=r['rings']
 if 17922124<=r['id']<=17922131:
  # Exact supplied rock / cleft / podium member ways, in manifest order.
  part=next(p for p in m['museumParts'] if (p['cx'],p['cy'])==(r['cx'],r['cy']))
  rings=[dict(role='outer',pts=q) for q in part['rings']]
 out=assemble([x for x in rings if x['role']=='outer']);holes=assemble([x for x in rings if x['role']=='inner'])
 for ring in out:rels.append(dict(id=r['id'],name=r['name'],cx=r['cx'],cy=r['cy'],outer=ring,holes=holes))
ids={b['id'] for b in m['buildings']}
blds=[{**b,'pts':next(q['pts'][:-1] for q in g['campus_buildings'] if q['id']==b['id'])} for b in m['buildings']]
canal=next(b['pts'] for b in g['campus_waters'] if b['id']==1258170488)
banks=sorted(clip(canal),key=lambda p:-sum(math.dist(x,y) for x,y in zip(p,p[1:])))[:2]
# OSM's upstream canal edge grazes a perimeter vertex at survey rounding precision.
banks=[q for q in banks if len(q)>2]
roads=[]
for r in g['campus_roads']:
 for i,pts in enumerate(clip(r['pts'])):
  roads.append({**r,'pts':pts})
out=dict(perimeter=bound,lake=m['yanLakeOuter'][:-1],island=m['yanLakeIsland'][:-1],banks=banks,canal=banks[0]+banks[1],relations=rels,buildings=blds,roads=roads,waters=[b for b in g['campus_waters'] if b['name']=='' and b['kind']=='water'],leisure=[b for b in g['campus_leisure'] if inside((b['cx'],b['cy'])) and b['d']>1])
Path('src/data/cdut-survey.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False)+'\n')
print(len(blds),'buildings;',len(rels),'relation outlines;',len(roads),'clipped road strings; banks:',[(p[0],p[-1]) for p in banks])
