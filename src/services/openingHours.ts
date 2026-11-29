import type { PlaceCategory } from '../types/place'
import type { OsmPlace } from './osm'
import { matchImportedPlace } from './catalog'
import { normalizePlaceName, distanceInMeters } from './placeDuplicates'

// Automatic enrichment requires a unique business, not just a shared building.
export function reliableBusinessMatch(places: OsmPlace[], name: string, address: string,
    location?: { latitude: number; longitude: number } | null, category?: PlaceCategory): OsmPlace | null {
    const matches = matchImportedPlace(places, name, address, location)
    if (matches.length !== 1) return null
    const place = matches[0]
    if (category && category !== place.category) return null
    const identity = (value: string) => normalizePlaceName(value.toLowerCase().split(/\s+/)
        .filter(token => !['restaurant', 'café', 'cafe', 'imbiss', 'falafel'].includes(token)).join(' '))
    if (!identity(name) || identity(name) !== identity(place.name)) return null
    // Without address evidence, nearby is not sufficient for an automatic association.
    if (!/\S+\s+\d+[a-z]?(?:[-/]\d+[a-z]?)?(?:,|$)/i.test(address) && (!location || distanceInMeters(location, place) > 25)) return null
    return place
}

export interface HoursDraft { value: string; source?: 'osm'; manual: boolean }
export function applyOpeningHours(current: HoursDraft | null, value?: string): HoursDraft | null {
    if (current?.manual || current?.value || !value?.trim()) return current
    return { value, source: 'osm', manual: false }
}

// Read-only presentation of a deliberately small subset. All other OSM syntax
// (holidays, overnight rules, overlapping selectors, comments) stays verbatim.
export function weeklyHours(value: string): Array<{ day: string; hours: string }> | null {
    const days = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
    if (value === '24/7') return days.map(day => ({ day, hours: '00:00–24:00' }))
    const found = new Map<string, string>()
    for (const rule of value.split(';')) {
        const match = rule.trim().match(/^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))? (off|(?:\d{2}:\d{2}-\d{2}:\d{2})(?:,\d{2}:\d{2}-\d{2}:\d{2})*)$/)
        if (!match) return null
        const start = days.indexOf(match[1]), end = days.indexOf(match[2] ?? match[1])
        if (end < start) return null
        if (match[3] !== 'off') {
            let previousEnd = -1
            for (const range of match[3].split(',')) {
                const [from, endTime] = range.split('-').map(time => { const [h, m] = time.split(':').map(Number); return m < 60 && h <= 24 && (h < 24 || m === 0) ? h * 60 + m : NaN })
                const to = endTime === 0 && from > 0 ? 1440 : endTime
                if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to || from < previousEnd) return null
                previousEnd = to
            }
        }
        for (let i = start; i <= end; i++) {
            if (found.has(days[i])) return null
            found.set(days[i], match[3].replaceAll('-', '–').replaceAll(',', ', '))
        }
    }
    return days.filter(day => found.has(day)).map(day => ({ day, hours: found.get(day)! }))
}

export function openingHoursMatch(...args: Parameters<typeof reliableBusinessMatch>): OsmPlace | null {
    const place = reliableBusinessMatch(...args)
    return place?.openingHours?.trim() ? place : null
}
