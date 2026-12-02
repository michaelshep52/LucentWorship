const port=Number(process.env.PORT || 8080);
const host=(process.env.LUCENT_ALLOWED_HOSTS || 'localhost:8080').split(',')[0].trim();
fetch(`http://127.0.0.1:${port}/healthz`,{headers:{Host:host},signal:AbortSignal.timeout(3000)}).then(response=>{if(!response.ok)process.exit(1);}).catch(()=>process.exit(1));
