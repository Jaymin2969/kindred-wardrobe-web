const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog'),cats=['Top','Bottom','One-piece','Layer','Shoes','Accessory'],styles=['Casual','Smart casual','Dressy']
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const options=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')
let db,state={items:[],saved:[],photo:'',pref:'',pose:null},tab='Studio',demo=true,looks=[],idx=0,query='',filter='All',trying=false,positions={},selected=0,timer,frame=0,pin='',ref='',refVec=null
const items=()=>demo?samples:state.items,look=()=>looks[idx]||(demo?sampleLook():items().slice(0,4))
const tip=m=>{$('#toast').hidden=false;$('#toast').textContent=m;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,4000)}
let req=indexedDB.open('kindred',1)
req.onupgradeneeded=()=>req.result.createObjectStore('closet')
req.onsuccess=()=>{db=req.result;let r=db.transaction('closet').objectStore('closet').get(1);r.onsuccess=()=>{if(r.result)state=r.result;demo=!state.items.length;go('Studio')}}
function persist(done){let t=db.transaction('closet','readwrite');t.objectStore('closet').put(state,1);if(done)t.oncomplete=done;t.onabort=()=>alert('Storage full. Changes could not be saved.')}
function reset(){selected=0;looks=[];idx=0;trying=false;positions={};pin=''}
function go(t){main.className='';tab=t;filter='All';render();scrollTo(0,0)}
function render(){
 $('nav').innerHTML=['Studio','Wardrobe','Saved','Profile'].map(t=>`<button class="${tab===t?'on':''}" onclick="go('${t}')">${t}</button>`).join('')
 if(!state.photo&&tab==='Studio')trying=false;if(tab==='Studio')studio()
 if(tab==='Wardrobe')closet()
 if(tab==='Saved')main.innerHTML=`<h1>Saved looks</h1>${!state.saved.length?'<p>Save a look in Studio to revisit it here.</p>':''}<div class="grid">${state.saved.map((s,i)=>`<div class="tile"><img src="${s.image}"><b>${esc(s.q)}</b><p class="muted">${s.demo?'Sample · ':''}${esc(s.names)}</p><div class="row"><button onclick="download(state.saved[${i}].image)">Export</button><button onclick="state.saved.splice(${i},1);persist();render()">Remove</button></div></div>`).join('')}</div>`
 if(tab==='Profile')profile();navArt();personalise()
}
function closet(){main.innerHTML=`<small>${state.items.length} personal pieces</small><h1>Your wardrobe</h1><p>One piece per photo works best. Add several at once if you like.</p><div class="row chips">${['All',...cats].map(c=>`<button class="${filter===c?'on':''}" onclick="filter='${c}';closet()">${c}</button>`).join('')}</div><div class="grid"><button onclick="upload()" style="min-height:180px;border-style:dashed">＋ Add a piece</button>${state.items.map((a,i)=>filter==='All'||filter===a.category?`<button class="tile" onclick="edit(${i})"><img src="${a.src}"><b>${esc(a.name)}</b><br>${a.category} · ${styles[a.level]}</button>`:'').join('')}</div><button class="dark" onclick="demo=!state.items.length;reset();go('Studio')">Style an outfit →</button>`}
function img(src){return new Promise((ok,no)=>{let a=new Image;a.onload=()=>ok(a);a.onerror=no;a.src=src})}
async function reduce(f,detail=false){
 let u=URL.createObjectURL(f),a=await img(u);URL.revokeObjectURL(u)
 let c=document.createElement('canvas'),k=Math.min(1,1200/Math.max(a.width,a.height));c.width=a.width*k;c.height=a.height*k
 let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(a,0,0,c.width,c.height);return detail?c.toDataURL('image/png'):c.toDataURL('image/jpeg',.95)
}
async function analyze(src){
 let tone=await palette(src)
 return {name:tone?tone+' ':'',vector:['red','blue','green','black','white','grey','teal','orange','brown','purple','yellow','beige','pink'].map(c=>c===tone?1:0)}
}
let queue=[]
function upload(){$('#files').click()}
$('#files').onchange=e=>{queue=Array.from(e.target.files);e.target.value='';next()}
async function next(){
 if(!queue.length)return go('Wardrobe')
 dlg.innerHTML='<p>Reading colours…</p>';dlg.showModal()
 let original;try{original=await reduce(queue.shift(),true)}catch{dlg.close();alert('Use a JPG, PNG or WebP photo.');return next()}
 let data;try{data=await analyze(original)}catch{}
 if(!dlg.open)return
 edit(-1,{original,tone:await palette(data?.cut||original),...data,src:data?.cut||original,name:data?.name||'',category:data?.category||'Top',id:Date.now()+'',level:1})
}
function edit(i,a=state.items[i]){
 dlg.innerHTML=`<form><div class="spread"><small>${i<0?'Name and classify':'Edit piece'}</small><button type="button" onclick="dlg.close();queue=[]">Close</button></div><img class="photo" src="${a.src}">${a.cut?`<label><input type="checkbox" id="cut" ${a.src===a.cut?'checked':''}> Remove background</label>`:'Check the colour and add the garment name.'}<label for="name">Name and colour</label><input required maxlength="65" id="name" placeholder="Navy linen shirt" value="${esc(a.name)}"><label for="cat">Category</label><select id="cat">${options(cats,a.category)}</select><label for="style">Style</label><select id="style">${options(styles,styles[a.level])}</select><div class="row bar"><button class="dark">Save piece</button><button type="button" id="remove">${i<0?'Skip':'Delete'}</button></div></form>`
 if(a.cut)$('#cut').onchange=e=>$('.photo').src=e.target.checked?a.cut:a.original
 $('#remove').onclick=()=>{dlg.close();if(i<0)return next();state.items.splice(i,1);persist();reset();demo=!state.items.length;closet()}
 $('form').onsubmit=e=>{e.preventDefault();let b={...a,src:$('.photo').src,name:$('#name').value,category:$('#cat').value,level:$('#style').selectedIndex};state.items[i<0?state.items.length:i]=b;persist();dlg.close();demo=false;reset();next()}
 if(!dlg.open)dlg.showModal()
}
function silhouette(){
 let p=state.pose
 if(state.line&&state.line!=='Use photo landmarks')return state.line
 if(!p||[11,12,23,24,27,28].some(i=>p[i].visibility<.65))return 'Balanced'
 let mid=i=>(p[i].y+p[i+1].y)/2
 let ratio=(mid(23)-mid(11))/(mid(27)-mid(11))
 return ratio>.44?'Longer leg line':ratio<.37?'Longer torso line':'Balanced'
}
function profile(){
 main.innerHTML=`<div style="max-width:580px;margin:auto"><h1>Your profile</h1><p>Use a front-facing, full-length photo in fitted clothing, with your arms slightly apart. Position and resize garments manually. </p>${state.photo?`<img class="photo" style="height:320px" src="${state.photo}"><p>${state.pose?'Pose detected':'Manual positioning'}</p>`:''}<div class="row"><button onclick="$('#portrait').click()">${state.photo?'Replace':'Add'} photo</button>${state.photo?`<button onclick="state.photo='';state.pose=null;trying=false;persist();profile()">Remove photo</button>`:''}</div><label for="line">Preferred silhouette</label><select id="line" onchange="state.line=this.value;persist()">${options(["Balanced","Longer leg line","Longer torso line","Relaxed silhouette"],state.line)}</select><p class="muted">Choose a preferred styling effect.</p><label for="pref">Style and fit preferences</label><textarea id="pref" placeholder="Relaxed fits, rich colours, soft fabrics…">${esc(state.pref)}</textarea><button class="dark" onclick="state.pref=$('#pref').value;persist();go('Studio')">Save & return</button><hr><p class="muted">Photos and saved looks stay in this browser. Chat and on-device fitting run in your browser. Only optional cloud try-on sends the two selected images to an external service, with your consent. Each device has its own wardrobe. Removing a piece or photo leaves saved snapshots intact.</p><button onclick="if(confirm('Erase this browser’s entire wardrobe, profile and saved images?')){clearTalk();state={items:[],saved:[],photo:'',pref:'',pose:null};demo=true;reset();ref='';refVec=null;query='';persist();go('Studio')}">Erase local data</button></div>`
}
$('#portrait').onchange=async e=>{
 let file=e.target.files[0];if(!file)return
 state.pref=$('#pref').value;let src;try{src=await reduce(file)}catch{return tip('Use JPG, PNG or WebP')};e.target.value=''
 state.photo=src;state.pose=null;positions={};persist();profile();tip('Photo ready for manual preview')
}
function studio(){
 if(!state.photo)trying=false
 let have=looks.length>0
 main.innerHTML=`<div class="split"><section><div class="board"><canvas width="900" height="986"></canvas><span class="tag">${demo?'Sample · ':''}${trying?'Photo overlay':have?'Look 0'+(idx+1):'The daily edit'}</span></div>
 ${trying?`<div class="bar"><select id="pick">${options(look().map(a=>a.name),look()[selected]?.name)}</select><label>Drag to position · Resize</label><input aria-label="Scale" id="scale" type="range" min="0.15" max="3" step=".01"><label>Length</label><input aria-label="Length" id="length" type="range" min=".3" max="2" step=".01"><button onclick="positions={};draw()">Reset placement</button></div><div class="muted">2D overlay only. Fit and drape are approximate.</div>`:''}
 <div class="row bar"><button class="dark" onclick="remoteFit()">✳ AI try-on</button><button onclick="talk()">Chat with stylist</button></div><div class="spread bar"><button onclick="preview()">${trying?'Flat lay':'Photo preview'}</button><button onclick="save()">♡ Save</button><button onclick="download($('canvas').toDataURL())">↓ Export</button></div></section>
 <section class="${have?'':'intro'}">${have?'':'<button onclick="talk()">✳ Ask the AI stylist</button>'}
 ${have?`<h2>${esc(query)}</h2><div class="row chips">${looks.map((_,i)=>`<button class="${i===idx?'active':''}" onclick="idx=${i};positions={};selected=0;studio()">Look 0${i+1}</button>`).join('')}</div>${look().map((a,i)=>`<div class="spread piece"><div class="row"><img src="${a.src}">${a.category}</div><select aria-label="Swap ${a.category}" onchange="swap(${i},this.value)">${items().filter(b=>a.category===b.category).map(b=>`<option value="${b.id}" ${b.id===a.id?'selected':''}>${esc(b.name)}</option>`).join('')}</select></div>`).join('')}<div class="note">${advice()}</div>`:`<h1>Where are we <br>heading?</h1><p>Describe an occasion, a colour or a favourite piece. Refine each look with short requests like “more casual” or “no jacket”.</p>`}
 <textarea id="ask" aria-label="Describe your occasion" maxlength="200" placeholder="${have?'Refine it, e.g. more casual, no jacket…':'A rooftop dinner on Saturday. Something relaxed but polished…'}">${have?'':esc(query)}</textarea>
 <div class="row chips">${(have?['More casual','More formal','No jacket']:['Wedding','Office','Date night','Weekend']).map(t=>`<button onclick="$('#ask').value='${t}'">${t}</button>`).join('')}<button onclick="$('#inspo').click()">＋ Colour reference</button></div>
 <input hidden type="file" id="inspo" accept="image/*">${ref?`<div class="row"><img width="60" src="${ref}"><button onclick="ref='';refVec=null;studio()">Remove reference</button></div>`:''}
 <div class="row bar"><select aria-label="Include a favourite" onchange="pin=this.value"><option value="">Include a favourite (optional)</option>${items().map(a=>`<option value="${a.id}" ${pin===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select></div>
 <button class="dark wide" id="run" onclick="generate()">${have?'Restyle':'Style me'} &nbsp; →</button>
 <div class="spread bar muted">${demo?'Exploring sample pieces':state.items.length+' pieces · My wardrobe'}<button onclick="reset();demo=${!demo};query='';studio()">${demo?'Use my clothes':'Explore samples'}</button>${have?'<button onclick="query=\'\';reset();studio()">Start over</button>':''}</div>
 </section></div>`
 if(!items().length){main.innerHTML='<h1>Start with one piece.</h1><p>Add your clothes to create your own looks.</p><button class="dark" onclick="upload()">＋ Add clothes</button> <button onclick="demo=true;studio()">Use samples</button>';return}
 $('#inspo').onchange=async e=>{if(!e.target.files[0])return;try{query=$('#ask').value||query;let src=await reduce(e.target.files[0]);tip('Reading reference…');refVec=(await analyze(src)).vector;ref=src;studio();if(demo)tip('Colour matching works with uploaded garments only')}catch{tip('Could not read this photo')}}
 wireStudio();draw()
}
function swap(i,id){look()[i]=items().find(a=>a.id===id);positions={};studio()}
function preview(){if(!state.photo){trying=true;return go('Profile')};trying=!trying;selected=0;studio()}
function advice(){
 let a=look(),missing=[],has=c=>a.some(b=>b.category===c)
 if(!has('One-piece'))for(let c of ['Top','Bottom'])if(!has(c))missing.push(c)
 if(!has('Shoes'))missing.push('Shoes')
 let lead=a.find(b=>b.category==='Top'||b.category==='One-piece')||a[0]
 return (missing.length?'Partial look · Add '+missing.join(' + ')+'. ':'')+'Start with the '+esc(lead.name)+'. '+(lead.category==='Top'&&has('Bottom')?({'Longer leg line':'Try tucking the top into a higher waistband for a longer leg line. ','Longer torso line':'Wear the top untucked to carry the upper line past your waist. ','Relaxed silhouette':'Leave the hem loose and roll the sleeves for a relaxed outline. '}[silhouette()]||'Try a front tuck to define the waist, or leave it loose for a relaxed line. '):has('One-piece')?'Keep accessories simple to let the silhouette stand out. ':'')+(has('Layer')?'Wear the layer open for a longer line. ':'')+(has('Shoes')?'Finish with '+esc(a.find(b=>b.category==='Shoes').name)+'.':'')
}
const dot=(a,b)=>a&&b?a.reduce((s,v,i)=>s+v*b[i],0):0
async function generate(){
 let q=$('#ask').value.trim();if(!q&&!query&&!ref)q='Everyday smart casual'
 let prompt=(looks.length&&q?query+', '+q:q||query||'Inspired by your photo').slice(-220)
 $('#run').disabled=true;$('#run').textContent='Matching your pieces…'
 let vec
 const text=intent(prompt),level=text.lastIndexOf('more casual')>text.lastIndexOf('more formal')?0:/wedding|formal|engagement|black tie|gala/.test(text)?2:/weekend|casual|picnic|gym|beach/.test(text)?0:1
 let excluded=text.match(/(?:no |without |avoid )([a-z]+)/g)?.map(x=>x.split(' ')[1].replace(/s$/,''))||[]
 let pool=items().filter(a=>!excluded.some(t=>(a.name+' '+a.category+' '+hueOf(a)+(a.category==='Layer'?' jacket':'')).toLowerCase().includes(t)))
 let anchor=pool.find(a=>a.id===pin)
 if(!pool.length||pin&&!anchor){studio();return tip('Check your exclusions and favourite.')}
 let ranked=pool.map(a=>({a,v:3+preference(a,text+" "+intent(state.pref))-Math.abs(a.level-level)+12*dot(vec,a.vector)+4*dot(refVec,a.vector)+(text.includes(a.name.toLowerCase())?3:0)})).sort((x,y)=>y.v-x.v)
 let group=c=>anchor?.category===c?[anchor]:ranked.filter(r=>r.a.category===c).slice(0,6).map(r=>r.a)
 let opt=c=>group(c).length?group(c):[null],base=[]
 if(group('Top').length||group('Bottom').length)for(let t of opt('Top'))for(let b of opt('Bottom'))base.push([t,b].filter(Boolean))
 base.push(...group('One-piece').map(a=>[a]));if(!base.length)base.push([])
 let choices=[]
 for(let b of base)for(let s of opt('Shoes')){let a=[...b,s,group('Accessory')[0],(anchor?.category==='Layer'||/cold|winter|jacket|blazer|layer/.test(text)||!b.length)&&group('Layer')[0]].filter(Boolean)
 if(a.length&&(!pin||a.includes(anchor)))choices.push({a,v:harmony(a)+[...b,s].filter(Boolean).reduce((z,x)=>z+ranked.find(r=>r.a===x).v,0)/Math.max(1,b.length+Number(!!s))+(b.length===1&&b[0].category!=='One-piece'?-2:0)})}
 if(!choices.length){studio();return tip('Try a different favourite or remove exclusions')}
 looks=[]
 while(choices.length&&looks.length<3){choices.sort((a,b)=>b.v-a.v);let top=choices.shift().a;looks.push(top);for(let z of choices)z.v-=z.a.filter(x=>top.includes(x)&&x.category!=='Accessory').length*.72}
 query=prompt;idx=0;selected=0;positions={};go('Studio')
}
function save(){if(!$('canvas'))return;state.saved.unshift({q:query||(demo?titles[spreadIndex]:'My look'),demo,names:look().map(a=>a.name).join(', '),image:$('canvas').toDataURL('image/jpeg',.9)});persist(()=>tip('Saved to your collection'))}
function download(src){let a=document.createElement('a');a.href=src;a.download='Kindred-look.'+(src.startsWith('data:image/jpeg')?'jpg':'png');a.click()}
async function draw(){
 let id=++frame,c=$('canvas'),ctx=c.getContext('2d'),pieces=look()
 delete c.dataset.photo
 if(c.closest('.street')){
  try{
   const photo=await img('assets/street.jpg')
   if(id!==frame)return
   const side=photo.width/2
   ctx.fillStyle='#efece6';ctx.fillRect(0,0,900,986)
   ctx.drawImage(photo,spreadIndex%2*side+1,Math.floor(spreadIndex/2)*side+1,side-2,side-2,0,0,900,900)
   c.dataset.photo=spreadIndex
   return
  }catch{
   if(id===frame){$('#flatView').click();tip('Model image unavailable. Showing clothes only.')}
   return
  }
 }
 let images=await Promise.all(pieces.map(a=>img(a.src))),body=trying?await img(state.photo):null
 if(id!==frame)return
 ctx.fillStyle='#efece6';ctx.fillRect(0,0,900,986)
 let ox=0,w=900,oy=0,h=986
 if(body){
 let k=Math.min(900/body.width,986/body.height);w=body.width*k;h=body.height*k;ox=(900-w)/2;oy=(986-h)/2;ctx.drawImage(body,ox,oy,w,h)
 }
 let p=state.pose,mid=(i,d,def)=>p?(p[i][d]+p[i+1][d])/2:def,sy=mid(11,'y',.24),hy=mid(23,'y',.51),ay=mid(27,'y',.91),x=ox+w*mid(11,'x',.5),bw=p?Math.max(h*.14,w*Math.abs(p[11].x-p[12].x)):h*.21
 let slots={'Top':[281,386,453,-.07],'Bottom':[642,464,654,.05],'One-piece':[317,488,691,-.04],Shoes:[207,756,236,-.24],Accessory:[pieces.some(a=>a.category==='One-piece')?690:397,747,154,.12],Layer:[715,266,325,.08]}
 if(pieces.some(a=>a.category==='One-piece'))slots.Shoes=[697,332,255,.1]
 if(pieces.some(a=>a.category==='Layer')){slots.Top=[252,296,410,-.06];slots.Bottom=[572,684,515,.04];slots.Accessory=[125,515,130,.1];slots.OnePiece=[230,465,500,0];slots['One-piece']=slots.OnePiece}
 let info={Top:[sy-.045,hy+.03,bw*1.56],Bottom:[hy-.06,ay,bw*1.15],'One-piece':[sy-.04,ay-.03,bw*1.68],Layer:[sy-.04,hy+.07,bw*1.7],Shoes:[ay-.01,ay+.08,bw],Accessory:[hy,hy+.11,bw*.5]}
 const order=['Bottom','One-piece','Top','Layer','Shoes','Accessory']
 pieces.map((a,i)=>i).sort((i,j)=>order.indexOf(pieces[i].category)-order.indexOf(pieces[j].category)).forEach(i=>{
 let a=pieces[i],im=images[i],[cx,cy,size,r]=slots[a.category],k=size/Math.max(im.width,im.height),iw=im.width*k,ih=im.height*k
 if(!body&&pieces.length===1){cx=450;cy=493;iw*=700/size;ih*=700/size}
 if(body){let [y1,y2,b]=info[a.category],v=positions[a.id]??={x:a.category==='Accessory'?x-bw:x,y:oy+h*(y1+y2)/2,s:1,l:1};cx=v.x;cy=v.y;iw=b*v.s;ih=h*(y2-y1)*v.s*v.l;r=0}
 ctx.save();ctx.translate(cx,cy);ctx.rotate(r);ctx.shadowColor='#251a102e';ctx.shadowBlur=body?4:22;ctx.shadowOffsetY=body?2:16;ctx.drawImage(im,-iw/2,-ih/2,iw,ih);ctx.restore()
 })
 if(!body)return
 if(selected>=pieces.length)selected=0
 let current=()=>positions[pieces[selected].id]
 function update(){$('#scale').value=current().s;$('#length').value=current().l}
 update();$('#pick').onchange=e=>{selected=e.target.selectedIndex;update()}
 $('#scale').oninput=e=>{current().s=+e.target.value;draw()};$('#length').oninput=e=>{current().l=+e.target.value;draw()}
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);let l=e.clientX,t=e.clientY;c.onpointermove=m=>{current().x+=(m.clientX-l)*900/c.clientWidth;current().y+=(m.clientY-t)*986/c.clientHeight;l=m.clientX;t=m.clientY;draw()};c.onlostpointercapture=()=>c.onpointermove=null}
}
