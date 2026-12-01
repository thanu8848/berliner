import test from 'node:test'
import assert from 'node:assert/strict'
import { filterPlaces, mapGroups, navigationUrl, statusColors } from '../src/services/mapGroups'
import type { Place } from '../src/types/place'
const base: Place = {id:'a',name:'Cafe',category:'cafe',status:'empfohlen',latitude:52.52,longitude:13.4,district:'Mitte'}
test('identical positions retain distinct businesses and neutral group counts',()=>{
 const places=[base,{...base,id:'b',name:'Bar',category:'bar' as const,status:'nicht_empfohlen' as const},{...base,id:'c',longitude:13.401}]
 const data=mapGroups(places)
 assert.equal(data.features.length,2)
 assert.deepEqual(JSON.parse(data.features[0].properties.ids),['a','b'])
 assert.equal(data.features[0].properties.size,2)
 assert.equal(data.features[0].properties.color,'#425b68')
 assert.equal(data.features[1].properties.color,statusColors.empfohlen)
 assert.equal(data.features.reduce((n,f)=>n+f.properties.size,0),3)
})
test('filters run before grouping and exclude hidden places from counts',()=>{
 const places=[base,{...base,id:'b',category:'bar' as const,status:'vorgemerkt' as const}]
 assert.deepEqual(filterPlaces(places,'cafe','empfohlen'),[base])
 assert.equal(mapGroups(filterPlaces(places,'','vorgemerkt')).features[0].properties.size,1)
 assert.equal(mapGroups(filterPlaces(places,'bar','empfohlen')).features.length,0)
 assert.equal(filterPlaces(places,'','').length,2)
})
test('updated, deleted and invalid places cannot leave stale group entries',()=>{
 assert.equal(mapGroups([{...base,latitude:NaN}]).features.length,0)
 assert.equal(mapGroups([{...base,status:'vorgemerkt'}]).features[0].properties.color,statusColors.vorgemerkt)
 assert.equal(mapGroups([]).features.length,0)
 const many=Array.from({length:5000},(_,i)=>({...base,id:String(i)}))
 assert.equal(mapGroups(many).features[0].properties.size,5000)
})
test('navigation preserves trusted imported links and falls back safely',()=>{
 const url='https://maps.app.goo.gl/example'
 assert.equal(navigationUrl({...base,googleMapsUrl:url}),url)
 assert.equal(navigationUrl({...base,googleMapsUrl:'javascript:alert(1)'}),'https://www.google.com/maps/dir/?api=1&destination=52.52%2C13.4')
 assert.ok(navigationUrl({...base,address:'Turmstraße 85, Berlin'}).includes(encodeURIComponent('Turmstraße 85, Berlin')))
 assert.ok(navigationUrl({...base,googleMapsUrl:'https://google.com.evil.example/maps'}).startsWith('https://www.google.com/maps/dir/'))
})
