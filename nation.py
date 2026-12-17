from pathlib import Path
import sys,time,json,math,collections,re,gzip
sys.path.insert(0,str(Path('work/osmlib').resolve()))
import osmium as o
f='work/nation.osm.pbf'
assert Path(f).stat().st_size>100_000_000
def log(*a):print(*a,flush=True)
start=time.monotonic()
def stream(kind):
 return o.FileProcessor(f,kind).with_filter(o.filter.KeyFilter('name')).with_filter(o.filter.KeyFilter('amenity','place','shop','craft','office','tourism','leisure'))
def category(t):
 for k in ['shop','craft','amenity','tourism','leisure','office']:
  v=t.get(k)
  if not v or v in ('no','vacant','closed','abandoned','disused','construction','proposed','outpost','ticket','parcel_locker','vending_machine','vacancy','empty','parking','mall','storage_rental','diplomatic','government','political_party','association','ngo','religion','administrative','educational_institution','research'):continue
  if k=='amenity' and v not in ('restaurant','fast_food','pub','biergarten','bar','cafe','ice_cream','car_rental','car_wash','veterinary','taxi','bicycle_rental','driving_school','cinema','language_school','arts_centre','events_venue','music_school','food_court','car_sharing','boat_rental'):continue
  if k=='tourism' and v not in ('hotel','guest_house','hostel','motel','apartment','chalet','camp_site','resort','theme_park','zoo','alpine_hut','wine_cellar'):continue
  if k=='leisure' and v not in ('sports_centre','fitness_centre','dance','water_park','bowling_alley','sports_hall','golf_course','horse_riding','sauna','escape_game','tanning_salon','amusement_arcade','miniature_golf','trampoline_park','fitness_station'):continue
  if k=='office' and v not in ('company','estate_agent','lawyer','architect','accountant','insurance','it','advertising_agency','employment_agency','financial_advisor','construction_company','tax_advisor','consulting','coworking'):continue
  return k,v
def make(x,cat):
 t=x.tags
 def field(*keys):return next((t.get(k).strip() for k in keys if t.get(k)),'')
 if t.get('disused')=='yes' or t.get('access')=='private':return
 name=field('name')
 if not name or len(name)>120 or name.lower() in ('ano','yes','ne','no'):return
 k,v=cat
 street=field('addr:street','addr:place')
 no=field('addr:housenumber','addr:conscriptionnumber')
 web=field('website','contact:website','url','contact:facebook','facebook','contact:instagram')
 if web and (' ' in web or '.' not in web or re.match(r'^(mailto:|tel:|javascript:)',web,re.I)):web=''
 mail=field('email','contact:email')
 if not re.match(r'^[^@\s;]+@[^@\s;]+\.',mail):mail=''
 phone=field('phone','contact:phone','mobile','contact:mobile')
 if len(re.sub(r'\D','',phone))<7:phone=''
 return [x.type_str()+str(x.id),name,v,k,0,0,field('addr:city'),(street+' '+no).strip() if street else '',web.split(';')[0],mail,phone,0,'',field('cuisine')]
ways={};needed=set()
for x in stream(o.osm.WAY):
 cat=category(x.tags)
 if not cat:continue
 r=make(x,cat)
 if not r:continue
 refs=[nd.ref for nd in x.nodes]
 if refs:ways[x.id]=(r,refs);needed.update(refs)
log('ways',len(ways),len(needed),time.monotonic()-start)
coords={}
for x in o.FileProcessor(f,o.osm.NODE).with_filter(o.filter.IdFilter(list(needed))):
 coords[x.id]=(round(x.location.lat,6),round(x.location.lon,6))
log('coords',len(coords),time.monotonic()-start)
rows=[];places=[]
for x in stream(o.osm.NODE):
 t=x.tags
 if t.get('place') in ('city','town','village','borough','suburb'):
  places.append([t['name'],round(x.location.lat,6),round(x.location.lon,6),t['place'],t.get('population',''),t.get('is_in:district','')])
 cat=category(t)
 if cat:
  r=make(x,cat)
  if r:r[4:6]=round(x.location.lat,6),round(x.location.lon,6);rows.append(r)
for r,refs in ways.values():
 pts=[coords[i] for i in refs if i in coords]
 if not pts:continue
 a,b=zip(*pts);r[4:6]=round((min(a)+max(a))/2,6),round((min(b)+max(b))/2,6)
 rows.append(r)
log('rows places',len(rows),len(places),time.monotonic()-start)
Path('work/czraw.json').write_text(json.dumps([rows,places],ensure_ascii=False,separators=(',',':')),encoding='utf8')

