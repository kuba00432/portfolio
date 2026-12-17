const boards={
 lever:["ataccama","unisoninfra","pattern","keboola"],ashby:["duvo","apify","oakslab","braiins","revelrobotics"],
 greenhouse:["intersystems","2kczech","veeamsoftware","wolt","2k","adyen","jetbrains","wrike","ysoftcorporation","bloomreach","hangar13","purestorage","shipmonk","capco","wargamingen"],
 smart:["2NTELEKOMUNIKACEAs","Primark","GIANTSSoftwareGmbH","YIT1","SAPITBusinessSysteme","FrasersGroup","NielsenIQ","HMGroup","RedBull","Continental","AccorHotel","Accor","BoschGroup","SikaAG","JYSK","HMPGroup","IKEA","Deloitte6"]
}
export async function collect(get=fetch){
 const jobs=[],ok=[],seen=new Date().toISOString().slice(0,10)
 await Promise.allSettled(Object.entries(boards).flatMap(([k,orgs])=>orgs.map(async org=>{
 const url={lever:'https://api.lever.co/v0/postings/'+org+'?mode=json',ashby:'https://api.ashbyhq.com/posting-api/job-board/'+org,greenhouse:'https://boards-api.greenhouse.io/v1/boards/'+org+'/jobs',smart:'https://api.smartrecruiters.com/v1/companies/'+org+'/postings?country=cz&limit=100'}[k]
 const r=await get(url,{signal:AbortSignal.timeout(5500)});if(!r.ok)return
 const d=await r.json(),rows=k==='lever'?d:k==='smart'?d.content:d.jobs
 if(!Array.isArray(rows))return
 const board=k+'-'+org
 for(const x of rows){
 if(x.isListed===false)continue
 let l=String(x.categories?.location||x.location?.name||x.location?.city||x.location||"")
 if(k==='smart'?x.location?.country?.toLowerCase()!=='cz':!/\b(cz|czechia|czech republic|praha|prague|brno|ostrava|olomouc|plzen|pilsen|liberec|pardubice|zlin|hradec kralove)\b/i.test(l.normalize('NFD').replace(/[\u0300-\u036f]/g,'')))continue
 if(l.includes(";"))l=l.split(";").filter(p=>/czech|prague|praha|brno|ostrava|olomouc|plzen|pilsen|liberec|pardubice|zlin|hradec kralove|\bcz\b/i.test(p)).join(";").trim()||l;
 const t=x.text||x.title||x.name,u=x.hostedUrl||x.jobUrl||x.absolute_url||(k==='smart'?'https://jobs.smartrecruiters.com/'+org+'/'+x.id:'')
 if(!t||!/^https:\/\//.test(u)||!x.id)continue
 jobs.push({companyPage:true,id:board+'-'+x.id,board,t:t.slice(0,180),l:l.slice(0,110),u,c:x.companyName||x.company?.name||({ataccama:"Ataccama",unisoninfra:"Unison Infrastructure",duvo:"Duvo",intersystems:"InterSystems",revelrobotics:"Revel Robotics",oakslab:"OAK’S LAB",keboola:"Keboola",purestorage:"Pure Storage",hangar13:"Hangar 13",shipmonk:"ShipMonk",bloomreach:"Bloomreach",capco:"Capco",ysoftcorporation:"Y Soft",pattern:"Pattern",BoschGroup:"Bosch",HMGroup:"H&M",RedBull:"Red Bull",veeamsoftware:"Veeam",jetbrains:"JetBrains",wrike:"Wrike",apify:"Apify",wolt:"Wolt",adyen:"Adyen",SikaAG:"Sika",Deloitte6:"Deloitte"}[org]||org),seen})
 }
 ok.push(board)
 })))
 return {ok,jobs}
}
export default async function(){
 const d=await collect()
 return Response.json(d,{headers:{"Netlify-CDN-Cache-Control":d.ok.length?"public, s-maxage=10800, stale-while-revalidate=3600":"no-store"}})
}
