import type { Place } from '../types/place'
import type { AppData } from './localStore'
import { places as samplePlaces } from '../data/places'
import { isRating } from './ratings'
import { categoryLabels, statusLabels } from '../data/placeLabels'
import { validLocation } from './placeValidation'
import { normalizePlaceName } from './placeDuplicates'

function validPlace(p: Place) {
    if (!p || typeof p.id !== 'string' || !p.id.trim() || typeof p.name !== 'string' || !p.name.trim()
        || typeof p.district !== 'string' || !validLocation(p)
        || typeof p.category !== 'string' || !Object.hasOwn(categoryLabels,p.category)
        || typeof p.status !== 'string' || !Object.hasOwn(statusLabels,p.status)) return false
    const strings = [p.address,p.neighborhood,p.notes,p.openingHours,p.googleMapsUrl,p.website,p.osmId]
    if (strings.some(s=>s!==undefined && typeof s !== 'string')) return false
    if (p.cuisine !== undefined && (!Array.isArray(p.cuisine) || !p.cuisine.every(c=>typeof c==='string'))) return false
    if (p.smokingPolicy !== undefined && !['none','indoor','separate'].includes(p.smokingPolicy)) return false
    if (p.openingHoursSource !== undefined && p.openingHoursSource !== 'osm') return false
    if (p.payment !== undefined && (!p.payment || typeof p.payment !== 'object' || Array.isArray(p.payment)
        || [p.payment.card,p.payment.cash].some(v=>v!==undefined && v!==true))) return false
    const s = p.seating
    return s === undefined || (s && ['yes','no','unknown'].includes(s.available)
        && (s.space===undefined || ['unknown','cramped','normal','spacious'].includes(s.space))
        && (s.capacity===undefined || ['unknown','few','some','many'].includes(s.capacity))
        && [s.indoor,s.outdoor,s.cozy].every(v=>v===undefined || typeof v==='boolean'))
}

export function prepareImport(text: string, local: AppData) {
    const file: AppData = JSON.parse(text)
    if (file?.version !== 2 || typeof file.userId !== 'string' || !file.userId.trim()
        || !Array.isArray(file.places) || !file.places.every(validPlace)
        || !Array.isArray(file.ratings) || !file.ratings.every(isRating)) throw Error('invalid_backup')
    const source = new Set(file.places.map(p=>p.id))
    if (source.size !== file.places.length || file.ratings.some(r=>!source.has(r.placeId))) throw Error('invalid_links')
    // The store returns this exact array only until the first local save.
    const fresh = local.places === samplePlaces && !local.ratings.length
    const existing = fresh ? [] : local.places
    const ids = new Set(existing.map(p=>p.id))
    const key = (p:Place)=>JSON.stringify([normalizePlaceName(p.name) || p.name,p.latitude,p.longitude])
    const keys = new Set(existing.map(key))
    const osm = new Set(existing.map(p=>p.osmId).filter(Boolean))
    const places = file.places.filter(p=>{
        if (ids.has(p.id) || keys.has(key(p)) || (p.osmId && osm.has(p.osmId))) return false
        // Keep intentionally distinct entries from the same backup together.
        return true
    })
    const added = new Set(places.map(p=>p.id))
    const ratings = file.ratings.filter(r=>added.has(r.placeId)).map(r=>({
        ...r, id:crypto.randomUUID(), userId:r.userId===file.userId ? local.userId : r.userId
    }))
    return {places,ratings,skipped:file.places.length-places.length,fresh}
}
