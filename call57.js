// One consented, targeted audio stream per caller. No microphone before a user gesture.
let api=null;
export const currentCall=()=>api;
export function connectCalls(room,peers){
 api?.dispose();
 const signal=room.makeAction('voice57');
 const audio=new Audio();audio.autoplay=true;
 let call=null,timer,stream,disposed=false;
 const notify=()=>window.dispatchEvent(new Event('phone57'));
 const send=(c,type)=>signal.send({type,nonce:c.nonce},{target:c.peer}).catch(()=>{if(call===c)end(false)});
 function end(tell=true){
   const old=call;call=null;clearTimeout(timer);
   if(stream){
     stream.getTracks().forEach(t=>t.stop());
     try{room.removeStream(stream,{target:old?.peer})}catch{}
     stream=null;
   }
   audio.pause();audio.srcObject=null;
   if(old&&tell)send(old,'end');
   notify();
 }
 async function start(c){
   if(call!==c||disposed)return;
   c.phase='connecting';notify();
   try{
     const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
     if(call!==c||disposed){s.getTracks().forEach(t=>t.stop());return}
     stream=s;
     if(c.incoming)await send(c,'accept');
     if(call!==c||disposed)return;
     await room.addStream(s,{target:c.peer,metadata:{nonce:c.nonce}});
     if(call!==c||disposed)return;
     if(c.pending){listen(c.pending);delete c.pending}
     if(c===call&&audio.srcObject){clearTimeout(timer);c.phase='live';notify()}
   }catch{
     if(c===call){
       end();
       const el=document.getElementById('toast');
       if(el){el.textContent='เปิดไมโครโฟนหรือเชื่อมต่อสายไม่ได้ ลองตรวจสิทธิ์ไมโครโฟน';el.style.opacity=1;setTimeout(()=>{el.style.opacity=0},4000)}
     }
   }
 }
 function ring(id,nonce,incoming,peer){
   if(!peer)return;
   call={id,peer,nonce,incoming,phase:incoming?'incoming':'ringing',name:peers.get(id).name};
   timer=setTimeout(()=>end(),45000);notify();
   if(!incoming)send(call,'ring');
 }
 const offMsg=signal.onMessage((m,{userId:id,peerId:peer})=>{
   if(disposed||!peer||!peers.has(id)||typeof m?.nonce!=='string'||m.nonce.length>50)return;
   if(m.type==='ring'){if(!call)ring(id,m.nonce,true,peer);else send({id,peer,nonce:m.nonce},'end');return}
   if(call?.id!==id||call.peer!==peer||call.nonce!==m.nonce)return;
   if(m.type==='end')end(false);
   else if(m.type==='accept'&&call.phase==='ringing')start(call);
 });
 function listen(s){
   audio.srcObject=s;audio.play().catch(notify);
   if(stream&&call?.phase==='connecting'){clearTimeout(timer);call.phase='live';notify()}
 }
 const offStream=room.onPeerStream((s,{userId,peerId,metadata})=>{
   if(disposed||!call||userId!==call.id||peerId!==call.peer||metadata?.nonce!==call.nonce||!s.getAudioTracks().length)return;
   if(call.phase==='ringing'){call.pending=s;return}
   if(call.phase==='connecting')listen(s);
 });
 const stop=()=>end();
 const unbind=room.onPeerLeave?.(({peerId})=>{if(call?.peer===peerId)end(false)});
 window.addEventListener('pagehide',stop);
 api={get state(){return call},peers,dial(id){if(!call&&peers.has(id))ring(id,crypto.randomUUID(),false,room.getUsers()[id]?.peerIds?.[0])},
   accept(){if(call?.phase==='incoming')start(call)},play(){audio.play().catch(()=>{})},
   end:stop,left(id){if(call?.id===id)end(false)},dispose(){disposed=true;if(typeof offMsg==='function')offMsg();if(typeof offStream==='function')offStream();if(typeof unbind==='function')unbind();window.removeEventListener('pagehide',stop);end(false);api=null}};
 notify();
}
