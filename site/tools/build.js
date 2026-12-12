/* Build: prerendert elke route naar een statisch HTML-bestand in dist/, plus sitemap, robots en _redirects. */
const { chromium } = require('playwright');const fs=require('fs');const path=require('path');
const SRC=path.resolve(__dirname,'..'), DIST=path.resolve(__dirname,'../../dist'), SITE='https://www.tbmedsolutions.nl';
(async()=>{
  fs.rmSync(DIST,{recursive:true,force:true}); fs.mkdirSync(DIST,{recursive:true});
  for(const d of ['assets','brochures','content']) fs.cpSync(path.join(SRC,d), path.join(DIST,d), {recursive:true});
  const b=await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium')?{executablePath:'/opt/pw-browsers/chromium'}:{});const p=await b.newPage({viewport:{width:1366,height:900}});
  await p.goto('http://localhost:8787/');await p.waitForTimeout(500);
  const routes=await p.evaluate(()=>{const r=['/','/kennismaking','/kennismaking/agenda','/bedankt','/privacy','/algemene-voorwaarden','/disclaimer','/over-ons','/contact'];for(const b of ['bloomea','winback']){r.push('/'+b,'/'+b+'/producten','/'+b+'/indicaties','/'+b+'/totaaloplossingen','/'+b+'/kennisbank','/'+b+'/kennisbank/blog','/'+b+'/kennisbank/studies','/'+b+'/kennisbank/faq','/'+b+'/evenementen','/'+b+'/contact');PRODUCTS.filter(x=>x.brand===b).forEach(x=>r.push('/'+b+'/producten/'+x.id));['financiering','marketing','training'].forEach(k=>r.push('/'+b+'/totaaloplossingen/'+k));r.push('/'+b+'/producten/'+(b==='bloomea'?'neocare-serie':'back-serie'));brandIndications(b).forEach(i=>r.push('/'+b+'/indicaties/'+i.id));BLOGS.filter(x=>x.brand===b).forEach(x=>r.push('/'+b+'/blog/'+x.id));STUDIES.filter(x=>x.brand===b).forEach(x=>r.push('/'+b+'/studies/'+x.id));}return r});
  const noindex=['/bedankt','/kennismaking/agenda'];
  for(const r of routes){
    await p.goto('http://localhost:8787'+r);await p.waitForTimeout(350);
    const html=await p.evaluate((ni)=>{ document.querySelectorAll('.reveal').forEach(e=>e.classList.add('in')); if(ni){const m=document.createElement('meta');m.name='robots';m.content='noindex';document.head.appendChild(m);} return '<!DOCTYPE html>\n'+document.documentElement.outerHTML; }, noindex.includes(r));
    const out = r==='/' ? path.join(DIST,'index.html') : path.join(DIST, r.replace(/^\//,''), 'index.html');
    fs.mkdirSync(path.dirname(out),{recursive:true}); fs.writeFileSync(out, html);
  }
  const today=new Date().toISOString().slice(0,10);
  fs.writeFileSync(path.join(DIST,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+routes.filter(r=>!noindex.includes(r)).map(r=>`  <url><loc>${SITE}${r==='/'?'/':r}</loc><lastmod>${today}</lastmod></url>`).join('\n')+'\n</urlset>\n');
  fs.writeFileSync(path.join(DIST,'llms.txt'),`# TB Medsolutions\n\n> Distributeur van Bloomea en Winback in Nederland. Behandelapparatuur met training, marketing en financiering voor schoonheidsspecialisten, huidklinieken en fysiotherapeuten. Opgericht door Tamara de Boer. Locaties in Heesch, Renswoude en Lemmer.\n\n## Merken\n- [Bloomea](${SITE}/bloomea): esthetische apparatuur voor huidverbetering, anti-aging en bodyshaping\n- [Winback](${SITE}/winback): TECAR-apparatuur voor pijn, herstel en revalidatie, CE-gecertificeerd medisch hulpmiddel\n\n## Apparatuur\n- [Bloomea-apparatuur](${SITE}/bloomea/producten)\n- [Winback-apparatuur](${SITE}/winback/producten)\n\n## Contact\n- [Plan een kennismaking](${SITE}/kennismaking)\n- [Over ons](${SITE}/over-ons)\n`);
  fs.writeFileSync(path.join(DIST,'robots.txt'),`User-agent: *\nAllow: /\nDisallow: /bedankt\nDisallow: /bewerken\nSitemap: ${SITE}/sitemap.xml\n`);
/* Oude tbmedsolutions.nl-adressen (stand 30-11-2026) naar de nieuwe structuur */
const OLD=[['/producten','/bloomea/producten'],['/producten/noneedlemeso','/bloomea/producten/no-needle-meso'],
...['la-fontaine','neolift','neocare-advanced','neocare-elite','dr-platon','neocare-origin'].map(x=>['/producten/'+x,'/bloomea/producten/'+x]),
['/indicaties','/bloomea/indicaties'],['/indicaties/rimpels-en-fijne-lijntjes','/bloomea/indicaties/rimpels-fijne-lijntjes'],['/indicaties/vale-huid-en-open-porien','/bloomea/indicaties/vale-huid-porien'],
...['acne-littekens','cellulite','pigmentatie','spieren','vetreductie','volumeverlies'].map(x=>['/indicaties/'+x,'/bloomea/indicaties/'+x]),
...['dr-platon','la-fontaine','neocare-advanced','neocare-elite','neocare-origin','neolift','no-needle-meso'].map(x=>['/totaaloplossingen/resultaten-'+x,'/bloomea/producten/'+x+'#resultaten']),
['/totaaloplossingen','/bloomea/totaaloplossingen'],['/totaaloplossingen/financiering','/bloomea/totaaloplossingen/financiering'],['/totaaloplossingen/marketing','/bloomea/totaaloplossingen/marketing'],['/totaaloplossingen/trainingen','/bloomea/totaaloplossingen/training'],['/totaaloplossingen/resultaten','/bloomea#resultaten'],['/totaaloplossingen/*','/bloomea/totaaloplossingen'],
['/beoordelingen','/bloomea'],['/beoordelingen/*','/bloomea'],
['/blogs','/bloomea/kennisbank/blog'],['/blogs/*','/bloomea/kennisbank/blog'],
['/studies','/bloomea/kennisbank/studies'],['/studies/studie-1-aesthetic-effects','/bloomea/studies/studie-2'],['/studies/studie-2-anti-fibrotic-effects-of-rf-electric-currents','/bloomea/studies/studie-1'],
['/studies/studie-3-medical-aethetic-trial-neocare-elite','/bloomea/studies/studie-3'],['/studies/studie-5-histological-studies-huidbiopsie-na-6-sessies-van-modeling-bloomea','/bloomea/studies/studie-4'],['/studies/*','/bloomea/kennisbank/studies'],
['/evenementen','/bloomea/evenementen'],['/evenementen/*','/bloomea/evenementen'],['/sitemap','/sitemap.xml']];
  fs.writeFileSync(path.join(DIST,'_redirects'),OLD.map(([f,t])=>`${f}  ${t}  301`).join('\n')+'\n/*  /index.html  200\n');
  fs.writeFileSync(path.join(DIST,'netlify.toml'),'[[headers]]\n  for = "/assets/*"\n  [headers.values]\n    Cache-Control = "public, max-age=31536000, immutable"\n[[headers]]\n  for = "/*.html"\n  [headers.values]\n    Cache-Control = "public, max-age=0, must-revalidate"\n');
  console.log('prerendered',routes.length,'routes'); await b.close();
})();
