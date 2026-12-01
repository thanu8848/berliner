// Development-only browser fixture. No localStorage access, no production data.
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import MapView from '../src/components/MapView'
import '../src/i18n'
import i18n from '../src/i18n'
import '../src/App.css'
import type {Place} from '../src/types/place'
const base:Place={id:'a',name:'Testcafé am Platz',category:'cafe',status:'empfohlen',latitude:52.52,longitude:13.405,district:'Mitte',neighborhood:'Mitte',address:'Testadresse 1, Berlin',openingHours:'Mo-Fr 10:00-20:00; Sa 12:00-22:00; Su off',openingHoursSource:'osm',notes:'Nur temporäre Testdaten. Keine Speicherung.',seating:{available:'yes',indoor:true,outdoor:true,capacity:'some'},website:'https://example.com'}
const fixtures:Place[]=[base,{...base,id:'b',name:'Testbar im selben Gebäude',category:'bar',status:'vorgemerkt',smokingPolicy:'none'},{...base,id:'c',name:'Testrestaurant nebenan',category:'restaurant',longitude:13.407,status:'nicht_empfohlen'}]
export default function TestMap(){
 const [places,setPlaces]=useState(fixtures),[picking,setPicking]=useState(false),[message,setMessage]=useState(''),[selection,setSelection]=useState<{latitude:number;longitude:number}|null>(null)
 return <main className="app"><header className="app-header"><strong>Kartenprüfung · Testdaten</strong><button onClick={()=>i18n.changeLanguage(i18n.language==='de'?'en':'de')}>DE/EN</button></header><div style={{display:'flex',gap:4}}><button onClick={()=>setPlaces([...fixtures,...Array.from({length:1000},(_,i)=>({...base,id:'stress'+i,name:'Test '+i,latitude:52.48+(i%40)*0.002,longitude:13.35+Math.floor(i/40)*0.003}))])}>1003 Orte</button><button onClick={()=>setPicking(!picking)}>Markieren</button><output>{message}</output></div><div className="map-stage"><MapView places={places} ratings={[{id:'r',placeId:'a',userId:'test',scores:{foodDrink:8.5,value:7},recommendation:'empfohlen',createdAt:'2026-12-01',updatedAt:'2026-12-01'}]} userId="test" picking={picking} selection={selection} onPick={p=>{setSelection(p);setMessage('Standort gewählt')}} onChoosePlace={p=>{setMessage(p.name);return true}} onEdit={p=>{setMessage('Bearbeitet');setPlaces(old=>old.map(x=>x.id===p.id?{...x,name:x.name+' ✓'}:x))}} onDelete={p=>{if(confirm('Testort löschen?'))setPlaces(old=>old.filter(x=>x.id!==p.id))}}/></div></main>
}
createRoot(document.getElementById('root')!).render(<TestMap/> )
