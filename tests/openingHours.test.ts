import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { applyOpeningHours, openingHoursMatch, weeklyHours } from '../src/services/openingHours'
import type { OsmPlace } from '../src/services/osm'
const shop: OsmPlace = { osmId:'node/1', name:'Humbaba', address:'Turmstraße 85, 10551 Berlin', category:'imbiss', latitude:52.5263, longitude:13.3382, cuisine:[], openingHours:'Mo-Sa 10:00-22:00; Su off; PH off' }

test('opening hours require a unique business with matching address or close coordinates', () => {
 assert.equal(openingHoursMatch([shop], 'Falafel Humbaba', 'Turmstr. 85, 10551 Berlin'), shop)
 assert.equal(openingHoursMatch([shop], 'Unrelated café', shop.address!), null)
 assert.equal(openingHoursMatch([shop], 'Humbaba', ''), null)
 assert.equal(openingHoursMatch([shop], 'Humbaba', 'Turmstraße 86, 10551 Berlin'), null)
 assert.equal(openingHoursMatch([shop], 'Humbaba', '', shop), shop)
 assert.equal(openingHoursMatch([shop], 'Humbaba', shop.address!,shop,'cafe'),null)
 assert.equal(openingHoursMatch([shop], 'Humbaba', 'Berlin', {...shop,latitude:52.527}),null)
 assert.equal(openingHoursMatch([shop], 'Humbaba', '', {...shop,latitude:52.527}), null)
 assert.equal(openingHoursMatch([{...shop,openingHours:undefined}], 'Humbaba',shop.address!), null)
})
test('businesses at one address and multiple branches are not mixed', () => {
 const other = {...shop,osmId:'node/2',name:'Other café',openingHours:'24/7'}
 assert.equal(openingHoursMatch([shop,other], 'Falafel Humbaba',shop.address!), shop)
 assert.equal(openingHoursMatch([shop,other], 'Other café',shop.address!), other)
 assert.equal(openingHoursMatch([shop,{...shop,osmId:'node/3'}], 'Humbaba',shop.address!), null)
 assert.equal(openingHoursMatch([shop,{...shop,name:'Humbaba Grill',osmId:'node/3'}], 'Humbaba',shop.address!), null)
})
test('manual edits including deliberate clearing cannot be replaced by later results', () => {
 assert.deepEqual(applyOpeningHours(null,shop.openingHours), {value:shop.openingHours,source:'osm',manual:false})
 for (const value of ['Monday 12–18', '']) {
  const manual = {value,manual:true}
  assert.equal(applyOpeningHours(manual,shop.openingHours),manual)
 }
 assert.equal(applyOpeningHours(null,undefined),null)
 const existing = {value:'24/7',manual:false,source:'osm' as const}
 assert.equal(applyOpeningHours(existing,shop.openingHours),existing)
})
test('weekly presentation supports only unambiguous rules and never rewrites complex values', () => {
 assert.equal(weeklyHours('Mo-Fr 09:00-18:00; Sa 10:00-12:00; Su off')?.length,7)
 assert.equal(weeklyHours('24/7')?.length,7)
 assert.equal(weeklyHours('Mo-Sa 11:00-00:00; Su 12:00-00:00')?.length,7)
 for (const value of ['Mo-Fr 09:00-18:00; PH off','Mo 20:00-02:00','Mo 20:00-26:00','Mo 09:00-18:00; Mo 10:00-12:00','Mo 09:00-12:00,11:00-13:00','Mo 09:60-18:00','Mo 09:00+','"by appointment"','']) assert.equal(weeklyHours(value),null,value)
 assert.deepEqual(weeklyHours('Mo 09:00-12:00,14:00-18:00'),[{day:'Mo',hours:'09:00–12:00, 14:00–18:00'}])
})
test('built catalogue includes real opening hours and continues to support records without them', () => {
 const manifest = JSON.parse(readFileSync('public/catalog/manifest.json','utf8'))
 const { places } = JSON.parse(readFileSync(`public/catalog/${manifest.file}`,'utf8'))
 assert.ok(places.some((p:OsmPlace)=>typeof p.openingHours==='string' && p.openingHours.length>0))
 assert.ok(places.some((p:OsmPlace)=>p.openingHours===undefined))
 const humbaba = places.find((p:OsmPlace)=>p.osmId==='node/2470183077')
 assert.ok(humbaba)
})
