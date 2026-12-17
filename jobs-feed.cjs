const fs=require("node:fs");
const slugs="praha brno ostrava plzen olomouc liberec pardubice hradec-kralove jihlava zlin ceske-budejovice usti-nad-labem karlovy-vary kladno marketing media-reklama-a-pr gastronomie-a-pohostinstvi administrativa strojirenstvi elektrotechnika-a-energetika doprava-logistika-a-zasobovani zdravotnictvi-a-socialni-pece".toLowerCase().split(" ");
const now=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Prague'});
const text=s=>(s||'').replace(/<svg[\s\S]*?<\/svg>|<[^>]*>|&zwj;/gi,'').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/\s+/g,' ').trim();
const rows=new Map();
async function run(){
let ok=0;
for(const slug of slugs){
 await new Promise(resolve=>setTimeout(resolve,1500));
 try{
 const r=await fetch("https://www.jobs.cz/prace/"+slug+"/",{signal:AbortSignal.timeout(18000),headers:{"User-Agent":"JakubTaborskyPortfolio/1.0 (+https://jakubtaborsky.cz/)"}});
 if([403,429].includes(r.status)){console.warn(r.status);break}
 if(!r.ok)throw Error(r.status);
 const html=await r.text();let count=0;
 for(const [,card] of html.matchAll(/<article\s+class="SearchResultCard[^"]*"[^>]*>([\s\S]*?)<\/article>/g)){
 const id=card.match(/data-jobad-id="(\d+)"/)?.[1],t=text(card.match(/data-test-ad-title="([^"]+)"/)?.[1]),c=text(card.match(/<span translate="no">([\s\S]*?)<\/span>/)?.[1]),l=text(card.match(/data-test="serp-locality"[^>]*>([\s\S]*?)<\/li>/)?.[1]);
 if(!id||!t||!c||!l||!card.includes('/rpd/'+id+'/'))continue;
 const tag=[...card.matchAll(/<span\s+class="Tag [^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map(m=>text(m[1]));
 const sTxt=tag.find(x=>x.includes("Kč"))||"",pay=sTxt.replace(/\s/g,'').match(/^(\d{5,6})[–-](\d{5,6})Kč$/);
 rows.set(id,{id,t,c,l,sMin:pay?+pay[1]:null,sMax:pay?+pay[2]:null,sTxt,tags:tag.filter(x=>!x.includes("Kč")),u:"https://www.jobs.cz/rpd/"+id+"/",src:"jobs.cz",seen:now});count++
 }
 for(const [,card] of html.matchAll(/<article id="advert-([^]*?)<\/article>/g)){
 const link=card.match(/data-testid="advert-link"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
 if(!link)continue;
 const url=new URL(link[1],"https://www.jobs.cz");
 if(url.protocol!=='https:'||!url.hostname.endsWith('.jobs.cz'))continue;
 const uuid=card.split('"')[0],id=html.match(new RegExp('"item_id":"(\\d+)","item_uuid":"'+uuid.replace(/[^a-f0-9-]/g,'')+'"'))?.[1]||uuid;
 const parts=[...card.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(m=>text(m[1]));
 const get=k=>parts.find(p=>p.startsWith(k+':'))?.slice(k.length+1).trim()||'';
 const t=text(link[2]),c=get('Název firmy'),l=get('Lokalita'),sTxt=get('Plat');
 if(!t||!c||!l||!/^\d+$/.test(id))continue;
 const pay=sTxt.replace(/\s/g,'').match(/^(\d{5,6})[–-](\d{5,6})Kč(?:\/měsíc)?$/);
 rows.set(id,{id,t,c,l,sMin:pay?+pay[1]:null,sMax:pay?+pay[2]:null,sTxt,tags:parts.filter(x=>/domova|úvazek|remote|směn/i.test(x)),u:'https://www.jobs.cz/rpd/'+id+'/',src:'jobs.cz',seen:now});count++
 }
 console.log(slug,count);if(count>=10)ok++
 }catch(e){console.warn(slug,e.message)}
}
if(rows.size<350||ok<15)throw Error("Neúplný import, ponechávám poslední výběr: "+rows.size);
const old=JSON.parse(fs.readFileSync('snapshot.json','utf8'));
for(const j of old.jobs)if(!rows.has(j.id)&&Date.parse(now)-Date.parse(j.seen)<7*86400000)rows.set(j.id,{...j,u:'https://www.jobs.cz/rpd/'+j.id+'/'});
fs.writeFileSync("snapshot.json",JSON.stringify({updated:now,jobs:[...rows.values()]}));console.log(now,rows.size)
}
run().catch(e=>{console.error(e);process.exitCode=1})


