// Local garment fitting. All model URLs are relative to this Pages deployment.
const deviceCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
let detector
async function landmarks(image){
 const root=new URL('assets/pose/',document.baseURI)
 const {FilesetResolver,PoseLandmarker}=await import(new URL('vision_bundle.mjs',root))
 if(!detector)detector=await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(root.href.slice(0,-1)),{baseOptions:{modelAssetPath:new URL('pose.task',root).href,delegate:'CPU'},runningMode:'IMAGE'})
 const points=detector.detect(image).landmarks[0]
 if(!points||[11,12,23,24].some(i=>points[i].visibility<.55))return null
 return points
}
// Remove only light backgrounds connected to the perimeter. Preserve white prints.
function isolate(source){
 const w=source.width,h=source.height,c=deviceCanvas(w,h),g=c.getContext('2d')
 g.drawImage(source,0,0)
 const pixels=g.getImageData(0,0,w,h),d=pixels.data
 const queue=new Int32Array(w*h)
 let count=0
 function visit(i){
  const j=i*4
  if(!d[j+3]||Math.min(d[j],d[j+1],d[j+2])<231)return
  d[j+3]=0;queue[count++]=i
 }
 for(let x=0;x<w;x++){visit(x);visit(w*(h-1)+x)}
 for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
 for(let k=0;k<count;k++){
  let i=queue[k];if(i>=w)visit(i-w);if(i<w*(h-1))visit(i+w)
  if(i%w)visit(i-1);if(i%w<w-1)visit(i+1)
 }
 if(count>w*h*.94||count<w*h*.025)return source
 let l=w,r=0,t=h,b=0
 for(let i=0;i<w*h;i++)if(d[4*i+3]){l=Math.min(l,i%w);r=Math.max(r,i%w);t=Math.min(t,Math.floor(i/w));b=Math.max(b,Math.floor(i/w))}
 g.putImageData(pixels,0,0)
 const small=deviceCanvas(r-l+1,b-t+1)
 small.getContext('2d').drawImage(c,-l,-t)
 return small
}
async function fitDevice(src,item){
 const key=Symbol();dlg._fit=key
 const live=()=>dlg.open&&dlg._fit===key
 dlg.addEventListener('close',()=>{if(dlg._fit===key)dlg._fit=null},{once:true})
 dlg.innerHTML='<div class="spread"><small>On-device fitting</small><button onclick="dlg.close()">Close</button></div><p role="status">Finding your pose on this device…</p><p class="muted">First use loads about 15 MB. Your photos stay in this browser.</p>'
 try{
 const [photo,cloth]=await Promise.all([img(src),img(item.src)])
 let points
 let deadline
 try{points=await Promise.race([landmarks(photo),new Promise(resolve=>{deadline=setTimeout(()=>resolve(null),15000)})])}catch{points=null}finally{clearTimeout(deadline)}
 if(!live())return
 const W=photo.width,H=photo.height
 const xy=(i,x,y)=>points&&points[i]?.visibility>.45?[points[i].x*W,points[i].y*H]:[x*W,y*H]
 const ordered=(a,b)=>[a,b].sort((a,b)=>a[0]-b[0])
 const shoulders=ordered(xy(11,.64,.23),xy(12,.36,.23)),hips=ordered(xy(23,.6,.5),xy(24,.4,.5))
 const midpoint=a=>[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2]
 const S=midpoint(shoulders),P=midpoint(hips),ankles=midpoint([xy(27,.6,.9),xy(28,.4,.9)])
 const span=Math.max(shoulders[1][0]-shoulders[0][0],.09*H),trunk=Math.max(P[1]-S[1],span*.8)
 const bottom=item.category==='Bottom',dress=item.category==='One-piece',cut=isolate(cloth)
 let original=false,dx=0,dy=0
 dlg.innerHTML=`<div class="spread"><small>On-device fitting</small><button onclick="dlg.close()">Close</button></div>
 <div id="fitStatus" role="status">${points?'Pose detected · '+esc(item.name):'Automatic placement unavailable. Drag and resize the piece manually.'}</div>
 <canvas id="fitted" width="${W}" height="${H}" aria-label="Adjustable garment preview" tabindex="0"></canvas>
 <div class="spread"><button id="original">Original</button><button id="resetFit">Reset</button><button id="againFit">Change piece</button></div>
 <p class="muted">Drag to position or use arrow keys. This is a 2D preview. Fabric drape and sizing are approximate.</p>
 <label for="widthFit">Width</label><input type="range" id="widthFit" min="45" max="180" value="100">
 <label for="riseFit">Vertical position</label><input type="range" id="riseFit" min="-25" max="25" value="0">
 <label for="lengthFit">Hem length</label><input type="range" id="lengthFit" min="35" max="185" value="100">
 <label><input type="checkbox" id="cutFit" checked> Remove white background</label>
 <div class="spread bar"><button id="downloadFit">Download</button><button class="dark" id="saveFit">Save look</button></div>`
 const canvas=$('#fitted'),ctx=canvas.getContext('2d')
 const rise=$('#riseFit'),width=$('#widthFit'),length=$('#lengthFit'),remove=$('#cutFit')
 function paint(){
  ctx.drawImage(photo,0,0)
  $('#original').textContent=original?'Preview':'Original'
  if(original)return
  const fabric=remove.checked?cut:cloth
  const start=bottom?P[1]-.15*trunk:S[1]-(dress?.18:.29)*span
  const end=bottom||dress?ankles[1]+(bottom?.02:.005)*H:P[1]+.22*trunk
  const height=Math.max(end-start,trunk*.75)*length.value/100
  const garmentWidth=span*(bottom?1.24:dress?1.82:1.88)*width.value/100
  const center=bottom?P:S
  const ends=bottom?hips:shoulders
  const angle=Math.atan2(ends[1][1]-ends[0][1],ends[1][0]-ends[0][0])
  ctx.save()
  ctx.translate(center[0]+dx,start+dy+rise.value*H/100)
  const tilt=Math.max(-.2,Math.min(.2,angle))*.4
  const panel=deviceCanvas(Math.ceil(garmentWidth),Math.ceil(height))
  const g=panel.getContext('2d')
  g.drawImage(fabric,0,0,panel.width,panel.height)
  g.globalCompositeOperation='source-atop'
  const shade=g.createLinearGradient(0,0,panel.width,0)
  for(const [pos,alpha] of [[0,.19],[.18,.06],[.24,.13],[.44,0],[.62,.02],[.82,.12],[1,.18]])shade.addColorStop(pos,'rgba(40,30,24,'+alpha+')')
  g.fillStyle=shade;g.fillRect(0,0,panel.width,panel.height)
  // Bend the centreline between shoulders and hips using horizontal strips.
  const shift=(bottom?ankles[0]-P[0]:P[0]-S[0])
  for(let y=0;y<panel.height;y+=2){
   const f=Math.min(1,y/(bottom?height:trunk))
   const warp=dress?1+.16*Math.sin(Math.PI*f):1+.07*(1-f)
   const size=garmentWidth*warp
   ctx.drawImage(panel,0,y,panel.width,2,Math.round(-size/2+shift*f-tilt*span*(1-f)),y,Math.round(size),2)
  }
  ctx.restore()
 }
 function refresh(){original=false;paint()}
 rise.oninput=width.oninput=length.oninput=remove.onchange=refresh
 let pos
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pos=[e.clientX,e.clientY,dx,dy]}
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)&&pos){dx=pos[2]+(e.clientX-pos[0])*W/canvas.clientWidth;dy=pos[3]+(e.clientY-pos[1])*H/canvas.clientHeight;refresh()}}
 canvas.onkeydown=e=>{let move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(move){e.preventDefault();dx+=move[0]*4;dy+=move[1]*4;refresh()}}
 $('#original').onclick=()=>{original=!original;paint()}
 $('#resetFit').onclick=()=>{dx=dy=0;rise.value=0;width.value=length.value=100;remove.checked=true;refresh()}
 $('#againFit').onclick=()=>{dlg.close();setTimeout(remoteFit,0)}
 $('#downloadFit').onclick=()=>{refresh();download(canvas.toDataURL())}
 $('#saveFit').onclick=()=>{refresh();state.saved.unshift({q:query||'On-device preview',demo:false,names:'Photo preview · '+item.name,image:canvas.toDataURL('image/jpeg',.93)});persist(()=>tip('Saved in this browser'));dlg.close()}
 paint()
 }catch(e){if(live()){dlg.close();tip('Try a smaller JPG or PNG photo.')}}
}
