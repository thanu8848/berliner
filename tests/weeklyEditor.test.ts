import {test} from 'node:test'
import assert from 'node:assert/strict'
import {emptyWeek,parseWeek,serializeWeek} from '../src/services/weeklyEditor'
test('regular hours, closed days, multiple slots and 24/7 survive editing',()=>{
 for(const text of ['Mo-Fr 10:00-22:00; Sa 12:00-23:00; Su off','Mo 12:00-15:00,18:00-23:00','24/7','Mo 10:00-00:00']) {
  const week=parseWeek(text)!;assert.ok(week);assert.deepEqual(parseWeek(serializeWeek(week)),week)
 }
 assert.equal(serializeWeek(emptyWeek()),'')
})
test('overnight slots are split across calendar days without semicolon override losses',()=>{
 const week=emptyWeek();week[0]={mode:'open',slots:[{start:'20:00',end:'02:00'}]};week[1]={mode:'closed',slots:[]}
 assert.equal(serializeWeek(week),'Mo 20:00-24:00; Tu 00:00-02:00')
 week[6]={mode:'open',slots:[{start:'22:00',end:'03:00'}]}
 assert.equal(serializeWeek(week),'Mo 00:00-03:00,20:00-24:00; Tu 00:00-02:00; Su 22:00-24:00')
 assert.ok(parseWeek(serializeWeek(week)))
})
test('unsupported exceptions and free text never enter the simple editor',()=>{
 for(const raw of ['Mo-Fr 10:00-18:00; PH off','Jun-Aug Mo-Su 09:00-17:00','Mo 20:00-02:00','Su[1] 10:00-12:00','Mo 10:00-18:00; Mo 12:00-14:00','"on appointment"']) assert.equal(parseWeek(raw),null)
})
test('invalid times are rejected; copying days yields independent slot values',()=>{
 const week=emptyWeek();week[0]={mode:'open',slots:[{start:'10:00',end:'10:00'}]};assert.throws(()=>serializeWeek(week))
 week[0].slots[0].end='25:00';assert.throws(()=>serializeWeek(week))
 week[0].slots[0].end='18:00';week[1]=structuredClone(week[0]);week[1].slots[0].end='19:00'
 assert.equal(week[0].slots[0].end,'18:00');assert.ok(serializeWeek(week))
})
