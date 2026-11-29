import { test } from 'node:test'
import assert from 'node:assert/strict'
import { automaticLocation, groupAddressCandidates } from '../src/services/importLocationSuggestion'
import { reliableBusinessMatch, applyOpeningHours } from '../src/services/openingHours'
import { locateNeighborhood } from '../src/services/neighborhoodBoundaries'
import { readFileSync } from 'node:fs'
import type { OsmPlace } from '../src/services/osm'
const address = 'Marienburger Straße 26B, 10405 Berlin'
const house = {latitude:52.5338,longitude:13.4286,address,verifiedAddress:address,approximate:false}
const shop:OsmPlace={...house, name:'Quantuan',osmId:'node/test',category:'restaurant',cuisine:[], website:'https://example.com'}
test('unique business coordinates and website are available even without opening hours',()=>{
 assert.equal(reliableBusinessMatch([shop],'Quantuan',address),shop)
 assert.equal(reliableBusinessMatch([shop],'Quantuan',''),null)
 assert.equal(reliableBusinessMatch([shop],'Quantuan',address,{latitude:52.6,longitude:13.4}),null)
 assert.equal(reliableBusinessMatch([shop],'Other business',address),null)
 assert.equal(reliableBusinessMatch([shop,{...shop,osmId:'node/second'}],'Quantuan',address),null)
})
test('verified house address needs no catalogue business and keeps business candidates distinct',()=>{
 const other={...house,latitude:house.latitude+.0001,address:'Other shop, '+address}
 assert.equal(automaticLocation([house,other],address),house)
 assert.equal(groupAddressCandidates([house,other]).length,2)
 assert.equal(reliableBusinessMatch([shop],'Another business',address),null)
 assert.equal(automaticLocation([{...house,verifiedAddress:'Marienburger Straße 29, 10405 Berlin'}],address),null)
 assert.equal(automaticLocation([{...house,approximate:true}],address),null)
 assert.equal(automaticLocation([house,{...house,latitude:house.latitude+.003}],address),null)
 // Every pair must agree: a chain of nearby points cannot span multiple buildings.
 assert.equal(automaticLocation([{...house,latitude:house.latitude-.0002},house,{...house,latitude:house.latitude+.0002}],address),null)
})
test('house coordinates resolve to official Prenzlauer Berg boundaries',()=>{
 const data=JSON.parse(readFileSync('public/boundaries/ortsteile-2026-11-28.json','utf8'))
 const result=locateNeighborhood(data.boundaries ?? data,house)
 assert.equal(result.name,'Prenzlauer Berg')
 assert.equal(result.uncertain,false)
})
test('manually cleared opening hours remain empty during repeated enrichment',()=>{
 const manual={value:'',manual:true}
 assert.equal(applyOpeningHours(manual,'24/7'),manual)
})
