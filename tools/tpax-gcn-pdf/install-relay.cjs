/* Apply only the TPAX contract_pdf integration to the existing unpacked extension.
   No reload, no browser/profile/credentials touched. Creates backup of edited source. */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const dir=path.resolve(process.argv[2]||'');
if(!process.argv[2]||path.basename(dir)!=='extension')throw Error('Specify the unpacked extension directory.');
const cloud=path.join(dir,'kho-gia-cloud.js'),manifest=path.join(dir,'manifest.json'),relay=path.join(dir,'contract-pdf-relay.js');
const old=fs.readFileSync(cloud,'utf8'),man=fs.readFileSync(manifest,'utf8'),parsed=JSON.parse(man),code=fs.readFileSync(path.join(__dirname,'contract-pdf-relay.js'),'utf8');
const hook="          if (job.kind === 'doc_upload') { await finish('done', await jobDocUpload(job, tabs, auth)); continue; }";
const prune="      if (lane === 'main') { trimFulls(auth).catch(() => {}); trimExpired(auth).catch(() => {}); }";
const nextHook="          if (job.kind === 'contract_pdf') { await finish('done', await self.tpaxContractPdf.run(job, tabs, { request, auth }, patchJob)); continue; }";
const nextPrune="      if (lane === 'main') self.tpaxContractPdf.prune(request, auth).catch(() => {});";
if(old.includes(nextHook)){
  if(!fs.existsSync(relay)||!old.includes(nextPrune)||!old.includes("importScripts('contract-pdf-relay.js');"))throw Error('Partial installation, inspect first.');
  const prior=fs.readFileSync(relay);
  if(prior.toString('utf8')===code){console.log('Already installed; no changes.');process.exit(0);}
  const crypto=require('crypto'),sha=crypto.createHash('sha1').update('blob '+prior.length+'\0').update(prior).digest('hex');
  // Only upgrade the previously published v1 relay. Never overwrite an independently edited version.
  if(sha!=='7535059adb5b02c19ee73abd3e4996c7dc860b7e')throw Error('Relay source differs from published v1; no changes applied.');
  const r=cp.spawnSync(process.execPath,['--check'],{input:code,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||'Syntax check failed.');
  const parts=String(parsed.version).split('.');if(parts.length!==3||!parts.every(x=>/^\d+$/.test(x)))throw Error('Unexpected manifest version.');
  const version=parts.slice(0,2).concat(String(Number(parts[2])+1)).join('.');
  const newMan=man.replace(/("version"\s*:\s*")[^"]+(")/,'$1'+version+'$2');if(JSON.parse(newMan).version!==version)throw Error('Cannot bump extension version.');
  if(!fs.readFileSync(relay).equals(prior)||fs.readFileSync(manifest,'utf8')!==man)throw Error('Extension changed; no changes applied.');
  const backup=path.join(path.dirname(dir),'backup-system-pdf-'+Date.now());fs.mkdirSync(backup);
  fs.writeFileSync(path.join(backup,'contract-pdf-relay.js'),prior,{flag:'wx'});fs.writeFileSync(path.join(backup,'manifest.json'),man,{flag:'wx'});
  fs.writeFileSync(relay,code);fs.writeFileSync(manifest,newMan);
  console.log('Upgraded '+version+'; syntax OK. Reload extension when no TPAX job is in progress.');process.exit(0);
}
if(old.split(hook).length!==2||old.split(prune).length!==2||fs.existsSync(relay))throw Error('Current extension source differs; no changes applied.');
const next="importScripts('contract-pdf-relay.js');\n"+old.replace(hook,nextHook+'\n'+hook).replace(prune,prune+'\n'+nextPrune);
const parts=String(parsed.version).split('.');if(parts.length!==3||!parts.every(x=>/^\d+$/.test(x)))throw Error('Unexpected manifest version.');
const version=parts.slice(0,2).concat(String(Number(parts[2])+1)).join('.');
const newMan=man.replace(/("version"\s*:\s*")[^"]+(")/,'$1'+version+'$2');if(JSON.parse(newMan).version!==version)throw Error('Cannot bump extension version.');
// Syntax-check actual merged code BEFORE replacing original.
for(const s of [next,code]){const r=cp.spawnSync(process.execPath,['--check'],{input:s,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||'Syntax check failed.');}
if(fs.readFileSync(cloud,'utf8')!==old||fs.readFileSync(manifest,'utf8')!==man)throw Error('Extension changed during preparation; no changes applied.');
const backup=path.join(path.dirname(dir),'backup-contract-pdf-'+Date.now());fs.mkdirSync(backup);
fs.writeFileSync(path.join(backup,'kho-gia-cloud.js'),old,{flag:'wx'});fs.writeFileSync(path.join(backup,'manifest.json'),man,{flag:'wx'});
// Existing files are replaced only after tests, with original backed up. No existing file overwritten at relay path.
fs.writeFileSync(relay,code,{flag:'wx'});
fs.writeFileSync(cloud,next);fs.writeFileSync(manifest,newMan);
console.log('Installed '+version+'; syntax OK. Reload extension when no TPAX job is in progress.');
