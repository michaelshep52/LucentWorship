/** Original, procedural stock backgrounds. No downloads, accounts or remote fonts. */
export const MOTIONS = [
  {id:'aurora',name:'Aurora'}, {id:'waves',name:'Soft waves'},
  {id:'particles',name:'Drifting lights'}, {id:'ribbons',name:'Silk ribbons'},
  {id:'orbits',name:'Slow orbits'}, {id:'prism',name:'Prism glow'},
];
export const MOTION_PALETTES = [
  {id:'violet',name:'Violet',background:'#101323',colors:['#a78bfa','#38bdf8','#c084fc']},
  {id:'ocean',name:'Ocean',background:'#061b2b',colors:['#22d3ee','#3b82f6','#2dd4bf']},
  {id:'forest',name:'Forest',background:'#071e1b',colors:['#34d399','#84cc16','#14b8a6']},
  {id:'ember',name:'Ember',background:'#29130e',colors:['#fb923c','#ef4444','#facc15']},
  {id:'rose',name:'Rose',background:'#251122',colors:['#f472b6','#fb7185','#c084fc']},
  {id:'gold',name:'Golden hour',background:'#211b0b',colors:['#fbbf24','#f97316','#fde68a']},
  {id:'indigo',name:'Indigo',background:'#10152c',colors:['#818cf8','#6366f1','#38bdf8']},
  {id:'teal',name:'Teal',background:'#071f25',colors:['#2dd4bf','#06b6d4','#a3e635']},
  {id:'plum',name:'Plum',background:'#1d102b',colors:['#c084fc','#e879f9','#818cf8']},
  {id:'copper',name:'Copper',background:'#251715',colors:['#fdba74','#e8796a','#fcd34d']},
  {id:'ice',name:'Ice',background:'#10212c',colors:['#bae6fd','#67e8f9','#a5b4fc']},
  {id:'silver',name:'Silver',background:'#151b24',colors:['#cbd5e1','#94a3b8','#e2e8f0']},
];
export const MOTION_BACKGROUNDS=MOTION_PALETTES.flatMap(palette=>MOTIONS.map(motion=>({
  id:`${palette.id}-${motion.id}`,name:`${palette.name} · ${motion.name}`,
  style:{background_color:palette.background,text_color:'#ffffff',font_px:56,text_align:'center',background_motion:motion.id,background_palette:palette.id,transition:'fade'},
})));
export function motionBackground(id='violet-aurora'){
  const preset=MOTION_BACKGROUNDS.find(item=>item.id===id);
  if(!preset)throw Error('Choose an included motion background.');
  return {...preset.style};
}
