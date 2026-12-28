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
 dlg.className='online'
 dlg.innerHTML=`<div class="spread"><small>Kindred · AI stylist</small><button onclick="dlg.close()">Close</button></div><h2>Ask your stylist</h2><div class="muted">On-device chat · SmolLM2 downloads about 137 MB on first use. Your stylist sees item names and the occasion, not your photos. AI suggestions can include items you do not own.</div><div class="note"><b>${demo?"Current sample look":"Selected from your wardrobe"}</b><br>${look().map(a=>esc(a.name)).join(" · ")}</div><div id="thread"></div><div id="thinking" role="status"></div><form id="say"><textarea id="question" required maxlength="350" placeholder="How can I dress this up for dinner?"></textarea><div class="spread"><button class="dark" id="send">Send</button><button type="button" onclick="clearTalk();talk()">Clear chat</button></div></form>`
 if(!dlg.open)dlg.showModal()
 renderChat()
 $('#say').onsubmit=e=>{
  e.preventDefault()
  let msg=$('#question').value.trim()
  if(waiting||!msg)return
  thread.push({role:'user',content:msg});waiting=true;progressText='Loading the local model…';$('#question').value='';renderChat()
  const grounded=accessoryAnswer(msg)
  if(grounded){thread.push({role:'assistant',content:grounded});waiting=false;progressText='';renderChat();return}
  try{
   if(!assistant){
    assistant=new Worker('stylist.mjs',{type:'module'})
    assistant.onerror=chatError
    assistant.onmessage=({data})=>{
     if(data.error||(!data.reply&&!data.status))return chatError()
     if(data.status){progressText=data.status}else{thread.push({role:'assistant',content:checkedTip(data.reply)});waiting=false;progressText=''}
     renderChat()
    }
   }
   assistant.postMessage([{role:'system',content:'You are a fashion stylist. Explain how to style the current outfit in two short sentences. Use only the supplied garment names. Avoid brand names and shopping lists. Current occasion: '+(query||'everyday')+'. Current outfit: '+look().map(a=>a.name).join(', ')+'. Available wardrobe: '+items().slice(0,15).map(a=>a.name).join(', ')+'. Preferences: '+state.pref.slice(0,180)},...thread.slice(-5)])
  }catch{chatError()}
 }
}
function clearTalk(){assistant?.terminate();assistant=null;thread=[];waiting=false;progressText=''}
function chatError(){assistant?.terminate();assistant=null;waiting=false;progressText='Could not start the model. Check your connection and available memory, then retry in an updated browser.';let old=thread.pop();if($('#question')&&old)$('#question').value=old.content;renderChat()}
function renderChat(){
 if(!dlg.open||!$('#thread'))return
 $('#thread').innerHTML=thread.map(t=>'<div class="note"><b>'+(t.role==='user'?'You':'Stylist')+'</b><br>'+esc(t.content)+'</div>').join('')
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
 dlg.innerHTML=`<div class="spread"><small>FASHN VTON 1.5</small><button onclick="dlg.close()">Close</button></div><h2>Virtual fitting room</h2><div class="row"><img class="pair" src="${portrait}"><img class="pair" id="garment"></div>
 <label>Garment</label><select id="choice">${clothes.map((a,i)=>`<option value="${i}">${esc(a.name)}</option>`).join('')}</select>
 <label>Garment photo</label><select id="kind"><option value="flat-lay">Garment alone</option><option value="model">Worn by a person</option></select>
 <p class="muted">One garment per render. Results can change patterns, fit and identity. Free shared GPU capacity is limited. Processing may take several minutes.</p>
 <label class="muted"><input type="checkbox" id="agree"> I have permission to send these two photos to the public <a href="https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5" target="_blank" rel="noopener">FASHN demo on Hugging Face</a>. Files may be cached and accessible by URL. I’m comfortable sharing them.</label>
 <button class="dark wide bar" id="create" disabled>Generate try-on</button><div id="status" role="status"></div>`
 dlg.showModal()
 const choice=$('#choice'),kind=$('#kind'),agree=$('#agree'),create=$('#create'),status=$('#status')
 function update(){ $('#garment').src=clothes[choice.selectedIndex].src;agree.checked=false;create.disabled=true }
 update();choice.onchange=update;kind.onchange=update;agree.onchange=()=>create.disabled=!agree.checked
 dlg.addEventListener('close',()=>ctrl?.abort(),{once:true})
 create.onclick=async()=>{
  if(!agree.checked)return
  ctrl=new AbortController()
  const signal=ctrl.signal,a=clothes[choice.selectedIndex]
  const start=Date.now(),timer=setInterval(()=>create.textContent='Generating · '+Math.floor((Date.now()-start)/1000)+'s',1000)
  create.textContent='Sending photos…'
  const timeout=setTimeout(()=>ctrl.abort(),420000)
  choice.disabled=agree.disabled=kind.disabled=create.disabled=true
  status.textContent='Keep this tab open while the shared GPU processes your request.';status.scrollIntoView({block:'nearest'})
  try{
   async function request(path,options={}){
    let r=await fetch(space+path,{...options,signal,credentials:'omit',referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error('Service response '+r.status)
    return r
   }
   let form=new FormData()
   for(let [i,s] of [portrait,a.src].entries())form.append('files',await (await fetch(s)).blob(),i+'.jpg')
   let paths=await(await request('upload',{method:'POST',body:form})).json()
   let data=[...paths.map(path=>({path,meta:{_type:'gradio.FileData'}})),({'Bottom':'bottoms','One-piece':'one-pieces'})[a.category]||'tops',kind.value,30,1.5,42,true]
   let job=await(await request('call/try_on',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})})).json()
   if(!job.event_id)throw Error()
   let stream=await(await request('call/try_on/'+encodeURIComponent(job.event_id))).text()
   let event=stream.match(/event: complete\s+data: ([^\n]+)/)
   if(!event)throw Error()
   let url=JSON.parse(event[1])[0].url
   if(!url.startsWith(space+'file='))throw Error()
   let file=await(await request(url.slice(space.length))).blob()
   let result=await reduce(file)
   if(signal.aborted)return
   dlg.innerHTML='<div class="spread"><small>AI preview</small><button onclick="dlg.close()">Close</button></div><img id="rendered"><div class="row"><button id="flip">Original</button><button id="export">Download</button><button id="keep" class="dark">Save look</button></div>'
   $('#rendered').src=result
   $('#flip').onclick=e=>{let after=$('#rendered').src===result;$('#rendered').src=after?portrait:result;e.target.textContent=after?'Generated':'Original'}
   $('#export').onclick=()=>download(result)
   $('#keep').onclick=()=>{state.saved.unshift({q:query||'Virtual fitting',demo:false,names:'AI preview · '+a.name,image:result});persist();dlg.close();tip('Saved in this browser')}
  }catch(e){
   create.textContent='Generate try-on';status.textContent='Generation unavailable. The free service may be busy, offline or out of quota. Check your connection and try later.'
   choice.disabled=agree.disabled=kind.disabled=false;agree.checked=false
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
