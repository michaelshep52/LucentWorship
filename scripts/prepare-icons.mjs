import {chromium} from 'playwright';
import {readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const svg=await readFile('public/lucent-mark.svg','utf8');
const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:process.platform==='darwin'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{}),headless:true});
try{const page=await browser.newPage();await page.setContent(svg);const iconset='release/lucent.iconset';await mkdir(iconset,{recursive:true});
 for(const size of [16,32,64,128,192,256,512,1024]){await page.setViewportSize({width:size,height:size});await page.locator('svg').evaluate((el,size)=>{el.style.width=size+'px';el.style.height=size+'px';document.body.style.margin='0';},size);const png=await page.screenshot({omitBackground:true});if(size===192||size===512)await writeFile(`public/icon-${size}.png`,png);if(size===256){const header=Buffer.alloc(22);header.writeUInt16LE(1,2);header.writeUInt16LE(1,4);header[8]=0;header[9]=0;header.writeUInt16LE(1,10);header.writeUInt16LE(32,12);header.writeUInt32LE(png.length,14);header.writeUInt32LE(22,18);await writeFile('desktop/assets/lucent.ico',Buffer.concat([header,png]));}if(size!==192){if([16,32,128,256,512].includes(size))await writeFile(`${iconset}/icon_${size}x${size}.png`,png);if([32,64,256,512,1024].includes(size))await writeFile(`${iconset}/icon_${size/2}x${size/2}@2x.png`,png);}}
 if(process.platform==='darwin')execFileSync('/usr/bin/iconutil',['-c','icns',iconset,'-o','desktop/assets/lucent.icns']);await rm(iconset,{recursive:true});
}finally{await browser.close();}
