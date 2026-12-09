const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(new URL('../mobile.html','file://'+__filename),'utf8');
const section=(start,end)=>{const i=html.indexOf(start), j=html.indexOf(end,i);assert(i>=0&&j>i);return html.slice(i,j);};
const flush=async()=>{for(let i=0;i<18;i++) await Promise.resolve();};
const never=()=>new Promise(()=>{});

function native(stopResult){
  const calls=[],notices=[],timers=new Map();
  let next=0, event;
  const s={running:true,recording:true,mode:'video',gen:1,recBusy:false,recMeta:{metadata:{capturedAt:1},context:{owner:'camera-session-owner',album:'camera-session-album'}}};
  const stub={st:s,cameraModal:()=>null,cameraControlsState:{},cameraUiState:{session:7},document:{hidden:false},feedback:(...x)=>notices.push(x),
    setTimeout:(fn,ms)=>{const id=++next;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),clearInterval:()=>{},
    stopNative:()=>{s.gen++;s.running=false;return Promise.resolve();},startNative:async()=>calls.push(['restart']),modalOpen:()=>true,cap:{convertFileSrc:p=>'native:'+p,Plugins:{Share:{share:x=>calls.push(['share',x])}},isPluginAvailable:k=>k==='Share'},
    CP:{stopRecordVideo:stopResult,addListener:(_,fn)=>event=fn,deleteFile:()=>Promise.resolve()},
    window:{TascoVideoCapture:{setRecording:x=>calls.push(['recording',x]),processRecorded:async x=>calls.push(['file',x])}}};
  vm.createContext(stub);
  vm.runInContext(section('  function withTimeout(promise, ms) {','  async function restartNative() {')+section('  function fmtTime(sec) {','  var webRecordVideo ='),stub);
  return {s,calls,notices,stop:stub.toggleRecording,emit:e=>event(e),fire:ms=>{for(const [id,t] of timers)if(t.ms===ms){timers.delete(id);t.fn();}}};
}

test('manual stop event recovers a hanging bridge promise, preserving recording context',async()=>{
  let apiResolve;
  const x=native(()=>new Promise(r=>apiResolve=r));
  const stop=x.stop();
  x.emit({reason:'manual',videoFilePath:'file:///clip.mov'});
  await stop; await flush();
  apiResolve({videoFilePath:'file:///clip.mov'});
  await flush();
  assert.equal(x.s.recording,false);assert.equal(x.s.recBusy,false);
  assert.equal(x.calls.filter(c=>c[0]==='file').length,1);
  assert.equal(x.calls[0][1].context.owner,'camera-session-owner');
  assert.equal(x.calls[0][1].src,'native:file:///clip.mov');
  const job=x.calls[0][1];
  assert.equal(x.s.recFinishing,true);
  const restore=await job.prepare();
  assert.equal(x.calls.some(c=>c[0]==='restart'),false);
  restore();
  assert.equal(x.calls.at(-1)[0],'restart');
  await job.shareOriginal();
  assert.equal(x.calls.at(-1)[1].files[0],'file:///clip.mov');
});

test('timed out stop unlocks the UI and still accepts the original late file',async()=>{
  let resolve;
  const x=native(()=>new Promise(r=>resolve=r));
  const stop=x.stop();
  x.fire(12000);
  await stop;
  assert.equal(x.s.recBusy,false);
  assert.equal(x.s.recording,true);
  assert.match(x.notices.at(-1)[0],/Camera chưa trả video/);
  resolve({videoFilePath:'file:///late.mov'});
  await flush();
  assert.equal(x.calls[0][1].src,'native:file:///late.mov');
});

test('native stop accepts button response and auto-stop event once',async()=>{
  const a=native(()=>Promise.resolve({videoFilePath:'file:///a.mov'}));
  await a.stop(); await flush();
  a.emit({reason:'manual',videoFilePath:'file:///a.mov'});
  assert.equal(a.calls.filter(c=>c[0]==='file').length,1);
  const b=native(never);
  b.emit({reason:'maxDuration',videoFilePath:'file:///b.mov'});
  await flush();assert.equal(b.calls[0][1].src,'native:file:///b.mov');
});

const core=section('  function abortVideo()','  async function burn(source');
test('a missing decoder callback times out and an aborted decode exits immediately',async()=>{
  let timer;
  const x=vm.createContext({DOMException,setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{}});
  vm.runInContext(core,x);
  const hung=x.videoDeadline(never(),12000,'unreadable',new AbortController().signal);
  timer();
  await assert.rejects(hung,/unreadable/);
  const abort=new AbortController();
  const cancelled=x.videoDeadline(never(),12000,'unreadable',abort.signal);
  abort.abort();
  await assert.rejects(cancelled,{name:'AbortError'});
});

test('retrying a Cloud save reuses the encoded video and keeps its source until saved',async()=>{
  let encoded=0,queued=0,cleaned=0,firstFile;
  const x=vm.createContext({DOMException,AbortController,setTimeout,clearTimeout,File, CLOUD_MAX:100000, modeLongSide:()=>1280,
    navigator:{wakeLock:{request:async()=>({release(){}})}},
    window:{mobileCloudEmail:()=> 'same-owner'},cameraWatermarkLines:()=>[],paintPill:()=>{},flash:()=>{},fmt:()=>'', 
    TascoCloud:{queuePhotos:async ([file],_,meta,album,opts)=>{queued++;assert.equal(album,'album');assert.equal(opts.silent,true);assert.equal((await meta()).category,'category');if(queued===1){firstFile=file;throw new Error('Cloud busy');}assert.equal(file,firstFile);}},
    encodeToFit:async()=>{encoded++;return {blob:new Blob(['test'],{type:'video/mp4'}),ext:'mp4',duration:1}}});
  vm.runInContext(core+section('  async function runJob(job) {','  /* Camera native báo'),x);
  const job={metadata:{locationPromise:Promise.resolve(null),capturedAt:7,category:'category'},src:'file',album:'album',owner:'same-owner',cleanup:()=>cleaned++};
  assert.equal(await x.runJob(job),'failed');assert.equal(queued,1);assert.equal(cleaned,0);
  assert.equal(await x.runJob(job),'done');assert.equal(encoded,1);assert.equal(queued,2);assert.equal(cleaned,1);
});

async function runFallback(emitStop,tapRequired=false){
  let tracksStopped=0,revoked=0,clock=0,mounted=0,removed=0;
  const button={}; let playCount=0;
  const preview={dataset:{},querySelector:()=>button,prepend:()=>{},remove:()=>removed++};
  const track={stop:()=>tracksStopped++};
  const element={
    readyState:2,currentTime:0,duration:2,videoWidth:240,videoHeight:320,
    setAttribute(){}, removeAttribute(){}, load(){}, pause(){},
    async play(){
      if(++playCount===1 && tapRequired){setTimeout(()=>button.onclick(),0);throw new Error('autoplay blocked');}
      this.currentTime=2;
    }
  };
  const canvas={captureStream:()=>({getTracks:()=>[track]}),getContext:()=>({drawImage(){}})};
  class Recorder extends EventTarget {
    mimeType='video/mp4';state='inactive';
    start(){this.state='recording';this.dispatchEvent(new Event('start'));}
    stop(){
      this.state='inactive';
      if(emitStop){this.ondataavailable({data:new Blob(['video-data'])});this.onstop();}
    }
  }
  const x=vm.createContext({DOMException,Blob,MediaRecorder:Recorder,window:{},clearInterval,clearTimeout,
    setTimeout:(fn,ms)=>setTimeout(fn,ms===10000 ? 2 : ms),setInterval,performance:{now:()=>clock+=300},
    document:{createElement:tag=>tag==='video'?element:tag==='aside'?preview:canvas,body:{append:()=>mounted++}}, URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:()=>revoked++},
    firstLiveTime:async()=>0,drawCameraStamp:()=>{},pickMime:()=> 'video/mp4',videoBitrate:()=>1000,
    LONG_SIDE:1920,AUDIO_BPS:192000,MAX_SECONDS:180});
  vm.runInContext(core+section('  async function burn(source','  /* ---------- Đường nhanh'),x);
  const result=x.burn(new Blob(['source']),[],null,()=>{},new AbortController().signal,{inlinePreview:true});
  if(emitStop){assert.equal((await result).blob.size,10);}
  else{await assert.rejects(result,/Bộ ghi không trả lại video/);}
  assert.equal(tracksStopped,1);assert.equal(revoked,1);assert.equal(mounted,1);assert.equal(removed,1);
}
test('fallback encoding finishes with a video and cleans up its tracks',()=>runFallback(true));
test('missing fallback recorder stop event cannot leave the job locked',()=>runFallback(false));

test('an autoplay rejection leaves the native preview playable by a direct tap',()=>runFallback(true,true));

test('Để sau keeps the native original available; only confirmed Bỏ cleans it up', async()=>{
  let upload=0,cleanup=0,exported=0,prep=0,restored=0,owner='case-owner';
  const nodes=[];
  const document={
    createElement(){
      const node={
        style:{}, attrs:{},
        addEventListener(name,fn){this[name]=fn;},
        setAttribute(name,value){this.attrs[name]=value;},
        querySelector(){return {style:{setProperty(){}}};},
        remove(){this.removed=true;},
        choose(type,value){this.click({target:{closest:()=>({dataset:{[type]:value}})}});}
      };
      return node;
    },
    body:{append:node=>nodes.push(node)}
  };
  const x=vm.createContext({document,DOMException,AbortController,File,Blob,
    setTimeout:(fn,ms)=>ms===5000 ? 0 : setTimeout(fn,ms),clearTimeout,
    navigator:{},CLOUD_MAX:100*1048576,TARGET_BYTES:88*1048576,ICON_FILM:'',
    window:{mobileCloudEmail:()=>owner}, cameraWatermarkLines:()=>[],modeLongSide:()=>1280,
    TascoCloud:{queuePhotos:async()=>upload++}, encodeFast:async()=>null,
    burn:async()=>({blob:{size:101*1048576},bitrate:3000000}),learn:()=>{},
    fmt:()=> '0:04'
  });
  vm.runInContext(core+section('  function tapGate(text, label) {','  async function start() {')+
    section('  var jobs = [], failed = [], current = null','  /* Camera native báo'),x);
  const job={title:'test',metadata:{capturedAt:7,locationPromise:Promise.resolve(null)},src:'native:clip.mov',
    owner:'case-owner',prepare:async()=>{prep++;return ()=>restored++;},
    shareOriginal:async()=>exported++,cleanup:()=>cleanup++};
  x.enqueue(job);
  await flush();
  let gate=nodes.find(n=>n.className==='cvs-ov');
  assert(gate);
  assert.match(gate.innerHTML,/Để sau/);
  gate.choose('gate','no');
  await flush();
  assert.equal(gate.removed,true);
  assert.equal(prep,1);
  assert.equal(restored,1);
  assert.equal(upload,0);
  assert.equal(cleanup,0);
  assert.equal(x.failed.length,1);
  assert.equal(x.failed[0],job);
  assert.equal(job.deferred,true);
  const pill=nodes.find(n=>n.className==='cvbg');
  assert.match(pill.innerHTML,/Đã để sau/);
  assert.match(pill.innerHTML,/Thử lại/);
  assert.match(pill.innerHTML,/Bản gốc/);
  owner='other-owner';
  x.paintPill(true);
  pill.choose('cvbg','original');
  assert.equal(exported,0);
  owner='case-owner'; x.paintPill(true);
  pill.choose('cvbg','original');
  await flush();
  assert.equal(exported,1);
  assert.equal(cleanup,0);
  pill.choose('cvbg','retry'); await flush();
  assert.equal(prep,2);
  gate=nodes.filter(n=>n.className==='cvs-ov').at(-1); gate.choose('gate','no');
  await flush();
  pill.choose('cvbg','drop');
  assert.match(pill.innerHTML,/Xác nhận bỏ/);
  assert.equal(cleanup,0);
  pill.choose('cvbg','drop');
  assert.equal(cleanup,1);
  assert.equal(upload,0);
  assert.equal(x.failed.length,0);
});

test('two failed stops reset the recording state instead of leaving the stop button stuck',async()=>{
  const x=native(()=>Promise.reject(new Error('not recording')));
  await x.stop();await flush();
  assert.equal(x.s.recording,true);
  await x.stop();await flush();
  assert.equal(x.s.recording,false);assert.equal(x.s.recMeta,null);assert.equal(x.s.recBusy,false);
  assert.ok(x.calls.some(c=>c[0]==='recording'&&c[1]===false));
});

test('file already stamped by native recorder is handed over flagged, so JS skips burning',async()=>{
  const x=native(()=>Promise.resolve({videoFilePath:'file:///clip.mp4',stamped:true}));
  await x.stop(); await flush();
  const file=x.calls.find(c=>c[0]==='file');
  assert(file);assert.equal(file[1].stamped,true);assert(file[1].duration>=1);
});
test('file from an old app build (no stamped flag) still goes through the burn path',async()=>{
  const x=native(()=>Promise.resolve({videoFilePath:'file:///clip.mov'}));
  await x.stop(); await flush();
  assert.equal(x.calls.find(c=>c[0]==='file')[1].stamped,false);
});
