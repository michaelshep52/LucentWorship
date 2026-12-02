const fs=require('node:fs');
try{process.stdout.write(fs.readFileSync((process.env.LUCENT_DATA_DIR||'/data')+'/pairing-code','utf8'));}
catch{console.error('Initial setup is already complete. Use Pair another device from a paired operator, or restore access from your hub backup.');process.exit(1);}
