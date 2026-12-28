import {pipeline,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2'
env.allowLocalModels=false
env.backends.onnx.wasm.numThreads=1
let pipe
self.onmessage=async ({data})=>{
 try{
 pipe??=await pipeline('text-generation',new URL(self.location.href).searchParams.get('size')==='360'?'HuggingFaceTB/SmolLM2-360M-Instruct':'HuggingFaceTB/SmolLM2-135M-Instruct',{dtype:'q8',device:'wasm',progress_callback:x=>{if(x.status==='progress'&&x.total>5000000)postMessage({status:'Downloading stylist · '+Math.round(x.progress)+'%'})}})
 postMessage({status:'Writing your styling tip…'})
 const r=await pipe(data,{max_new_tokens:86,do_sample:false,repetition_penalty:1.16,return_full_text:false})
 const o=r[0].generated_text
 postMessage({reply:typeof o==='string'?o:o.at(-1).content})
 }catch(e){postMessage({error:e.message})}
}
