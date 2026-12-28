let spreadIndex=0,showModel=true
const spreads=[[0,1,2,3],[9,8,11],[6,5,8,3],[4,7,2,3]]
const titles=['Olive & linen','Evening in wine','Off duty','After five']
const sampleLook=()=>spreads[spreadIndex].map(i=>samples[i])
function browse(dir){
 const ask=$('#ask')?.value||''
 if(looks.length)idx=(idx+dir+looks.length)%looks.length
 else spreadIndex=(spreadIndex+dir+spreads.length)%spreads.length
 positions={};selected=0;studio();if($('#ask'))$('#ask').value=ask
}
function hanger(){
 return '<svg class="hanger" viewBox="0 0 100 76" aria-hidden="true"><g stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round" stroke-linecap="round">'+[0,1,2].map(i=>'<g style="--i:'+i+'"><path d="M40 16a7 7 0 1 1 10 6q-3 2-3 7l37 22q6 5-2 5H11q-7-1-1-5l37-22"/></g>').join('')+'</g></svg>'
}
function wireStudio(){
 const have=looks.length>0,deck=$('.board')
 if(!deck)return
 const n=have?looks.length:demo?spreads.length:1,current=have?idx:spreadIndex
 const cap=have?'Look '+(idx+1):demo?titles[current]:'My pieces'
 deck.querySelector('.tag').remove()
 const pic=deck.querySelector('canvas');pic.setAttribute('aria-label',look().map(a=>a.name).join(', '))
 deck.insertAdjacentHTML('beforeend',`<div class="caption"><span>${trying?'Photo preview':cap}</span>${demo?'<span>Sample wardrobe</span>':''}</div>
 <button class="heart" aria-label="Save look" onclick="save();this.classList.add('liked')">${marks.Heart}</button>
 ${n>1&&!trying?`<div class="pages"><button aria-label="Previous look" onclick="browse(-1)">${marks.ChevronLeft}</button>${Array.from({length:n},(_,i)=>'<b class="'+(i===current?'active':'')+'"></b>').join('')}<button aria-label="Next look" onclick="browse(1)">${marks.ChevronRight}</button></div>`:''}`)
 if(n>1&&!trying){
  let pos
  pic.onpointerdown=e=>pos=[e.clientX,e.clientY]
  pic.onpointerup=e=>{if(pos&&Math.abs(e.clientX-pos[0])>48&&Math.abs(e.clientY-pos[1])<48)browse(e.clientX<pos[0]?1:-1)}
 }
 if(demo&&!have&&!trying){
  deck.insertAdjacentHTML('afterend','<div class="viewSwitch" role="group" aria-label="Sample outfit view"><button id="flatView">Clothes only</button><button id="modelView">On model</button></div>')
  const change=on=>{
   showModel=on
   deck.classList.toggle('street',on)
   $('#flatView').setAttribute('aria-pressed',String(!on))
   $('#modelView').setAttribute('aria-pressed',String(on))
   deck.querySelector('.caption span:last-child').textContent=on?'AI model':'Sample wardrobe'
   pic.setAttribute('aria-label',(on?'AI model wearing ':'Clothes only: ')+look().map(a=>a.name).join(', '))
  }
  $('#flatView').onclick=()=>{change(false);draw()}
  $('#modelView').onclick=()=>{change(true);draw()}
  change(showModel)
 }
 const area=$('#ask').parentNode
 if(!have){
  const quick=area.querySelector('.chips'),refButton=quick.lastElementChild
  quick.innerHTML=occasions;quick.className='events'
  quick.querySelectorAll('button').forEach(b=>b.onclick=()=>{
   $('#ask').value=b.dataset.event
   quick.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
  })
  area.querySelector('p').textContent='Choose an occasion or tell me what you have in mind.'
  area.insertBefore(quick,$('#ask'))
  const fav=area.querySelector('select').parentNode
  fav.insertAdjacentHTML('beforebegin','<details class="extras"><summary>Choose a favourite or match a colour</summary></details>')
  area.querySelector('.extras').append(fav,refButton)
  if(pin||ref)area.querySelector('.extras').open=true
  $('#ask').placeholder='Dinner outdoors, warm evening, something relaxed…'
 }
 const tools=deck.parentNode.querySelector('.row.bar')
 tools.classList.add('boardActions')
 const action=deck.parentNode.querySelector('.spread.bar')
 action.classList.add('boardTools')
 action.children[1].setAttribute('aria-label','Save outfit')
 if(!have){
   area.querySelector('button').remove()
   area.querySelector('#run').insertAdjacentElement('afterend',tools)
 }
}
function navArt(){
 document.querySelectorAll('nav button').forEach(b=>{
  b.setAttribute('aria-current',b.textContent===tab?'page':'false')
  b.insertAdjacentHTML('afterbegin',marks[b.textContent])
 })
 const title=$('main h1')
 if(tab==="Wardrobe"&&title&&!state.items.length)title.insertAdjacentHTML('beforebegin',hanger())
 if(tab==='Saved'&&!state.saved.length)main.insertAdjacentHTML('beforeend','<button class="dark" onclick="go(\'Studio\')">Explore looks</button>')
}
function savedView(i){
 const s=state.saved[i]
 dlg.className='viewer'
 dlg.innerHTML=`<div class="spread"><small>Saved look</small><button onclick="dlg.close()">Close</button></div><h2>${esc(s.q)}</h2><img alt="${esc(s.names)}" src="${s.image}"><p>${esc(s.names)}</p><button class="dark wide" onclick="download(state.saved[${i}].image)">Download image</button>`
 dlg.showModal()
}
function personalise(){
 if(tab==='Saved')document.querySelectorAll('.tile img').forEach((a,i)=>{
  a.tabIndex=0;a.role='button';a.alt='View '+state.saved[i].q
  a.onclick=()=>savedView(i)
  a.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();savedView(i)}}
 })
 if(tab==='Profile'){
  const style=$('#line')
  style.closest('main').classList.add('portraitPage')
 }
}
