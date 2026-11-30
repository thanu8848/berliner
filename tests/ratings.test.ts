import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validScores,updateRating,aggregateRatings,personalAverage,latestRatings} from '../src/services/ratings'
import {openLocalStore,APP_KEY,LEGACY_KEY} from '../src/services/localStore'
import type {Place} from '../src/types/place'
const now='2026-11-30T10:00:00Z',later='2026-11-30T11:00:00Z'
test('scores accept optional categories and only 1–10 in half steps',()=>{
 for(let value=1;value<=10;value+=.5) assert.equal(validScores({foodDrink:value}),true)
 for(const value of [0,10.5,1.1,-1,NaN,Infinity,'8',null]) assert.equal(validScores({foodDrink:value}),false)
 assert.equal(validScores({}),true);assert.equal(validScores({unknown:8}),false)
 assert.equal(personalAverage({foodDrink:8.5,value:7}),7.75)
})
test('community averages weight people equally and categories independently',()=>{
 let rows=updateRating([],'p','A',{foodDrink:8,value:7,atmosphere:9},'empfohlen',now)
 rows=updateRating(rows,'p','B',{foodDrink:9},'nicht_empfohlen',now)
 assert.deepEqual(aggregateRatings(rows,'p'),{overall:8.5,count:2,categories:{foodDrink:8.5,value:7,atmosphere:9}})
 assert.equal(aggregateRatings(rows,'other').overall,null)
 assert.equal(aggregateRatings([],'p').count,0)
})
test('editing retains identity and creation time, deleting affects only current person',()=>{
 let rows=updateRating([],'p','A',{foodDrink:8},'empfohlen',now)
 const first=rows[0]
 rows=updateRating(rows,'p','B',{value:6},'empfohlen',now)
 rows=updateRating(rows,'p','A',{foodDrink:9},'nicht_empfohlen',later)
 const mine=rows.find(r=>r.userId==='A')!
 assert.equal(mine.id,first.id);assert.equal(mine.createdAt,now);assert.equal(mine.updatedAt,later)
 assert.equal(aggregateRatings([...rows,first],'p').count,2)
 assert.equal(latestRatings([...rows,first]).find(r=>r.userId==='A')?.scores.foodDrink,9)
 rows=updateRating(rows,'p','A',{},'empfohlen',later)
 assert.equal(rows.length,1);assert.equal(rows[0].userId,'B')
})
test('status pauses and restores scores without changing the recommendation from numbers',()=>{
 let rows=updateRating([],'p','A',{foodDrink:1},'empfohlen',now)
 assert.equal(rows[0].recommendation,'empfohlen')
 rows=updateRating(rows,'p','A',rows[0].scores,'vorgemerkt',later)
 assert.equal(rows[0].scores.foodDrink,1);assert.equal(aggregateRatings(rows,'p').count,0)
 rows=updateRating(rows,'p','A',rows[0].scores,'nicht_empfohlen',later)
 assert.equal(aggregateRatings(rows,'p').overall,1)
 assert.throws(()=>updateRating(rows,'p','A',{foodDrink:0},'empfohlen'))
})
function memory() {const data=new Map<string,string>();return {data,getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value)}}}
const place:Place={id:'p',name:'Legacy',category:'cafe',latitude:52.5,longitude:13.4,district:'Mitte',status:'empfohlen',googleMapsUrl:'https://maps.app.goo.gl/example',openingHours:'Mo-Fr 10:00-18:00; PH off'}
test('legacy migration preserves original data, profile and separate ratings atomically',()=>{
 const storage=memory();const legacy=JSON.stringify([place]);storage.setItem(LEGACY_KEY,legacy)
 const store=openLocalStore(storage,[]),profile=store.data.userId
 assert.deepEqual(store.data.places,[place]);assert.equal(storage.getItem(APP_KEY),null)
 const ratings=updateRating([],'p',profile,{foodDrink:8},'empfohlen',now)
 store.save([place],ratings)
 const loaded=openLocalStore(storage,[])
 assert.equal(loaded.data.userId,profile);assert.deepEqual(loaded.data.ratings,ratings)
 assert.deepEqual(loaded.data.places,[place]);assert.equal(storage.getItem(LEGACY_KEY),legacy)
 assert.equal('foodDrink' in loaded.data.places[0],false)
})
test('storage failures and stale tabs cannot overwrite earlier valid data',()=>{
 const storage=memory(),a=openLocalStore(storage,[place]),b=openLocalStore(storage,[place])
 a.save([place],[]);const before=storage.getItem(APP_KEY)
 assert.throws(()=>b.save([],[]),/storage_conflict/);assert.equal(storage.getItem(APP_KEY),before)
 const failing={getItem:storage.getItem,setItem:()=>{throw new Error('quota')}}
 const c=openLocalStore(failing,[]);assert.throws(()=>c.save([],[]),/quota/)
 assert.equal(storage.getItem(APP_KEY),before)
 storage.setItem(APP_KEY,'broken');assert.throws(()=>openLocalStore(storage,[]));assert.equal(storage.getItem(APP_KEY),'broken')
})
