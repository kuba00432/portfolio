from pathlib import Path
import sys,json
sys.path.insert(0,str(Path('work/osmlib').resolve()))
import osmium as o, shapely as sh
f='work/nation.osm.pbf'
rels=[];needed=set()
for x in o.FileProcessor(f,o.osm.RELATION).with_filter(o.filter.KeyFilter("admin_level")):
 if x.tags.get('boundary')!='administrative' or x.tags.get('admin_level')!='8' and x.tags.get("name")!="Praha":continue
 refs=[m.ref for m in x.members if m.type=="w" and m.role in ("outer","","inner")]
 if refs and x.tags.get("name"):rels.append((x.tags["name"],refs));needed.update(refs)
print(len(rels),len(needed),flush=True)
ways={};ids=set()
for x in o.FileProcessor(f,o.osm.WAY).with_filter(o.filter.IdFilter(list(needed))):
 r=[n.ref for n in x.nodes];ways[x.id]=r;ids.update(r)
print(len(ids),flush=True)
coords={}
for x in o.FileProcessor(f,o.osm.NODE).with_filter(o.filter.IdFilter(list(ids))):
 coords[x.id]=(x.location.lon,x.location.lat)
del ids
lines={i:sh.LineString([coords[n] for n in r]) for i,r in ways.items() if len(r)>1 and all(n in coords for n in r)}
del ways,coords
d=json.loads(Path("work/czech.json").read_text(encoding="utf8"))
points=sh.points([(r[5],r[4]) for r in d["podniky"]]);tree=sh.STRtree(points);filled=0
for name,refs in rels:
 if not all(i in lines for i in refs):continue
 poly=sh.build_area(sh.MultiLineString([lines[i] for i in refs]))
 for i in tree.query(poly,predicate="contains"):
  r=d["podniky"][i]
  if not r[6]:r[6]=name;filled+=1
print('filled',filled)
Path("work/czech-towns.json").write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf8')


rows=d["podniky"]
located=sum(bool(row[6]) for row in rows)
print("Assigned municipalities:",located,"of",len(rows))
if (len(d["kraje"])!=14 or min(d["kraje"].values())<1000 or len(rows)<60000
    or sum(d["kraje"].values())!=len(rows) or len(d["obce"])<10000
    or located<len(rows)*0.99 or len(rels)<6000 or len({r[0] for r in rows})!=len(rows)):
 raise ValueError("Incomplete data")
Path('work/czech-towns.json').replace('data.json')

