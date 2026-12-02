/** Bound the whole response, including its body, without AbortSignal.timeout. */
export async function withNetworkTimeout(request, milliseconds=7000) {
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),milliseconds);
 try{return await request(controller.signal);}finally{clearTimeout(timer);}
}
