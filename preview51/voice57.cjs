const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--autoplay-policy=no-user-gesture-required']});
 try{
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:8176/manifest.webmanifest');
 console.log(await page.evaluate(async()=>{
   const context=new AudioContext(),sources=[],streams=[],rooms=[],apps=[],pcs=[],audios=[];
   const Audio0=Audio;
   window.Audio=class extends Audio0{constructor(){super();audios.push(this);this.muted=true}};
   Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
     const dest=context.createMediaStreamDestination(),src=context.createOscillator();
     src.connect(dest);src.start();sources.push(src);streams.push(dest.stream);return dest.stream
   }});
   const check=(v,s)=>{if(!v)throw Error(s)};
   for(let i=0;i<2;i++){
     const remote=1-i,peerId='p'+i,userId='u'+i,meta={peerId,userId};
     const pc=new RTCPeerConnection({iceServers:[]});pcs.push(pc);
     const room={getUsers:()=>({['u'+remote]:{peerIds:['p'+remote,'p2']}}),
       makeAction:()=>({onMessage:fn=>room.signal=fn,send:async(data,o)=>{
          check(o.target==='p'+remote,'wrong recipient');rooms[remote].signal(data,meta)
       }}),onPeerStream:fn=>room.stream=fn,
       addStream:async(s,o)=>{check(o.target==='p'+remote,'bad audio recipient');room.metadata=o.metadata;room.sender=pc.addTrack(s.getAudioTracks()[0],s)},
       removeStream:()=>pc.removeTrack(room.sender)};
     pc.ontrack=e=>room.stream(e.streams[0],{userId:'u'+remote,peerId:'p'+remote,metadata:rooms[remote].metadata});
     pc.onicecandidate=e=>{if(e.candidate)pcs[remote].addIceCandidate(e.candidate)};
     rooms.push(room);
     const mod=await import('/call57.js?phone='+i);mod.connectCalls(room,new Map([['u'+remote,{name:'test'}]]));apps.push(mod.currentCall())
   }
   apps[0].dial('u1');check(apps[1].state.phase==='incoming'&&!streams.length,'microphone before consent');
   apps[1].accept();await new Promise(r=>setTimeout(r,150));check(streams.length===2,'no audio tracks');
   await pcs[0].setLocalDescription(await pcs[0].createOffer());await pcs[1].setRemoteDescription(pcs[0].localDescription);
   await pcs[1].setLocalDescription(await pcs[1].createAnswer());await pcs[0].setRemoteDescription(pcs[1].localDescription);
   await new Promise(r=>setTimeout(r,1500));check(apps.every(a=>a.state.phase==='live'),'not live');
   for(const pc of pcs){const stats=await pc.getStats();check([...stats.values()].some(v=>v.type==='inbound-rtp'&&v.packetsReceived>0),'no packets')}
   apps[0].end();check(apps.every(a=>!a.state)&&streams.every(s=>s.getTracks()[0].readyState==='ended'),'not hung up');
   pcs.forEach(pc=>pc.close());sources.forEach(s=>s.stop());await context.close();
   return 'PASS isolated signaling, two-way WebRTC with oscillator audio, hangup';
 }))
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
