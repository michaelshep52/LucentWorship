// Bounded, video-only fragmented MP4 writer for length-prefixed baseline AVC.
// All samples come from the sandboxed bundled WebCodecs encoder; never user MP4 input.
const u32=value=>{const out=Buffer.alloc(4);out.writeUInt32BE(value);return out;};
const u16=value=>{const out=Buffer.alloc(2);out.writeUInt16BE(value);return out;};
const u64=value=>{const out=Buffer.alloc(8);out.writeBigUInt64BE(BigInt(value));return out;};
const zero=size=>Buffer.alloc(size),text=value=>Buffer.from(value,'ascii');
const box=(type,...parts)=>{const data=Buffer.concat(parts);return Buffer.concat([u32(data.length+8),text(type),data]);};
const full=(type,version,flags,...parts)=>box(type,Buffer.from([version,flags>>>16&255,flags>>>8&255,flags&255]),...parts);
const matrix=()=>Buffer.concat([u32(0x10000),u32(0),u32(0),u32(0),u32(0x10000),u32(0),u32(0),u32(0),u32(0x40000000)]);
function initialization(avcC,width=1280,height=720){
 if(!Buffer.isBuffer(avcC)||avcC.length<7||avcC.length>65536||avcC[0]!==1||width!==1280||height!==720)throw Error('Unsupported native AVC configuration.');
 const mvhd=full('mvhd',0,0,zero(8),u32(90000),u32(0),u32(0x10000),u16(0x100),zero(10),matrix(),zero(24),u32(2));
 const tkhd=full('tkhd',0,7,zero(8),u32(1),zero(8),zero(8),zero(8),matrix(),u32(width*65536),u32(height*65536));
 const mdhd=full('mdhd',0,0,zero(8),u32(90000),u32(0),u16(0x55c4),u16(0));
 const hdlr=full('hdlr',0,0,u32(0),text('vide'),zero(12),text('Lucent video\0'));
 const avc1=box('avc1',zero(6),u16(1),zero(16),u16(width),u16(height),u32(0x480000),u32(0x480000),zero(4),u16(1),zero(32),u16(0x18),u16(0xffff),box('avcC',avcC));
 const stbl=box('stbl',full('stsd',0,0,u32(1),avc1),full('stts',0,0,u32(0)),full('stsc',0,0,u32(0)),full('stsz',0,0,u32(0),u32(0)),full('stco',0,0,u32(0)));
 const dinf=box('dinf',full('dref',0,0,u32(1),full('url ',0,1)));
 const minf=box('minf',full('vmhd',0,1,zero(8)),dinf,stbl);
 const moov=box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,minf)),box('mvex',full('trex',0,0,u32(1),u32(1),zero(12))));
 return Buffer.concat([box('ftyp',text('iso6'),u32(1),text('iso6isomavc1mp41')),moov]);
}
function fragment(sequence,samples){
 if(!Number.isSafeInteger(sequence)||sequence<1||!Array.isArray(samples)||!samples.length||samples.length>100||!samples[0].key)throw Error('Invalid native video fragment.');
 let total=0;const entries=[];
 for(const sample of samples){if(!Buffer.isBuffer(sample.data)||sample.data.length<1||sample.data.length>4*1024*1024||!Number.isSafeInteger(sample.duration)||sample.duration<1||sample.duration>90000)throw Error('Invalid native video sample.');total+=sample.data.length;if(total>8*1024*1024)throw Error('Video fragment exceeds its bound.');entries.push(u32(sample.duration),u32(sample.data.length),u32(sample.key?0x02000000:0x01010000));}
 const make=offset=>box('moof',full('mfhd',0,0,u32(sequence)),box('traf',full('tfhd',0,0x020000,u32(1)),full('tfdt',1,0,u64(samples[0].time)),full('trun',0,0x000701,u32(samples.length),u32(offset),...entries)));
 const first=make(0),moof=make(first.length+8);return Buffer.concat([moof,box('mdat',...samples.map(s=>s.data))]);
}
module.exports={initialization,fragment};
