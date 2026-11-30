import { ratingKeys } from '../types/rating'
import type { Rating, Scores } from '../types/rating'
import type { PlaceStatus } from '../types/place'
export const ratingLabels = { foodDrink:'Essen & Getränke', value:'Preis-Leistung', atmosphere:'Atmosphäre' }
export const canRate = (status:PlaceStatus) => status==='empfohlen' || status==='nicht_empfohlen'
export function validScores(scores: unknown): scores is Scores {
    return Boolean(scores && typeof scores==='object' && !Array.isArray(scores) && Object.entries(scores).every(([key,v])=>ratingKeys.includes(key as typeof ratingKeys[number]) && typeof v==='number' && Number.isFinite(v) && v>=1 && v<=10 && Number.isInteger(v*2)))
}
export function isRating(value:unknown):value is Rating {
    if(!value || typeof value!=='object') return false
    const r=value as Rating
    return [r.id,r.placeId,r.userId].every(v=>typeof v==='string' && v.length>0) && validScores(r.scores)
        && [null,'empfohlen','nicht_empfohlen'].includes(r.recommendation) && typeof r.createdAt==='string' && typeof r.updatedAt==='string' && Number.isFinite(Date.parse(r.createdAt)) && Number.isFinite(Date.parse(r.updatedAt))
}
export function latestRatings(ratings:Rating[]):Rating[] {
    const unique=new Map<string,Rating>()
    for(const r of ratings.filter(isRating)) {
        const key=JSON.stringify([r.placeId,r.userId]), old=unique.get(key)
        if(!old || Date.parse(r.updatedAt)>Date.parse(old.updatedAt) || (r.updatedAt===old.updatedAt && r.id>old.id)) unique.set(key,r)
    }
    return [...unique.values()]
}
const mean=(values:number[])=>values.length ? values.reduce((a,b)=>a+b,0)/values.length : null
export const personalAverage=(scores:Scores)=>mean(ratingKeys.flatMap(key=>scores[key]===undefined?[]:[scores[key]!]))
export function aggregateRatings(ratings:Rating[],placeId:string) {
    const active=latestRatings(ratings).filter(r=>r.placeId===placeId && r.recommendation!==null && personalAverage(r.scores)!==null)
    const categories=Object.fromEntries(ratingKeys.map(key=>[key,mean(active.flatMap(r=>r.scores[key]===undefined?[]:[r.scores[key]!]))])) as Record<typeof ratingKeys[number],number|null>
    return {categories, overall:mean(active.map(r=>personalAverage(r.scores)!)),count:active.length}
}
export function updateRating(ratings:Rating[],placeId:string,userId:string,scores:Scores,status:PlaceStatus,now=new Date().toISOString(),newId=crypto.randomUUID()):Rating[] {
    if(!validScores(scores)) throw new Error('invalid_scores')
    const current=latestRatings(ratings).find(r=>r.placeId===placeId && r.userId===userId)
    const others=ratings.filter(r=>r.placeId!==placeId || r.userId!==userId)
    if(!Object.keys(scores).length) return others
    return [...others,{id:current?.id ?? newId,placeId,userId,scores:{...scores},recommendation:canRate(status)?status as 'empfohlen'|'nicht_empfohlen':null,createdAt:current?.createdAt??now,updatedAt:now}]
}
