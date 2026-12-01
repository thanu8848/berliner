import type { Place, PlaceCategory, PlaceStatus } from '../types/place'
export const statusColors = { unentdeckt: '#969AA1', vorgemerkt: '#DCA93E', empfohlen: '#2D9B77', nicht_empfohlen: '#C45B58' }
export function filterPlaces(places: Place[], category: PlaceCategory | '', status: PlaceStatus | '') {
    return places.filter(p => (!category || p.category === category) && (!status || p.status === status))
}
// Group only identical coordinates. Never merge business records or infer identity.
export function mapGroups(places: Place[]) {
    const groups = new Map<string, Place[]>()
    for (const place of places) {
        if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) continue
        const key = `${place.longitude},${place.latitude}`
        const group = groups.get(key)
        if (group) group.push(place); else groups.set(key, [place])
    }
    return { type: 'FeatureCollection' as const, features: [...groups.entries()].map(([key, group]) => ({
        type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [group[0].longitude, group[0].latitude] },
        properties: { key, ids: JSON.stringify(group.map(p => p.id)), size: group.length,
            color: group.length === 1 ? statusColors[group[0].status] : '#425b68' }
    })) }
}
export function navigationUrl(place: Place) {
    if (place.googleMapsUrl) try {
        const url = new URL(place.googleMapsUrl)
        if (url.protocol === 'https:' && (url.hostname === 'maps.app.goo.gl' ||
            (url.hostname === 'goo.gl' && url.pathname.startsWith('/maps/')) ||
            (['google.com','www.google.com','maps.google.com','google.de','www.google.de'].includes(url.hostname) && url.pathname.startsWith('/maps')))) return url.href
    } catch { /* Use address/coordinates for invalid imported links. */ }
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place.address?.trim() || `${place.latitude},${place.longitude}`)}`
}
