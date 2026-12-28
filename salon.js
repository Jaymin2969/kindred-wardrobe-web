function strip(pieces){
 return pieces.map(a=>`<figure><img alt="" src="${a.src}"><figcaption>${esc(a.name)}</figcaption></figure>`).join('')
}
function suggest(action){
 const pool=items()
 const casual=action==='Relax it',dressy=action==='Dress it up'
 const seen=thread.at(-1)?.pieces||look()
 const score=a=>(casual?2-a.level:dressy?a.level:0)+(seen.includes(a)?0:.4)
 const pieces=[]
 for(const c of ['Top','Bottom','Shoes','Accessory']){
  const best=pool.filter(a=>a.category===c).sort((a,b)=>score(b)-score(a))[0]
  if(best)pieces.push(best)
 }
 let one=pool.filter(a=>a.category==='One-piece').sort((a,b)=>score(b)-score(a))[0]
 if(one&&(!pieces.some(a=>a.category==='Top')||!pieces.some(a=>a.category==='Bottom')||(!casual&&!dressy&&!seen.includes(one)))){
  pieces.splice(0,pieces.length,one,...pieces.filter(a=>['Shoes','Accessory'].includes(a.category)))
 }
 if(!pieces.length)pieces.push(...seen)
 const different=pieces.some(a=>!seen.includes(a))||pieces.length!==seen.length
 const lead=pieces[0].name
 const reply=(different?'I’d start with '+lead+'. ':'Keep '+lead+' and change the finish. ')+(casual?'Leave the neckline relaxed and keep accessories minimal.':dressy?'Keep the lines clean and use one accessory as the focal point.':'Let the main piece carry the colour. Repeat one of its tones in the finishing touches.')
 thread.push({role:'user',content:action},{role:'assistant',content:reply,pieces})
 renderChat()
}
function applySuggestion(i){
 const a=thread[i].pieces
 looks=[a.slice()];idx=0;positions={};selected=0;trying=false;query=thread[i-1].content
 dlg.close();go('Studio')
}
function grounded(msg){
 const a=look().find(x=>['Top','One-piece','Layer'].includes(x.category))||look()[0]
 if(!a)return ''
 if(/texture|fabric|material|layering/i.test(msg)){
   const knit=/knit|cardigan|sweater|wool/i.test(a.name)
   return 'For '+a.name+', '+(knit?'contrast the knit with a smooth cotton base. Leave the neckline open so both textures show.':'try one contrasting texture, like a ribbed knit against smooth cotton.')+' Keep the colours close so the fabrics stand out.'
 }
 if(/pattern|print|stripe|plaid|polka/i.test(msg))return 'For a look built around '+a.name+', pair a small print with a larger one. Try a narrow stripe and a wide check that share one colour. Leave the shoes and accessories plain.'
 if(/what.*(own|wardrobe|closet)|list my/i.test(msg))return 'I see '+items().map(x=>x.name).join(', ')+'.'
 if(!/cardigan|dress it up|more casual|style this|dinner|wedding|office|date night|interview/i.test(msg))return ''
 const casual=/casual|weekend|relax/i.test(msg)
 const b=look().find(x=>x.category==='Bottom')
 let line=/cardigan|jacket|blazer/i.test(a.name)?(casual?'Wear it open with the sleeves pushed up slightly.':'Fasten the middle button and keep the neckline simple.'):a.category==='One-piece'?'Keep the neckline clear so the shape stands out.':casual?'Leave the hem loose and soften the sleeves.':'Keep the hem neat and the shoulders smooth.'
 return 'Start with '+a.name+'. '+line+(b&&b!==a?' Pair it with '+b.name+'.':'')+(casual?' Skip heavy accessories.':' One understated accessory is enough.')
}
async function repairOnline(result,a,done){
 const pic=await img(result),mask=document.createElement('canvas')
 mask.width=pic.width;mask.height=pic.height
 const c=mask.getContext('2d');c.fillStyle='white'
 let bottom=a.category==='Bottom'
 c.fillRect(pic.width*.21,pic.height*(bottom?.46:.18),pic.width*.58,pic.height*(bottom?.48:a.category==='One-piece'?.73:.42))
 $('#repair').hidden=false;$('#resultTools').hidden=true
 await restoreDetail(result,[{mask,item:a}],done)
}
