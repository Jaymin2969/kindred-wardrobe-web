const space='https://fashn-ai-fashn-vton-1-5.hf.space/gradio_api/'
let assistant,thread=[],waiting=false,progressText=''
function talk(){
 dlg.className='online'
 dlg.innerHTML=`<div class="spread"><small>Kindred · AI stylist</small><button onclick="dlg.close()">Close</button></div><h2>Ask your stylist</h2><div class="muted">On-device chat · SmolLM2 downloads about 137 MB on first use. Your stylist sees item names and the occasion, not your photos. AI suggestions can include items you do not own.</div><div class="note"><b>${demo?"Current sample look":"Selected from your wardrobe"}</b><br>${look().map(a=>esc(a.name)).join(" · ")}</div><div id="thread"></div><div id="thinking" role="status"></div><form id="say"><textarea id="question" required maxlength="350" placeholder="How can I dress this up for dinner?"></textarea><div class="spread"><button class="dark" id="send">Send</button><button type="button" onclick="clearTalk();talk()">Clear chat</button></div></form>`
 if(!dlg.open)dlg.showModal()
 renderChat()
 $('#say').onsubmit=e=>{
  e.preventDefault()
  let msg=$('#question').value.trim()
  if(waiting||!msg)return
  thread.push({role:'user',content:msg});waiting=true;progressText='Loading the local model…';$('#question').value='';renderChat()
  try{
   if(!assistant){
    assistant=new Worker('stylist.mjs',{type:'module'})
    assistant.onerror=chatError
    assistant.onmessage=({data})=>{
     if(data.error||(!data.reply&&!data.status))return chatError()
     if(data.status){progressText=data.status}else{thread.push({role:'assistant',content:tidy(data.reply)});waiting=false;progressText=''}
     renderChat()
    }
   }
   assistant.postMessage([{role:'system',content:'You are a fashion stylist. Explain how to style the current outfit in two short sentences. Use only the supplied garment names. Avoid brand names and shopping lists. Current occasion: '+(query||'everyday')+'. Current outfit: '+look().map(a=>a.name).join(', ')+'. Available wardrobe: '+items().slice(0,15).map(a=>a.name).join(', ')+'. Preferences: '+state.pref.slice(0,180)},...thread.slice(-5)])
  }catch{chatError()}
 }
}
function clearTalk(){assistant?.terminate();assistant=null;thread=[];waiting=false;progressText=''}
function chatError(){assistant?.terminate();assistant=null;waiting=false;progressText='Could not start the model. Check your connection and available memory, then retry in an updated browser.';thread.pop();renderChat()}
function renderChat(){
 if(!$('#thread'))return
 $('#thread').innerHTML=thread.map(t=>'<div class="note"><b>'+(t.role==='user'?'You':'Stylist')+'</b><br>'+esc(t.content)+'</div>').join('')
 $('#thread').scrollTop=$('#thread').scrollHeight;$('#thinking').textContent=progressText;$('#send').disabled=waiting
}
async function remoteFit(){
 const clothes=look().filter(x=>['Top','Layer','Bottom','One-piece'].includes(x.category))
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
 update();choice.onchange=update;agree.onchange=()=>create.disabled=!agree.checked
 dlg.addEventListener('close',()=>ctrl?.abort(),{once:true})
 create.onclick=async()=>{
  if(!agree.checked)return
  ctrl=new AbortController()
  const signal=ctrl.signal,a=clothes[choice.selectedIndex]
  const start=Date.now(),timer=setInterval(()=>status.textContent='Waiting for the shared GPU · '+Math.floor((Date.now()-start)/1000)+'s',1000)
  const timeout=setTimeout(()=>ctrl.abort(),420000)
  choice.disabled=agree.disabled=kind.disabled=create.disabled=true
  status.textContent='Sending selected images…'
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
   status.textContent='Generation unavailable. The free service may be busy, offline or out of quota. Check your connection and try later.'
   choice.disabled=agree.disabled=kind.disabled=false;agree.checked=false
  }finally{clearInterval(timer);clearTimeout(timeout)}
 }
}

function tidy(text){
 const plain=text.replaceAll('**','').trim()
 const end=Math.max(plain.lastIndexOf('. '),plain.lastIndexOf('! '),plain.lastIndexOf('? '))
 return end>30&&!/[.!?]$/.test(plain)?plain.slice(0,end+1):plain
}
