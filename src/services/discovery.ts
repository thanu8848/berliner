import type { Place, PlaceCategory, PlaceStatus } from '../types/place'
import type { Rating } from '../types/rating'
import { weeklyHours } from './openingHours'
import { distanceInMeters } from './placeDuplicates'
import { latestRatings, personalAverage } from './ratings'
import { filterPlaces } from './mapGroups'

const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
})
const days = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
export function berlinTime(date: Date) {
    const parts = Object.fromEntries(clock.formatToParts(date).map(p => [p.type, p.value]))
    return { day: days.indexOf(parts.weekday.slice(0, 2)), minute: Number(parts.hour)*60 + Number(parts.minute) }
}
function minutes(time: string) {
    const [hour, minute] = time.split(':').map(Number)
    return hour * 60 + minute
}
export function openingState(value: string | undefined, now: ReturnType<typeof berlinTime>) {
    if (value === '24/7') return { open: true, label: 'Rund um die Uhr geöffnet' }
    const rows = value && weeklyHours(value)
    const today = rows && rows.find(row => row.day === days[now.day])?.hours
    if (!today) return { open: null, label: 'Öffnungsstatus unbekannt' }
    if (today !== 'off') {
        for (const range of today.split(', ')) {
            const [start, end] = range.split('–')
            if (now.minute < minutes(start)) return { open: false, label: 'Geschlossen · Öffnet um {{time}}', time: start }
            const left = (minutes(end) || 1440) - now.minute
            if (left > 0) return { open: true, label: left <= 30 ? 'Schließt in {{minutes}} Min.' : 'Geöffnet bis {{time}}', time: end, minutes: left }
        }
    }
    const tomorrow = rows && rows.find(row => row.day === days[(now.day+1)%7])?.hours
    return tomorrow && tomorrow !== 'off'
        ? { open: false, label: 'Geschlossen · Morgen ab {{time}}', time: tomorrow.split('–')[0] }
        : { open: false, label: 'Geschlossen' }
}

export type Position = Pick<Place, 'longitude' | 'latitude'>
export interface Filters {
    category: PlaceCategory | ''
    status: PlaceStatus | ''
    open: boolean
    nearby: boolean
    outdoor: boolean
    card: boolean
    rated: boolean
}
export const defaults: Filters = { category:'', status:'', open:false, nearby:false, outdoor:false, card:false, rated:false }

export function discover(places: Place[], filters: Filters, position: Position | null,
    now: ReturnType<typeof berlinTime> | null, ratings: Rating[], userId: string) {
    const favorites = filters.rated && new Set(latestRatings(ratings)
        .filter(r => r.userId === userId && r.recommendation !== null && (personalAverage(r.scores) ?? 0) >= 8)
        .map(r => r.placeId))
    return filterPlaces(places, filters.category, filters.status).filter(p =>
        (!filters.nearby || (position && distanceInMeters(position, p) <= 2000)) &&
        (!filters.outdoor || (p.seating?.available === 'yes' && p.seating.outdoor)) &&
        (!filters.card || p.payment?.card) &&
        (!favorites || favorites.has(p.id)) &&
        (!filters.open || (now && openingState(p.openingHours, now).open)))
}

export function surprise(places: Place[], previous?: string | null) {
    const pool = places.length > 1 ? places.filter(p => p.id !== previous) : places
    return pool[Math.floor(Math.random() * pool.length)]
}

export function swipeAction(delta: number, expanded: boolean) {
    if (delta > 44) return expanded ? 'collapse' : 'close'
    if (delta < -44 && !expanded) return 'expand'
    return 'stay'
}
