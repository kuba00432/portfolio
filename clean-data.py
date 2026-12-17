from pathlib import Path
import sys,json,re,unicodedata,collections,math
sys.path.insert(0,str(Path('work/osmlib').resolve()))
import shapely,numpy as np
from shapely.geometry import Polygon
def norm(x):return ''.join(c for c in unicodedata.normalize('NFD',x.lower()) if unicodedata.category(c)!='Mn').strip()
def j(f):return json.loads(Path(f).read_text(encoding="utf-8-sig"))
rs,ps=j('work/czraw.json')
regs=j('kraje.json')
polys=[shapely.union_all([Polygon(z).buffer(0) for z in r['r'] if len(z)>2]) for r in regs]
def inside(xs,yi,xi):
 x=np.array([v[xi] for v in xs]);y=np.array([v[yi] for v in xs]);idx=np.full(len(x),-1)
 for i,p in reversed(list(enumerate(polys))):idx[shapely.contains_xy(p,x,y)]=i
 return [(v,regs[k]['n']) for v,k in zip(xs,idx) if k>=0]
place=[];byname=collections.defaultdict(list)
types={'city':4,'town':3,'village':2,'borough':1,'suburb':0}
for t,r in inside(ps,1,2):
 if not t[0] or len(t[0])>70:continue
 n=int(re.sub('[^0-9]','',t[4]) or '0')
 place.append([t[0],t[1],t[2],types[t[3]],n,r,t[5]])
place.sort(key=lambda t:(-t[3],-t[4],t[0]))
for t in place:
 k=norm(t[0])
 if not any((t[1]-v[1])**2+(t[2]-v[2])**2<.0004 for v in byname[k]):byname[k].append(t)
towns=[];names=set()
for k,vs in byname.items():
 for i,t in enumerate(vs):
  if i and (vs[0][3]<=2 and not t[6] or t[3]<2) and len(vs)>12:continue
  name=t[0]
  if len(vs)>1 and (i or vs[0][3]<=2):
   name+=' ('+(t[6] or t[5])+')'
   if norm(name) in names:name=name[:-1]+', '+str(round(t[1],3))+'° N)'
  if norm(name) in names:continue
  names.add(norm(name));towns.append([name,t[1],t[2],max(1,round(t[4]/70),[1,3,6,30,300][t[3]])])
old=j('data.json')
existing={v[0]:v for v in old['podniky']}
chain=re.compile(Path('najdi-klienti.html').read_text(encoding='utf8').split('const CHAIN=/')[1].split('/i;')[0],re.I)
out=[];seen=collections.defaultdict(list);counts=collections.Counter()
for row,r in inside(rs,4,5):
 if chain.search(row[1]):continue
 key=norm(row[1])
 if any((row[4]-a)**2+(.65*(row[5]-b))**2<.00000004 for a,b in seen[key]):continue
 seen[key].append(row[4:6])
 if row[0] in existing and not row[6]:row[6]=existing[row[0]][6]
 if row[13]:row[13]=row[13][:100]
 else:del row[13:]
 if len(row)==13:row=row[:11]
 counts[r]+=1;out.append(row)
print(len(out),len(towns),counts)
print([t for t in towns if t[0] in ['Ostrava','Praha','Olomouc','Brno','České Budějovice','Boskovice','Plzeň','Hradec Králové']])
data=dict(podniky=out,obce=towns,kraje=counts,source="© OpenStreetMap contributors · Geofabrik · ODbL 1.0",date=__import__("datetime").date.today().isoformat())
Path("work/czech.json").write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')


