/* Upgrade only known PDF relay plus the narrowly scoped scheduler; leave OCR and other lanes unchanged. */
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
const dir=path.resolve(process.argv[2]||'');if(!process.argv[2]||path.basename(dir)!=='extension')throw Error('Specify extension directory.');
const names=['contract-pdf-relay.js','kho-gia-cloud.js','manifest.json'];
const old=Object.fromEntries(names.map(n=>[n,fs.readFileSync(path.join(dir,n))]));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex').toUpperCase();
if(hash(old[names[0]])!=='1A2946974EE349F916393807AA6DF90091C490C8DCB475C08266E71439D97B5E'||hash(old[names[1]])!=='C1555569FFD4E697C903F84A55A05276364799E8AA4D0FB83FC8F660E6A6F9D0')throw Error('Extension changed since inspection; no overwrite.');
let cloud=old[names[1]].toString('utf8');
function replace(a,b){if(cloud.split(a).length!==2)throw Error('Unexpected scheduler source: '+a);cloud=cloud.replace(a,b);}
replace('const jobsBusy = { main: false, full: false, cloud: false };','const jobsBusy = { main: false, full: false, cloud: false, pdf: false }; let pdfAgain=false;');
replace("jobsRunLane('main'), jobsRunLane('full'), jobsRunLane('cloud')","jobsRunLane('main'), jobsRunLane('full'), jobsRunLane('cloud'), jobsRunLane('pdf')");
replace('if (jobsBusy[lane]) return; jobsBusy[lane] = true;','if (jobsBusy[lane]) { if (lane === \'pdf\') pdfAgain=true; return; } jobsBusy[lane] = true;');
replace("lane === 'cloud' ? 'eq.photos_cloud' : 'not.in.(photos_full,photos_cloud)'","lane === 'cloud' ? 'eq.photos_cloud' : lane === 'pdf' ? 'eq.contract_pdf' : 'not.in.(photos_full,photos_cloud,contract_pdf)'");
replace("tabs.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0));","tabs.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0)); if (lane === 'pdf' && pend.length===5) pdfAgain=true;");
replace("if (lane === 'main') self.tpaxContractPdf.prune","if (lane === 'pdf') self.tpaxContractPdf.prune");
replace('finally { jobsBusy[lane] = false; }',"finally { jobsBusy[lane] = false; if (lane === 'pdf' && pdfAgain) { pdfAgain=false; queueMicrotask(()=>jobsRunLane('pdf').catch(()=>{})); } }");
const manifest=old[names[2]].toString('utf8');
if(JSON.parse(manifest).version!=='1.35.97')throw Error('Unexpected version.');
const man=manifest.replace(/("version"\s*:\s*")[^"]+(")/,(_,a,b)=>a+'1.35.98'+b);
if(JSON.parse(man).version!=='1.35.98')throw Error('Cannot bump version.');
const relay=fs.readFileSync(path.join(__dirname,names[0]),'utf8');
for(const s of [relay,cloud]){const r=cp.spawnSync(process.execPath,['--check'],{input:s,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||'Syntax check failed');}
for(const n of names)if(!fs.readFileSync(path.join(dir,n)).equals(old[n]))throw Error('Source changed during preparation.');
const backup=path.join(path.dirname(dir),'backup-pdf-fast-'+Date.now());fs.mkdirSync(backup);
for(const n of names)fs.writeFileSync(path.join(backup,n),old[n],{flag:'wx'});
for(const [n,s] of [[names[0],relay],[names[1],cloud],[names[2],man]])fs.writeFileSync(path.join(dir,n),s);
console.log('Installed v1.35.98 with dedicated PDF lane; originals backed up; syntax OK.');
