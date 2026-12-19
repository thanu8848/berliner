import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paymentLabel, paymentOptions } from '../src/services/payment'
import { openLocalStore, LEGACY_KEY } from '../src/services/localStore'

test('payment options only assert confirmed methods', () => {
    assert.equal(paymentLabel(undefined), null)
    assert.equal(paymentOptions(false, false), undefined)
    assert.equal(paymentLabel(paymentOptions(true, false)), 'Kartenzahlung möglich')
    assert.equal(paymentLabel(paymentOptions(false, true)), 'Barzahlung möglich')
    assert.equal(paymentLabel(paymentOptions(true, true)), 'Karte & Bar')
})

test('old places, status changes, clearing payment and deleting survive reload', () => {
    const values = new Map([[LEGACY_KEY, JSON.stringify([{id:'1', name:'Café', status:'empfohlen'}])]])
    const load = () => openLocalStore({
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => { values.set(key, value) }
    }, [])
    const store = load()
    const old = store.data.places[0]
    assert.equal(old.payment, undefined)
    store.save([{...old, payment:paymentOptions(false, true)}], [])
    const edit = load()
    edit.save([{...edit.data.places[0], status:'vorgemerkt'}], [])
    assert.deepEqual(load().data.places[0].payment, {cash:true})
    edit.save([{...old, payment:paymentOptions(false, false)}], [])
    assert.ok(!('payment' in load().data.places[0]))
    edit.save([], [])
    assert.deepEqual(load().data.places, [])
})
