import type { Place } from '../types/place'
import type { Rating } from '../types/rating'
import { isRating } from './ratings'
export const APP_KEY='berliner-data-v2'
export const LEGACY_KEY='berlin-entdecken-places-v1'
const PROFILE_KEY='berliner-local-profile-v1'
export interface AppData { version:2; places:Place[]; ratings:Rating[]; userId:string }
type StorageLike=Pick<Storage,'getItem'|'setItem'>
export function openLocalStore(storage:StorageLike,defaults:Place[]) {
    let raw=storage.getItem(APP_KEY)
    const legacyRaw=storage.getItem(LEGACY_KEY)
    let data:AppData
    if(raw!==null) {
        const parsed=JSON.parse(raw)
        if(parsed.version!==2 || !Array.isArray(parsed.places) || !Array.isArray(parsed.ratings) || !parsed.ratings.every(isRating) || typeof parsed.userId!=='string' || !parsed.userId) throw new Error('invalid_store')
        data=parsed
    } else {
        const places=legacyRaw===null?defaults:JSON.parse(legacyRaw)
        if(!Array.isArray(places)) throw new Error('invalid_legacy')
        let userId=storage.getItem(PROFILE_KEY)
        if(!userId) {userId=crypto.randomUUID();storage.setItem(PROFILE_KEY,userId)}
        data={version:2,places,ratings:[],userId}
    }
    return {data, save(places:Place[],ratings:Rating[]) {
        if(storage.getItem(APP_KEY)!==raw || (raw===null && storage.getItem(LEGACY_KEY)!==legacyRaw)) throw new Error('storage_conflict')
        if(!ratings.every(isRating)) throw new Error('invalid_ratings')
        const next:AppData={version:2,places,ratings,userId:data.userId}
        const encoded=JSON.stringify(next)
        // One atomic localStorage write: no half-saved place/rating pair.
        // The legacy key is retained unchanged as a migration backup.
        storage.setItem(APP_KEY,encoded); raw=encoded; data=next
        return next
    }}
}
