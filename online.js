const space='https://fashn-ai-fashn-vton-1-5.hf.space/gradio_api/'
let assistant,thread=[],waiting=false,progressText=''
let contextKey=''
function accessoryAnswer(msg){
 const shoes=/\b(shoes?|footwear|sneakers?|loafers?|boots?|heels?|sandals?)\b/i.test(msg)
 const watch=/\b(watch|watches|wristwatch)\b/i.test(msg)
 if(!shoes&&!watch)return ''
 const formal=/wedding|engagement|formal|office|reception|interview|shaadi/i.test(query+' '+msg+' '+thread.slice(-4).map(t=>t.content).join(' '))
 const outfit=look().filter(x=>!['Shoes','Accessory'].includes(x.category)).map(x=>x.name).join(' and ')||'your outfit'
 return [shoes&&'shoes',watch&&'watch'].filter(Boolean).map(type=>{
   const footwear=type==='shoes'
   const matches=items().filter(x=>footwear?x.category==='Shoes':x.category==='Accessory'&&/watch/i.test(x.name))
   const pick=matches.sort((a,b)=>formal?b.level-a.level:a.level-b.level)[0]
   const idea=footwear?(formal?'polished neutral loafers':'low-profile sneakers'):(formal?'a slim watch with a leather strap':'a simple everyday watch')
   if(!pick)return 'I can’t see '+(footwear?'any shoes':'a watch')+' in this wardrobe. For '+outfit+', consider '+idea+' if you have them. Add a photo to compare your own options.'
   return 'From '+(demo?'the sample wardrobe':'your wardrobe')+', I’d pair '+pick.name+' with '+outfit+'. '+(footwear?'Repeat the shoe colour in one other detail, such as a bag or belt.':'Keep other wrist accessories minimal so the watch stands out.')
 }).join(' ')
}
function talk(){
 const key=JSON.stringify([query,demo,look().map(x=>x.name),state.pref])
 if(contextKey!==key){clearTalk();contextKey=key}
 dlg.className='online salon'
 dlg.innerHTML=`<div class="spread"><small>✳ &nbsp; Kindred stylist</small><button onclick="dlg.close()">Close</button></div>
 <h2>Let’s style this.</h2>
 <div class="rail" tabindex="0" aria-label="Outfit pieces" role="group">${strip(look())}</div>
 <div id="thread" aria-live="polite"></div>
 <div class="actions">${['Dress it up','Relax it','Try another look'].map(x=>`<button onclick="suggest(this.textContent)">${x}</button>`).join('')}</div>
 <div id="thinking" role="status"></div>
 <form id="say"><textarea id="question" aria-label="Ask a styling question" required maxlength="350" placeholder="What should I wear tonight?"></textarea><button class="dark" id="send">Send</button></form>
 <div class="spread"><button onclick="clearTalk();talk()">Clear chat</button><details><summary>Stylist settings</summary><p class="muted">Wardrobe checks and quick looks run instantly. Open questions use an on-device model. It can suggest pieces you don’t own.</p><select aria-label="Chat model" id="size"><option value="135">Light · 137 MB</option><option value="360">Larger · 365 MB</option></select></details></div>`
 $('#size').value=sessionStorage.getItem('stylistSize')||'135'
 $('#size').onchange=e=>{sessionStorage.setItem('stylistSize',e.target.value);clearTalk();talk()}
 if(!dlg.open)dlg.showModal()
 renderChat()
 $('#say').onsubmit=e=>{
  e.preventDefault()
  let msg=$('#question').value.trim()
  if(waiting||!msg)return
  thread.push({role:'user',content:msg});waiting=true;progressText='Loading the local model…';$('#question').value='';renderChat()
  const direct=accessoryAnswer(msg)||grounded(msg)
  if(direct){thread.push({role:'assistant',content:direct});waiting=false;progressText='';renderChat();return}
  try{
   if(!assistant){
    assistant=new Worker('stylist.mjs?size='+$('#size').value,{type:'module'})
    assistant.onerror=chatError
    assistant.onmessage=({data})=>{
     if(data.error||(!data.reply&&!data.status))return chatError()
     if(data.status){progressText=data.status}else{thread.push({role:'assistant',content:checkedTip(data.reply)});waiting=false;progressText=''}
     renderChat()
    }
   }
   assistant.postMessage([{role:'system',content:'You are a fashion stylist. Explain how to style the current outfit in two short sentences. Use only the supplied garment names. Avoid brand names and shopping lists. Current occasion: '+(query||'everyday')+'. Current outfit: '+look().map(a=>a.name).join(', ')+'. Available wardrobe: '+items().slice(0,15).map(a=>a.name).join(', ')+'. Preferences: '+state.pref.slice(0,180)},...thread.slice(-5).map(({role,content})=>({role,content}))])
  }catch{chatError()}
 }
}
function clearTalk(){assistant?.terminate();assistant=null;thread=[];waiting=false;progressText=''}
function chatError(){assistant?.terminate();assistant=null;waiting=false;progressText='Could not start the model. Check your connection and available memory, then retry in an updated browser.';let old=thread.pop();if($('#question')&&old)$('#question').value=old.content;renderChat()}
function renderChat(){
 if(!dlg.open||!$('#thread'))return
 $('#thread').innerHTML=thread.length?thread.map((t,i)=>`<div class="note ${t.role}">${esc(t.content)}${t.pieces?`<div class="rail" tabindex="0" aria-label="Outfit pieces" role="group">${strip(t.pieces)}</div><button onclick="applySuggestion(${i})">Wear this look →</button>`:''}</div>`).join(''):`<div class="welcome">I’d build around <b>${esc(look()[0]?.name||'a favourite')}</b>. What’s the mood?</div>`
 dlg.querySelectorAll('.actions button').forEach(b=>b.disabled=waiting)
 $('#thread').scrollTop=$('#thread').scrollHeight;$('#thinking').textContent=progressText;$('#send').disabled=waiting
}
async function remoteFit(){
 const clothes=[...new Set([...look(),...items()])].filter(x=>['Top','Layer','Bottom','One-piece'].includes(x.category))
 dlg.className='online'
 if(demo||!clothes.length||!state.photo){
  dlg.innerHTML='<small>Virtual fitting room</small><h2>Use your own photos</h2><p>Add a front-facing portrait in Profile and a separate garment photo. Choose your outfit in Studio, then open AI try-on.</p><div class="row"><button id="nextFit" class="dark"></button><button onclick="dlg.close()">Back</button></div>'
  $('#nextFit').textContent=!state.photo?'Add portrait':demo&&state.items.length?'Use my wardrobe':'Add garment'
  $('#nextFit').onclick=()=>{dlg.close();if(!state.photo)go('Profile');else if(demo&&state.items.length){demo=false;reset();studio()}else upload()}
  dlg.showModal();return
 }
 const portrait=state.photo
 let ctrl
 dlg.innerHTML=`<div class="spread"><small>Kindred</small><button onclick="dlg.close()">Close</button></div><h2>Virtual fitting room</h2><div class="row"><img class="pair" src="${portrait}"><img class="pair" id="garment"></div>
 <label for="choice">Garment</label><select id="choice">${clothes.map((a,i)=>`<option value="${i}">${esc(a.name)}</option>`).join('')}</select>
 <button id="deviceFit" class="dark wide bar">Try on privately</button>
 <div class="muted">2D preview with AI pose and lighting · No account or photo upload. First use downloads up to 31 MB. Use a flat garment on a white background.</div>
 <details id="cloud"><summary>Realistic try-on · FASHN AI</summary>
 <label for="kind">Garment photo</label><select id="kind"><option value="flat-lay">Garment alone</option><option value="model">Worn by a person</option></select>
 <p class="muted">Face the camera with arms apart. Use a clear, evenly lit garment photo with the full design visible. Results can change patterns, fit and identity. Free shared GPU capacity is limited. Processing may take several minutes.</p>
 <label class="muted"><input type="checkbox" id="agree"> I have permission to send these two photos to the public <a href="https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5" target="_blank" rel="noopener">FASHN demo on Hugging Face</a>. Files may be cached and accessible by URL. I’m comfortable sharing them.</label>
 <button class="dark wide bar" id="create" disabled>Generate try-on</button><div id="status" role="status"></div></details>
 <details id="personal"><summary>Use your free Hugging Face account</summary>
 <p>Sign in on the <a href="https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5" target="_blank" rel="noopener noreferrer">official FASHN demo ↗</a>. Upload the same photos there, select the garment type and download your result. The public demo may cache photos and has usage limits.</p>
 <p>Return here to compare the print and repair details privately.</p>
 <label for="importFit">Import finished try-on</label><input style="display:block;width:100%" id="importFit" type="file" accept="image/jpeg,image/png,image/webp"></details>
`
 dlg.showModal()
 const choice=$('#choice'),kind=$('#kind'),agree=$('#agree'),create=$('#create'),status=$('#status')
 $('#deviceFit').onclick=()=>{ctrl?.abort();fitDevice(portrait,clothes[choice.selectedIndex])}
 function update(){ $('#garment').src=clothes[choice.selectedIndex].src;agree.checked=false;create.disabled=true }
 update();choice.onchange=update;kind.onchange=update;agree.onchange=()=>create.disabled=!agree.checked
 dlg.addEventListener('close',()=>ctrl?.abort(),{once:true})
 function showResult(result,a){
   dlg.innerHTML='<div class="spread"><small>AI preview</small><button onclick="dlg.close()">Close</button></div><div id="repair" hidden></div><div id="resultTools"><img id="rendered" alt="Try-on result"><img hidden id="referenceFabric" alt="Original garment"><button id="compareFabric" aria-pressed="false">Compare garment</button><div class="row"><button id="fix">Restore print</button><button id="undo" hidden>Undo</button><button id="flip">Original</button><button id="export">Download</button><button id="keep" class="dark">Save look</button></div></div>'
   $('#rendered').src=result
   const reference=$('#referenceFabric')
   reference.src=a.original||a.src
   $('#compareFabric').onclick=e=>{
    reference.hidden=!reference.hidden
    e.currentTarget.setAttribute('aria-pressed',String(!reference.hidden))
    e.currentTarget.textContent=reference.hidden?'Compare garment':'Hide garment'
    if(!reference.hidden)reference.scrollIntoView({block:'nearest'})
   }
   const initial=result
   function updatePic(next){result=next;$('#rendered').src=result;$('#flip').textContent='Original';$('#undo').hidden=result===initial}
   $('#fix').onclick=()=>repairOnline(result,{...a,src:reference.src},updatePic)
   $('#undo').onclick=()=>updatePic(initial)
   $('#flip').onclick=e=>{let after=$('#rendered').src===result;$('#rendered').src=after?portrait:result;e.target.textContent=after?'Generated':'Original'}
   $('#export').onclick=()=>download(result)
   $('#keep').onclick=()=>{state.saved.unshift({q:query||'Virtual fitting',demo:false,names:'AI preview · '+a.name,image:result});persist(()=>tip('Saved in this browser'));dlg.close()}
 }
 $('#importFit').onchange=async e=>{
  const file=e.target.files[0],a=clothes[choice.selectedIndex]
  if(!file)return
  try{
   const result=await reduce(file,true)
   if(e.target.isConnected&&dlg.open&&a===clothes[choice.selectedIndex])showResult(result,a)
  }catch{tip('Choose a JPG, PNG or WebP result.')}
 }
 create.onclick=async()=>{
  if(!agree.checked)return
  ctrl=new AbortController()
  const signal=ctrl.signal,a=clothes[choice.selectedIndex]
  const start=Date.now(),timer=setInterval(()=>create.textContent='Generating · '+Math.floor((Date.now()-start)/1000)+'s',1000)
  create.textContent='Sending photos…'
  const timeout=setTimeout(()=>ctrl.abort(),420000)
  $('#importFit').disabled=choice.disabled=agree.disabled=kind.disabled=create.disabled=true
  status.textContent='Keep this tab open while the shared GPU processes your request.';status.scrollIntoView({block:'nearest'})
  try{
   async function request(path,options={}){
    let r=await fetch(space+path,{...options,signal,credentials:'omit',referrerPolicy:'no-referrer'})
    if(r.status===429)throw Error('quota')
    if(!r.ok)throw Error('Service response '+r.status)
    return r
   }
   let form=new FormData()
   for(let [i,s] of [portrait,a.src].entries()){
    const blob=await (await fetch(s)).blob()
    form.append('files',blob,i+(blob.type==='image/png'?'.png':'.jpg'))
   }
   let paths=await(await request('upload',{method:'POST',body:form})).json()
   let data=[...paths.map(path=>({path,meta:{_type:'gradio.FileData'}})),({'Bottom':'bottoms','One-piece':'one-pieces'})[a.category]||'tops',kind.value,50,1.5,42,true]
   const session_hash=crypto.randomUUID().replaceAll('-','')
   const settings=await(await request('../config')).json()
   const fn_index=settings.dependencies.find(d=>d.api_name==='try_on')?.id
   if(fn_index==null)throw Error('busy')
   const job=await(await request('queue/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,fn_index,session_hash})})).json()
   if(!job.event_id)throw Error('busy')
   const stream=await(await request('queue/data?session_hash='+session_hash)).text()
   const end=stream.split(/\r?\n/).filter(x=>x.startsWith('data: {')).map(x=>JSON.parse(x.slice(6))).find(x=>x.event_id===job.event_id&&x.msg==='process_completed')
   if(!end?.success)throw Error(/quota|runs limit/i.test(stream)?'quota':'busy')
   const image=end.output.data[0]
   const url=image.url||(image.path&&space+'file='+encodeURI(image.path))
   if(!url.startsWith(space+'file='))throw Error()
   let file=await(await request(url.slice(space.length))).blob()
   let result=await reduce(file,true)
   if(signal.aborted)return
   showResult(result,a)
  }catch(e){
   create.textContent='Generate try-on';status.textContent=e.message==='quota'?'Generation unavailable. Free GPU limit reached. Try later or use your own account below.':'Generation unavailable. The free service may be busy, offline or out of quota. Check your connection and try later.'
   if(signal.aborted&&!status.isConnected)return
   if(!dlg.open)return
   $('#personal').open=true
   let fallback=document.createElement('button');fallback.textContent='Use manual photo preview'
   fallback.onclick=()=>{dlg.close();looks=[[a]];idx=selected=0;positions={};trying=true;studio()}
   status.append(document.createElement('br'),fallback)
   $('#importFit').disabled=choice.disabled=agree.disabled=kind.disabled=false;agree.checked=false
  }finally{clearInterval(timer);clearTimeout(timeout)}
 }
}

function tidy(text){
 const plain=text.replaceAll('**','').trim()
 const end=Math.max(plain.lastIndexOf('. '),plain.lastIndexOf('! '),plain.lastIndexOf('? '))
 return end>30&&!/[.!?]$/.test(plain)?plain.slice(0,end+1):plain
}

function checkedTip(response){
 const text=tidy(response)
 const pieces=look()
 const mismatch=pieces.find(piece=>{
   const hue=hueOf(piece)
   const noun=piece.name.toLowerCase().match(/[a-z]+/g)?.at(-1)
   if(!noun||!hue)return false
   return Array.from(intent(text).matchAll(/\b(black|white|grey|red|blue|purple|green|teal|brown|pink|beige|orange|yellow)\s+([a-z]+)/g))
    .some(m=>m[2]===noun&&m[1]!==hue)
 })
 if(!mismatch)return text
 const casual=/casual|relax|weekend/i.test(thread.at(-1)?.content||'')
 const finishing=casual?'Choose clean sneakers and keep accessories simple.':'Try polished shoes and one subtle accessory for a dressier finish.'
 const detail=/cardigan|jacket|blazer/i.test(mismatch.name)?(casual?'Wear it open over a plain tee with straight jeans.':'Wear it over a plain, light base with tailored trousers.'):mismatch.category==='Bottom'?'Pair it with a solid top and tuck in the front to define the waist.':'Let it be the focal point and keep the other pieces neutral.'
 return 'Styling suggestion for '+mismatch.name+': '+detail+' '+finishing
}
