import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {collectHistoryPages} from './lib/history-pages.mjs';
import {seasonHistoryPath} from '../js/history-pages.js';
import {meetLabel,recordLabel} from '../js/record-names.js';

const root=new URL('../',import.meta.url),out=new URL('../dist/',import.meta.url);
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
// Source JS is bundled below; only the vendored SDK is copied as-is.
for(const file of ['index.html','style.css','favicon.svg','sw.js','.nojekyll','CNAME','js/vendor','data','assets']){
 await cp(new URL(file,root),new URL(file,out),{recursive:true});
}
for(const file of ['js/ekiden-course.js','data/ekiden-course-hak.json','data/ekiden-course-izu.json','data/ekiden-course-zen.json']){
 await readFile(new URL(file,root));
}
const analyticsToken=process.env.CLOUDFLARE_WEB_ANALYTICS_TOKEN?.trim();
const mapsEmbedKey=process.env.GOOGLE_MAPS_EMBED_KEY?.trim()||'';
if(mapsEmbedKey&&!/^AIza[\w-]{20,}$/.test(mapsEmbedKey))throw new Error('Expected a browser key for the Google Maps Embed API.');
if(analyticsToken){
 if(!/^[a-f0-9]{32}$/i.test(analyticsToken))throw new Error('Expected a Cloudflare Web Analytics site token.');
 const index=new URL('index.html',out);
 const html=await readFile(index,'utf8');
 const beacon=`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${analyticsToken}"}'></script>`;
 await writeFile(index,html.replace('</body>',`${beacon}\n</body>`));
}

// Each file gets its own content-hash cache key (?v=), so a deploy only
// invalidates the files that actually changed.
// Homepage "最近更新" feed: official-import logs plus curated site updates.
const {writeRecentUpdates}=await import('./lib/recent-updates.mjs');
await writeRecentUpdates(new URL('data/recent-updates.js',out));
const versions=await versionStaticFiles();
const historyPages=await collectHistoryPages(new URL('data/official-records.json',out));
await bundleScripts(versions,historyPages.filter(page=>page.name&&page.rows.length).map(page=>page.path));
await versionStylesheet(versions);
for(const file of ['js/app.js','js/ekiden-race-dialog.js','favicon.svg'])versions[file]=hashOf(await readFile(new URL(file,out)));
await bustHtmlFile(new URL('index.html',out),versions);
const startupModules=await collectStaticGraph(['js/app.js','js/ekiden-race-dialog.js']);
await injectStartupHints(new URL('index.html',out),startupModules,versions);

globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
globalThis.document={documentElement:{lang:'ja'}};
const {setLanguage,t}=await import('../js/i18n.js');
const {describeRoute}=await import('../js/seo.js');
setLanguage('ja');

const {freshmenRoutes,freshmenTeamAt,activeTeam:defaultTeam,setTeam}=await import('../js/team.js');
const {renderFreshmen}=await import('../js/freshmen.js');
const shellRoutes=[
 ...Object.values(freshmenRoutes).map(head=>({head})),
 {head:'home'},
 {head:'athletes'},
 {head:'results'},
 {head:'schedule'},
 {head:'archive'},
 {head:'archive/school'},
 {head:'archive/alltime'},
 {head:'archive/charts'},
 {head:'archive/timemachine'},
 {head:'guide'},
 {head:'submissions'},
 {head:'fans'},
 {head:'forum'},
 {head:'privacy'},
 {head:'terms'},
 {head:'security'},
 {head:'admin'},
 {head:'ekiden/hak'},
 {head:'ekiden/izu'},
 {head:'ekiden/zen'}
];
const homeHtml=await readFile(new URL('index.html',out),'utf8');
for(const route of shellRoutes) await writeShell(route.head,route.head!=='home');
await prerenderHomeShell();
await injectCourseHints(versions);
await injectCatalogHints(versions);
for(const page of historyPages)await writeHistoryPage(page);
// Aliases are real files too. Metadata still points at the canonical path.
for(const head of ['ekiden','archive/ekiden','history']) await writeShell(head,true);
let notFound=stampRoute(homeHtml,describeRoute('home'),true);
const indexRobots='<meta name="robots" content="index,follow">';
if(!notFound.includes(indexRobots)) throw new Error('404.html could not find the index robots tag.');
notFound=notFound.replace(indexRobots,'<meta name="robots" content="noindex,nofollow">');
assertDocumentBase(notFound,'404.html');
await writeFile(new URL('404.html',out),notFound);

const indexed=shellRoutes.filter(route=>route.head!=='admin'&&route.head!=='fans').map(route=>describeRoute(route.head));
const today=new Date().toISOString().slice(0,10);
const sitemap=`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexed.map(page=>`  <url><loc>${escapeXml(page.canonical)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
await writeFile(new URL('sitemap.xml',out),sitemap);
await writeFile(new URL('robots.txt',out),`User-agent: *
Allow: /
Disallow: /admin/

Sitemap: https://ekiden-atlas.org/sitemap.xml
`);
if(t('metaDescription')!==describeRoute('home').description)throw new Error('Home description drifted from i18n.');
const buildId=await contentHash(out);
await stampBuildId(buildId);
await writeServiceWorker(buildId,startupModules,versions);
const REQUIRED_ARTIFACT_FILES=[
 'index.html','404.html','style.css','favicon.svg','sw.js','.nojekyll','CNAME','robots.txt','sitemap.xml',
 'js/app.js','js/ekiden-race-dialog.js','js/vendor/supabase.js','js/vendor/leaflet/leaflet.js','js/vendor/leaflet/leaflet.css',
 'assets/icons/brand-emblem.png','assets/icons/apple-touch-icon.png',
 'data/ekiden-course-hak.json','data/ekiden-course-izu.json','data/ekiden-course-zen.json',
 'assets/fonts/allura-liene.woff2',
 ...Object.values(freshmenRoutes).map(head=>head+'/index.html'),
 'athletes/index.html','schedule/index.html','results/index.html',
 ...historyPages.map(({path})=>diskPath(path)+'index.html'),
 'archive/index.html','archive/school/index.html','archive/alltime/index.html','archive/charts/index.html','archive/ekiden/index.html',
 'guide/index.html','submissions/index.html','fans/index.html','forum/index.html',
 'privacy/index.html','terms/index.html','security/index.html','admin/index.html',
 'ekiden/index.html','ekiden/hak/index.html','ekiden/izu/index.html','ekiden/zen/index.html','history/index.html'
];
const listing=await writeArtifactListing(buildId);
console.log(`Prepared dist/ (${buildId}): cache-busted modules, route shells, 404.html, robots.txt and sitemap.xml.`);
console.log(listing.split('\n').slice(0,8).join('\n'));

async function contentHash(directory){
 const hash=createHash('sha256');
 for(const file of (await filesUnder(directory.pathname)).sort()){
  hash.update(file);
  hash.update(await readFile(file));
 }
 return hash.digest('hex').slice(0,12);
}
async function filesUnder(directory, acc=[]){
 for(const entry of await readdir(directory,{withFileTypes:true})){
  const path=join(directory,entry.name);
  if(entry.isDirectory())await filesUnder(path,acc);
  else acc.push(path);
 }
 return acc;
}
function hashOf(buffer){return createHash('sha256').update(buffer).digest('hex').slice(0,12);}
// data/*.js modules may import each other; hash each one after its own imports carry their keys.
async function versionStaticFiles(){
 const {transform}=await import('esbuild');
 const versions={};
 const dataDir=new URL('data/',out);
 const pending=new Map();
 async function versionData(name){
  if(!pending.has(name))pending.set(name,(async()=>{
   const file=new URL(name,dataDir);
   if(name.endsWith('.js')){
    const code=await readFile(file,'utf8');
    const specs=[...code.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(['"])\.\/([^'"?]+\.js)\1/g)].map(match=>match[2]);
    const keys=Object.fromEntries(await Promise.all(specs.map(async spec=>[spec,await versionData(spec)])));
    const rewritten=code.replace(/(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(['"])\.\/([^'"?]+\.js)\2/g,(full,prefix,quote,spec)=>`${prefix}${quote}./${spec}?v=${keys[spec]}${quote}`);
    const {code:next}=await transform(rewritten,{loader:'js',minify:true,charset:'utf8',legalComments:'none'});
    if(next!==code)await writeFile(file,next);
    return hashOf(next);
   }
   if(name.endsWith('.json')){
    const raw=await readFile(file,'utf8');
    const next=JSON.stringify(JSON.parse(raw));
    if(next.length<raw.length)await writeFile(file,next);
    return hashOf(next.length<raw.length?next:raw);
   }
   return hashOf(await readFile(file));
  })());
  return pending.get(name);
 }
 for(const entry of await readdir(dataDir,{withFileTypes:true})){
  if(entry.isDirectory())continue; // e.g. data/import-logs JSON audit trails
  versions[`data/${entry.name}`]=await versionData(entry.name);
 }
 for(const file of await filesUnder(fileURLToPath(new URL('js/vendor/',out))))versions[relative(fileURLToPath(out),file).replaceAll('\\','/')]=hashOf(await readFile(file));
 for(const file of await filesUnder(fileURLToPath(new URL('assets/',out))))versions[relative(fileURLToPath(out),file).replaceAll('\\','/')]=hashOf(await readFile(file));
 return versions;
}
// Bundle and minify the app. Dynamic imports stay separate chunks (catalog, course map,
// forum, zh-Hant copy). data/*.js stay their own files with their own cache keys.
async function bundleScripts(versions,historyProfiles){
 const dataModules={
  name:'versioned-data-modules',
  setup(api){
   api.onResolve({filter:/^\.\.\/data\/[^?]+\.js$/},args=>{
    const name=args.path.slice('../'.length);
    if(!versions[name])throw new Error(`No cache key for ${name}`);
    return {path:`../${name}?v=${versions[name]}`,external:true};
   });
  }
 };
 await build({
  entryPoints:[fileURLToPath(new URL('js/app.js',root)),fileURLToPath(new URL('js/ekiden-race-dialog.js',root))],
  outdir:fileURLToPath(new URL('js/',out)),
  entryNames:'[name]',
  // Chunks sit next to the entries, so import.meta.url-relative paths (../data/, ./vendor/) still resolve.
  chunkNames:'[name]-[hash]',
  bundle:true,splitting:true,format:'esm',minify:true,charset:'utf8',target:'es2022',
  legalComments:'none',logLevel:'warning',
  // Only files fetched by URL at runtime need the map; module imports carry their key in the specifier.
  define:{
   __ATLAS_HISTORY_PROFILES__:JSON.stringify(historyProfiles),
   __ATLAS_MAPS_EMBED_KEY__:JSON.stringify(mapsEmbedKey),
   __ASSET_VERSIONS__:JSON.stringify(Object.fromEntries(Object.entries(versions).filter(([file])=>/^data\/.+\.json$|^js\/vendor\/.+\.(?:js|css|png)$|^assets\/landmarks\/.+\.webp$/.test(file))))
  },
  plugins:[dataModules]
 });
}
async function versionStylesheet(versions){
 const {transform}=await import('esbuild');
 const file=new URL('style.css',out);
 const css=await readFile(file,'utf8');
 const versioned=css.replace(/url\((['"]?)([^'")]+)\1\)/g,(full,quote,url)=>{
  if(url.startsWith('data:')||url.includes('?v='))return full;
  const key=versions[url];
  if(!key)throw new Error(`style.css references ${url} without a cache key`);
  return `url(${quote}${url}?v=${key}${quote})`;
 });
 const {code:next}=await transform(versioned,{loader:'css',minify:true,charset:'utf8'});
 await writeFile(file,next);
 versions['style.css']=hashOf(next);
}
async function bustHtmlFile(file,versions){
 const html=await readFile(file,'utf8');
 await writeFile(file,html.replace(/(src|href)="((?:js|data|assets)\/[^"]+|style\.css|favicon\.svg)"/g,(full,attr,url)=>{
  if(url.includes('?v='))return full;
  if(!versions[url])throw new Error(`index.html references ${url} without a cache key`);
  return `${attr}="${url}?v=${versions[url]}"`;
 }));
}
function staticImportSpecs(code){
 const specs=[];
 const patterns=[
  /\b(?:import|export)(?:[^'"\n]*?\bfrom)?\s*['"]([^'"]+)['"]/g,
  /\bimport\s*['"]([^'"]+)['"]/g
 ];
 for(const pattern of patterns){
  for(const match of code.matchAll(pattern))specs.push(match[1]);
 }
 return specs;
}
function resolveModule(fromFile,spec){
 const clean=spec.split('?')[0];
 if(!clean.startsWith('.'))return null;
 const parts=(fromFile.split('/').slice(0,-1).join('/')+'/'+clean).split('/');
 const outParts=[];
 for(const part of parts){
  if(!part||part==='.')continue;
  if(part==='..')outParts.pop();
  else outParts.push(part);
 }
 return outParts.join('/');
}
async function collectStaticGraph(entries){
 const seen=new Set();
 const queue=[...entries];
 while(queue.length){
  const rel=queue.pop();
  const bare=rel.split('?')[0];
  if(seen.has(bare))continue;
  seen.add(bare);
  let code='';
  try{code=await readFile(new URL(bare,out),'utf8');}catch{continue;}
  for(const spec of staticImportSpecs(code)){
   const resolved=resolveModule(bare,spec);
   if(resolved)queue.push(resolved);
  }
 }
 return [...seen].sort();
}
function versionedHref(file,versions){
 return versions[file]?`${file}?v=${versions[file]}`:file;
}
async function injectStartupHints(file,modules,versions){
 let html=await readFile(file,'utf8');
 const links=[
  `<link rel="modulepreload" href="${versionedHref('js/app.js',versions)}">`,
  `<link rel="modulepreload" href="${versionedHref('js/ekiden-race-dialog.js',versions)}">`,
  ...modules.filter(name=>name!=='js/app.js'&&name!=='js/ekiden-race-dialog.js'&&/\.(?:js)$/.test(name)).map(name=>`<link rel="modulepreload" href="${versionedHref(name,versions)}">`)
 ];
 if(!html.includes('rel="modulepreload"'))html=html.replace('</head>',`${links.join('\n')}\n</head>`);
 if(!html.includes('name="atlas-build"'))html=html.replace('</head>','<meta name="atlas-build" content="">\n</head>');
 await writeFile(file,html);
}
async function prerenderHomeShell(){
 const file=new URL('index.html',out);
 let html=await readFile(file,'utf8');
 const loading='<div class="loading"><span data-i18n="loading">読み込み中…</span></div>';
 if(!html.includes(loading))throw new Error('Missing default loading shell for home prerender');
 const hero=`<div class="loading" data-boot-loading hidden><span data-i18n="loading">${escapeHtml(t('loading'))}</span></div>
<section class="hero home-hero home-hero-results" data-home-prerender>
 <div class="wrap hero-inner"><div class="hero-copy"><h1>${escapeHtml(t('heroTitle'))}</h1><p>${escapeHtml(t('heroDesc'))}</p>
 <div class="actions"><a class="btn btn-on-dark" href="#schedule">${escapeHtml(t('navSchedule'))} →</a>
     <a class="btn btn-outline-dark" href="#archive">${escapeHtml(t('navEkiden'))} →</a>
     <a class="btn btn-outline-dark" href="#athletes">${escapeHtml(t('navAthletes'))} →</a>
 <a class="btn btn-outline-dark is-slot-pending" href="#submissions" aria-hidden="true" tabindex="-1">${escapeHtml(t('submissionTitle'))} →</a></div>
 <nav class="home-course-entry" aria-labelledby="home-course-label"><div class="home-course-label"><strong id="home-course-label">${escapeHtml(t('homeCourseHeading'))}</strong><span>${escapeHtml(t('homeCourseFeatures'))}</span></div><span class="home-course-links">${[['izu','homeCourseIzu'],['zen','homeCourseZen'],['hak','homeCourseHak']].map(([race,key])=>`<a href="/ekiden/${race}/">${escapeHtml(t(key))}<span aria-hidden="true">→</span></a>`).join('')}</span></nav></div></div></section>`;
 html=html.replace(loading,()=>hero);
 await writeFile(file,html);
}
async function injectCourseHints(versions){
 const chunks=(await readdir(new URL('js/',out))).filter(name=>/^ekiden-course-[A-Z0-9]+\.js$/.test(name));
 if(chunks.length!==1)throw new Error('Expected one ekiden-course chunk');
 const courseChunk=`js/${chunks[0]}`;
 const courseModules=await collectStaticGraph([courseChunk]);
 for(const id of ['hak','izu','zen']){
  const file=new URL(`ekiden/${id}/index.html`,out);
  let html=await readFile(file,'utf8');
  const json=`data/ekiden-course-${id}.json`;
  const route=JSON.parse(await readFile(new URL(json,out),'utf8'));
  if(route.legs?.length!==({hak:10,zen:8,izu:6})[id]||!Number.isFinite(route.totalKm))throw new Error('Invalid '+json);
  const embedded=JSON.stringify(route).replaceAll('<','\\u003c');
  const links=[
   `<link rel="modulepreload" href="${versionedHref(courseChunk,versions)}">`,
   ...courseModules.filter(name=>name.endsWith('.js')&&name!==courseChunk).map(name=>`<link rel="modulepreload" href="${versionedHref(name,versions)}">`),
   `<link rel="preload" href="${versionedHref('js/vendor/leaflet/leaflet.js',versions)}" as="script">`,
   `<link rel="preload" href="${versionedHref('js/vendor/leaflet/leaflet.css',versions)}" as="style">`,
   `<script type="application/json" id="course-data-${id}">${embedded}</script>`,
   '<link rel="preconnect" href="https://tile.openstreetmap.org">',
   '<link rel="preconnect" href="https://cyberjapandata.gsi.go.jp">'
  ];
  html=html.replace('</head>',()=>`${links.join('\n')}\n</head>`);
  await writeFile(file,html);
 }
}
async function injectCatalogHints(versions){
 const files=await readdir(new URL('js/',out));
 const catalog=files.find(name=>/^data-catalog-[A-Z0-9]+\.js$/.test(name));
 const forum=files.find(name=>/^forum-[A-Z0-9]+\.js$/.test(name));
 if(!catalog||!forum)throw new Error('Missing catalog or forum chunk for route preloads');
 const catalogModules=await collectStaticGraph([`js/${catalog}`]);
 const forumModules=await collectStaticGraph([`js/${forum}`]);
 const catalogLinks=[
  `<link rel="modulepreload" href="js/${catalog}">`,
  ...catalogModules.filter(name=>name.endsWith('.js')&&name!==`js/${catalog}`).map(name=>`<link rel="modulepreload" href="${versionedHref(name,versions)}">`),
  `<link rel="preload" href="${versionedHref('data/official-records.json',versions)}" as="fetch" crossorigin>`
 ];
 const forumLinks=[
  `<link rel="modulepreload" href="js/${forum}">`,
  ...forumModules.filter(name=>name.endsWith('.js')&&name!==`js/${forum}`).map(name=>`<link rel="modulepreload" href="${versionedHref(name,versions)}">`)
 ];
 for(const route of ['athletes','results','schedule','archive','archive/school','archive/alltime','archive/charts','archive/timemachine']){
  const file=new URL(`${route}/index.html`,out);
  let html=await readFile(file,'utf8');
  html=html.replace('</head>',`${catalogLinks.join('\n')}\n</head>`);
  await writeFile(file,html);
 }
 {
  const file=new URL('forum/index.html',out);
  let html=await readFile(file,'utf8');
  html=html.replace('</head>',`${forumLinks.join('\n')}\n</head>`);
  await writeFile(file,html);
 }
}
async function stampBuildId(buildId){
 for(const file of await filesUnder(out.pathname)){
  if(!file.endsWith('.html'))continue;
  const html=await readFile(file,'utf8');
  if(!html.includes('name="atlas-build"'))continue;
  await writeFile(file,html.replace(/<meta name="atlas-build" content="[^"]*">/,`<meta name="atlas-build" content="${buildId}">`));
 }
}
async function writeServiceWorker(buildId,startupModules,versions){
 const precache=[
  '/','/index.html',
  '/'+versionedHref('style.css',versions),
  '/'+versionedHref('js/app.js',versions),
  '/'+versionedHref('js/ekiden-race-dialog.js',versions),
  '/'+versionedHref('assets/icons/brand-emblem.png',versions),
  '/'+versionedHref('favicon.svg',versions),
  ...startupModules.filter(name=>name.endsWith('.js')).map(name=>'/'+versionedHref(name,versions))
 ];
 const unique=[...new Set(precache)];
 let sw=await readFile(new URL('sw.js',out),'utf8');
 if(!sw.includes('__ATLAS_CACHE_VERSION__')||!sw.includes('__ATLAS_PRECACHE__'))throw new Error('sw.js is missing build placeholders');
 sw=sw.replace('__ATLAS_CACHE_VERSION__',buildId).replace('__ATLAS_PRECACHE__',JSON.stringify(unique));
 await writeFile(new URL('sw.js',out),sw);
}
async function writeShell(head,nested){
 const described=describeRoute(head);
 let html=stampRoute(homeHtml,described,nested);
 const team=freshmenTeamAt(head);
 if(team){
  const loading='<div class="loading"><span data-i18n="loading">読み込み中…</span></div>';
  if(!html.includes(loading))throw new Error('Missing default loading shell for '+head);
  const sourceLink=(url,label)=>`<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} ↗</a>`;
  setTeam(team);
  html=html.replace('<html lang="ja">',`<html lang="ja" data-team="${team}">`)
   .replace(/data-team-btn="(chuo|waseda)" aria-pressed="\w+"/g,(_,id)=>`data-team-btn="${id}" aria-pressed="${id===team}"`)
   .replace(/data-i18n="(site|footerAboutBefore)">[^<]*/g,(_,key)=>`data-i18n="${key}">${escapeHtml(t(key))}`)
   .replace(loading,()=>renderFreshmen(team,{t,E:escapeAttr,sourceLink,lang:'ja'}));
  setTeam(defaultTeam);
 }
 const directory=nested?new URL(`${head}/`,out):out;
 await mkdir(directory,{recursive:true});
 await writeFile(new URL('index.html',directory),html);
 if(nested)assertDocumentBase(html,`${head}/index.html`);
}
function diskPath(path){
 return decodeURIComponent(path.slice(1));
}

async function writeHistoryPage(page){
 const {head,team,name,year,years,rows,path}=page;
 const params=new URLSearchParams(name?{name}:{});
 const described=describeRoute(head,params,{snapshot:page});
 let html=stampRoute(homeHtml,described,true);
 const directory=new URL(path.slice(1),out);
 if(years||rows.length){
  const snapshot=renderHistory(page);
  const loading='<div class="loading"><span data-i18n="loading">読み込み中…</span></div>';
  if(!html.includes(loading))throw new Error('Missing default loading shell for '+path);
  html=html.replace(loading,()=>snapshot);
 }
 await mkdir(directory,{recursive:true});
 assertDocumentBase(html,path);
 await writeFile(new URL('index.html',directory),html);
}

function renderHistory({head,team,name,year,years,rows}){
 const normalPage='/'+head+'/'+(team==='chuo'?'?team=chuo':'');
 const label={athletes:'navAthletes',archive:'navArchive',results:'navResults'}[head];
 const back=year?seasonHistoryPath(head,team):normalPage;
 const title=name||[year,t(year?'historyPreview':'historySeasons')].filter(Boolean).join(' · ');
 const body=years
  ? `<ul class="history-season-list">${years.map(value=>`<li><a href="${seasonHistoryPath(head,team,value)}">${value}</a></li>`).join('')}</ul>`
  : head==='archive'?rows.map(renderRelayHistory).join(''):renderResultHistory(rows.slice(0,40),!name);
 return `<section class="wrap section" data-history-prerender>
  <a class="btn btn-sm" href="${back}" data-i18n="${year?'historySeasons':label}">${escapeHtml(t(year?'historySeasons':label))}</a>
  <h1>${escapeHtml(title)}</h1>
  ${name?`<h2 data-i18n="historyPreview">${escapeHtml(t('historyPreview'))}</h2>`:''}
  ${body}
 </section>`;
}

function renderResultHistory(rows,showAthlete){
 const columns=[...(showAthlete?['profile']:[]),'date','meet','event','resultMark','rank','source'];
 return historyTable(columns,rows.map(row=>[
  ...(showAthlete?[escapeHtml(row.name)]:[]),
  escapeHtml(row.date||row.year),escapeHtml(meetLabel(row.meet)),escapeHtml(recordLabel(row.event)),
  escapeHtml(row.time),escapeHtml(row.rank??'—'),historySource(row.source)
 ]));
}

function renderRelayHistory(row){
 const title=row.meet?meetLabel(row.meet):t({hak:'introHak',izu:'introIzu',zen:'introZen',other:'otherEkiden'}[row.race]);
 const legs=row.legs.map(leg=>[leg.leg,leg.name,leg.time,leg.rank??'—'].map(value=>escapeHtml(value??'—')));
 return `<article class="race-detail"><h2>${escapeHtml(title)}</h2>
  <p>${escapeHtml(t('teamRank'))} ${escapeHtml(row.rank??'—')} · ${escapeHtml(row.total||'—')} · ${historySource(row.source)}</p>
  ${legs.length?historyTable(['section','profile','resultMark','legRank'],legs):''}</article>`;
}

function historySource(source){
 return `<a href="${escapeAttr(source)}" target="_blank" rel="noopener noreferrer" data-i18n="viewSource">${escapeHtml(t('viewSource'))}</a>`;
}

function historyTable(columns,rows){
 return `<div class="table-wrap"><table class="data-table"><thead><tr>${columns.map(key=>`<th scope="col" data-i18n="${key}">${escapeHtml(t(key))}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(cells=>`<tr>${cells.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function assertDocumentBase(html,label){
 if(!html.includes('<base href="/">')) throw new Error(`${label} is missing <base href="/">`);
 if(!/href="style\.css(?:\?v=[0-9a-f]+)?"/.test(html)) throw new Error(`${label} stylesheet is not a root-relative style.css URL`);
 if(!/src="js\/app\.js(?:\?v=[0-9a-f]+)?"/.test(html)) throw new Error(`${label} module is not a root-relative js/app.js URL`);
}
async function writeArtifactListing(buildId){
 const files=(await filesUnder(out.pathname)).map(file=>file.slice(out.pathname.length).replaceAll('\\','/')).sort();
 const missing=REQUIRED_ARTIFACT_FILES.filter(file=>!files.includes(file));
 if(missing.length) throw new Error(`Pages artifact is missing ${missing.join(', ')}`);
 for(const chunk of [/^js\/ekiden-course-[A-Z0-9]+\.js$/,/^js\/forum-[A-Z0-9]+\.js$/,/^js\/i18n-zh-hant-[A-Z0-9]+\.js$/,/^js\/data-catalog-[A-Z0-9]+\.js$/,/^js\/ai-assistant-[A-Z0-9]+\.js$/]){
  if(!files.some(file=>chunk.test(file)))throw new Error(`Pages artifact is missing a lazy chunk matching ${chunk}`);
 }
 const listing=`EKIDEN ATLAS Pages artifact
Build id: ${buildId}
Generated by scripts/build-site.mjs. Not published as a web page.

Static routes are real index.html files, so GitHub Pages returns 200.
/forum/<uuid> has no file; 404.html is the SPA fallback and returns 404 with the app.
Nested HTML includes <base href="/">, so style.css, favicon.svg and js/ resolve at the site root.
JS is bundled and minified by esbuild; lazy chunks sit beside js/app.js. Course JSON still uses the module base '.' against import.meta.url, not the document URL.
Every js/, data/, assets/ and style.css URL carries its own content hash (?v=).

Required files (${REQUIRED_ARTIFACT_FILES.length}):
${REQUIRED_ARTIFACT_FILES.map(file=>`OK  ${file}`).join('\n')}

All files (${files.length}):
${files.join('\n')}
`;
 await writeFile(new URL('../pages-artifact-listing.txt',out),listing);
 return listing;
}
function stampRoute(html,described,nested){
 let next=html;
 if(nested&&!next.includes('<base '))next=next.replace('<head>','<head>\n<base href="/">');
 next=next.replace(/<title>[^<]*<\/title>/,`<title>${escapeHtml(described.title)}</title>`);
 next=replaceMeta(next,'name','description',described.description);
 next=replaceMeta(next,'name','robots',described.robots);
 next=replaceMeta(next,'property','og:title',described.title);
 next=replaceMeta(next,'property','og:description',described.description);
 next=replaceMeta(next,'property','og:url',described.canonical);
 next=replaceMeta(next,'name','twitter:title',described.title);
 next=replaceMeta(next,'name','twitter:description',described.description);
 if(next.includes('rel="canonical"'))next=next.replace(/<link rel="canonical" href="[^"]*">/,`<link rel="canonical" href="${escapeAttr(described.canonical)}">`);
 else next=next.replace('</head>',`<link rel="canonical" href="${escapeAttr(described.canonical)}">\n</head>`);
 return next;
}
function replaceMeta(html,attr,key,content){
 const pattern=new RegExp(`<meta ${attr}="${key}" content="[^"]*">`);
 const tag=`<meta ${attr}="${key}" content="${escapeAttr(content)}">`;
 return pattern.test(html)?html.replace(pattern,tag):html.replace('</head>',`${tag}\n</head>`);
}
function escapeHtml(value){return String(value).replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]));}
function escapeAttr(value){return escapeHtml(value).replace(/"/g,'&quot;');}
function escapeXml(value){return escapeAttr(value);}
