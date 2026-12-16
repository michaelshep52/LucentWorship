import {useMemo} from 'react';
import SongSlidePreview from './SongSlidePreview';
export default function LocalSongOverview({draft}) {
 const song=useMemo(()=>({title:draft.title||'Untitled song',sections:draft.sections,lyric_deck:draft.lyricDeck,background_style:draft.backgroundStyle,lucent_rehearsal_order:draft.rehearsalOrder||'',lucent_import_layout:draft.importLayout?1:undefined}),[draft]);
 if(!draft.lyricDeck&&!draft.sections.some(section=>section.lyrics.trim()))return null;
 return <aside className="song-slide-overview"><SongSlidePreview document={song} label="All song slides"/></aside>;
}
