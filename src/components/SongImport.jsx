import {useState} from 'react';
import SingleSongImport from './SingleSongImport';
import BulkSongImport from './BulkSongImport';
export default function SongImport(props){const [bulk,setBulk]=useState(false);return bulk?<BulkSongImport {...props} onSingle={()=>setBulk(false)}/>:<SingleSongImport {...props} onBulk={()=>setBulk(true)}/>;}
