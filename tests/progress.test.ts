import { places as sample } from '../src/data/places'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { progress, cityGeometry } from '../src/services/progress'
import { prepareImport } from '../src/services/backup'
import { updateRating } from '../src/services/ratings'
import type { Place } from '../src/types/place'
import type { AppData } from '../src/services/localStore'

const boundaries = JSON.parse(readFileSync('public/boundaries/ortsteile-2026-11-28.json','utf8'))
const place:Place={id:'a',name:'Test',latitude:52.52,longitude:13.405,category:'bar',district:'Mitte',status:'empfohlen'}
const data:AppData={version:2,userId:'a',places:[place],ratings:updateRating([],place.id,'a',{value:8},place.status)}
test('97 shapes and 12 districts, unambiguous fallback, one count per neighbourhood',()=>{
    const result=progress([place,{...place,id:'b',status:'nicht_empfohlen'},
        {...place,id:'c',status:'vorgemerkt',neighborhood:'Moabit'},
        {...place,id:'d',latitude:0,longitude:0,status:'unentdeckt'}],boundaries)
    assert.equal(cityGeometry(boundaries).shapes.length,97)
    assert.equal(result.areas.length,97)
    assert.equal(result.districts.length,12)
    assert.equal(result.explored,1)
    assert.equal(result.visits,2)
    assert.equal(result.unassigned,1)
    assert.equal(result.names.get('a'),'Mitte')
    assert.deepEqual(result.targets.map(p=>p.id),['c'])
    assert.equal(progress([],boundaries).explored,0)
})
test('manual neighbourhood wins and targets exclude visited areas',()=>{
    const r=progress([{...place,neighborhood:'Moabit',status:'nicht_empfohlen'},
        {...place,id:'b',neighborhood:'Moabit',status:'vorgemerkt'}],boundaries)
    assert.equal(r.byName.get('Moabit')?.visited,1)
    assert.equal(r.targets.length,0)
})
test('backup moves personal ratings to local profile and skips existing places',()=>{
    const batch=prepareImport(JSON.stringify(data),{version:2,userId:'new',places:[],ratings:[]})
    assert.equal(batch.ratings[0].userId,'new')
    assert.deepEqual(batch.ratings[0].scores,{value:8})
    assert.deepEqual(prepareImport(JSON.stringify(data),data),{places:[],ratings:[],skipped:1,fresh:false})
    assert.equal(prepareImport(JSON.stringify({...data,ratings:[],places:[{...place,id:'new'}]}),data).skipped,1)
})
test('malformed, duplicate and orphaned backup records fail before writing',()=>{
    for(const input of [null,{...data,version:4},{...data,places:[]},{...data,places:[place,place]},
        {...data,places:[{...place,latitude:999}]},{...data,places:[{...place,notes:42}]}])
        assert.throws(()=>prepareImport(JSON.stringify(input),data))
})

test('the initial sample does not block restoration, saved places stay protected',()=>{
    const backup=JSON.stringify({...data,ratings:[],places:[{...sample[0],notes:'Changed'}]})
    const local={...data,ratings:[],places:sample}
    assert.equal(prepareImport(backup,local).places[0].notes,'Changed')
    assert.equal(prepareImport(backup,{...local,places:[...sample]}).skipped,1)
})
