import { test } from 'node:test'
import assert from 'node:assert/strict'
import { berlinTime, defaults, discover, openingState, surprise, swipeAction } from '../src/services/discovery'
import type { Place } from '../src/types/place'

const monday = {day:0,minute:12*60}
test('Berlin time includes summer time and local day rollover',()=>{
    assert.deepEqual(berlinTime(new Date('2026-07-05T22:15Z')),{day:0,minute:15})
    assert.deepEqual(berlinTime(new Date('2026-01-04T22:15Z')),{day:6,minute:1395})
})
test('opening times: breaks, boundaries, midnight, tomorrow and uncertain rules',()=>{
    assert.equal(openingState('24/7',monday).open,true)
    assert.equal(openingState('Mo 12:00-12:20',monday).minutes,20)
    assert.equal(openingState('Mo 09:00-12:00,13:00-18:00',monday).time,'13:00')
    assert.equal(openingState('Mo 09:00-00:00',monday).open,true)
    assert.equal(openingState('Mo off; Tu 10:00-22:00',monday).time,'10:00')
    for(const value of [undefined,'Tu off','Mo 20:00-03:00','Mo 10:00-18:00; PH off'])
        assert.equal(openingState(value,monday).open,null)
})
test('filter combinations and random suggestions respect the eligible set',()=>{
    const p: Place = {id:'1',name:'A',district:'Mitte',category:'bar',status:'vorgemerkt',latitude:52.52,longitude:13.4,
        payment:{card:true},seating:{available:'yes',outdoor:true},openingHours:'24/7'}
    const places = [p,{...p,id:'2',longitude:13.6},{...p,id:'3',openingHours:undefined},{...p,id:'4',payment:undefined},{...p,id:'5',seating:undefined}]
    const filters = {...defaults,open:true,nearby:true,outdoor:true,card:true}
    assert.deepEqual(discover(places,filters,p,monday,[],'u'),[p])
    assert.deepEqual(discover(places,filters,null,monday,[],'u'),[])
    assert.equal(surprise([],null),undefined)
    assert.equal(surprise([p],p.id),p)
    assert.equal(surprise(places.slice(0,2),p.id),places[1])
})
test('only deliberate swipes change the panel by one step',()=>{
    assert.equal(swipeAction(-70,false),'expand')
    assert.equal(swipeAction(15,true),'stay')
    assert.equal(swipeAction(90,true),'collapse')
    assert.equal(swipeAction(90,false),'close')
})
