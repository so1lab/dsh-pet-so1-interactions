const {ipcRenderer:ipc}=require('electron');
window.addEventListener('DOMContentLoaded',()=>{
  const body=document.body,grip=document.querySelector('#grip'),video=document.querySelector('video');
  const peek=document.querySelector('#peekClip');
  let cleanup;
  const stopPeek=()=>{
    clearTimeout(cleanup);
    body.classList.remove('peeking');
    peek.pause();
  };
  peek.onerror=stopPeek;
  const lift=document.querySelector('#lift');
  let dragging=false,classicLift=false;
  const cue=()=>classicLift && lift.duration>8 ? .85 : 0;
  lift.onloadedmetadata=()=>{lift.currentTime=cue();};
  // The stock clip lowers the pet near its end. Repeat just the airborne section.
  lift.ontimeupdate=()=>{
    if(dragging && classicLift && !lift.seeking && lift.currentTime>=6.5)lift.currentTime=2.3;
  };
  const showLift=()=>{
    if(dragging && lift.readyState>=2 && !lift.error)body.classList.add('lifted');
  };
  lift.onloadeddata=lift.onplaying=showLift;
  lift.onerror=()=>body.classList.remove('lifted');
  const send=(action)=>ipc.send('inbox:game-dock',action);
  ipc.on('game:init',(_,data)=>{
    body.classList.toggle('left',data.left);
    body.classList.add('arrival');
    document.querySelector('#rail').style.height=data.height+'px';
    document.querySelector('#fish').style.width=data.width+'px';
    video.dataset.classic=String(data.classic);
    video.onloadeddata=()=>send('ready');
    video.onerror=()=>send('error');
    video.src=data.src;
    if(data.peekSrc){
      // Skip the standing lead-in. The surprise at 3.6s cues retraction.
      peek.onloadedmetadata=()=>{peek.currentTime=.68;};
      peek.src=data.peekSrc;
    }
    classicLift=data.classicLift;
    if(data.liftSrc)lift.src=data.liftSrc;
  });
  ipc.on('game:phase',(_,phase)=>{
    if(phase==='hidden' && body.classList.contains('peeking')){
      cleanup=setTimeout(()=>{stopPeek();if(!peek.error)peek.currentTime=.68;},510);
    }else stopPeek();
    body.classList.remove('arrival','open','peek','hidden');
    body.classList.add(phase);
    if(phase==='hidden')setTimeout(()=>{if(body.classList.contains('hidden'))video.pause();},520);
    else {
      if(phase==='peek' && peek.readyState>=2 && !peek.error){
        if(Math.abs(peek.currentTime-.68)>.06)peek.currentTime=.68;
        body.classList.add('peeking');
        void peek.play().catch(stopPeek);
        return;
      }
      // The default idle opens its eyes after the first blink.
      if(phase==='peek' && video.dataset.classic==='true' && video.duration>2.6)video.currentTime=1.97;
      void video.play().catch(()=>{});
    }
  });
  document.querySelector('button').onclick=()=>send('restore');
  // Keep pointer capture until release, even after the pointer leaves the edge window.
  let pointer=null;
  function point(e){
    // Some Chromium input paths report (0,0) throughout capture. Use local
    // coordinates only in that case, never sum a moving window's deltas.
    if(e.screenX===0 && e.screenY===0)return {x:window.screenX+e.clientX,y:window.screenY+e.clientY};
    return {x:e.screenX,y:e.screenY};
  }
  function report(action,e){
    ipc.send('inbox:game-dock',action,point(e));
  }
  grip.onpointerdown=e=>{
    if(e.button!==0 || pointer!==null)return;
    grip.setPointerCapture(e.pointerId);
    pointer=e.pointerId;
    const r=video.getBoundingClientRect();
    ipc.send('inbox:game-dock','drag',{...point(e),
      offsetX:r.left+r.width/2-e.clientX,offsetY:r.top+r.height/2-e.clientY});
  };
  grip.onpointermove=e=>{
    if(pointer!==e.pointerId)return;
    if(!(e.buttons&1))return grip.onpointerup(e);
    report('move',e);
  };
  grip.onpointerup=e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;report('drop',e);
  };
  grip.onpointercancel=grip.onlostpointercapture=e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;send('cancel');
  };
  ipc.on('game:drag',(_,active)=>{
    dragging=active;
    body.classList.toggle('dragging',active);
    if(!active){
      body.classList.remove('lifted');
      lift.pause();if(lift.readyState)lift.currentTime=cue();
      return;
    }
    if(!lift.src || lift.error)return;
    // Keep the idle frame underneath until a decoded drag frame is available.
    if(Math.abs(lift.currentTime-cue())>.08)lift.currentTime=cue();
    showLift();
    void lift.play().catch(()=>body.classList.remove('lifted'));
  });
});
