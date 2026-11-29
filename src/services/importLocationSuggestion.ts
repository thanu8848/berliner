import { distanceInMeters } from './placeDuplicates'
import type { AddressLocation } from './addressLookup'
import { berlinAddress, insideBerlin } from './addressLookup'
import type { Boundary } from './neighborhoodBoundaries'
import { locateNeighborhood } from './neighborhoodBoundaries'

export function shouldAutoLookup(importedAddress: string, currentAddress: string, hasLocation: boolean): boolean {
    return !hasLocation && Boolean(berlinAddress(importedAddress)) && berlinAddress(importedAddress) === berlinAddress(currentAddress)
}
export function suggestedNeighborhood(results: AddressLocation[], boundaries: Boundary[]): string | null {
    if (results.length !== 1 || results[0].approximate) return null
    const result = locateNeighborhood(boundaries, results[0])
    return result.uncertain ? null : result.name
}

// Accept only a verified complete address with spatially consistent results.
// This chooses a house location, never a business identity or its metadata.
export function automaticLocation(results: AddressLocation[], requestedAddress: string): AddressLocation | null {
    const address = berlinAddress(requestedAddress)?.toLocaleLowerCase('de-DE')
    if (!address || !results.length) return null
    if (!results.every(place => !place.approximate && insideBerlin(place.latitude, place.longitude)
        && typeof place.verifiedAddress === 'string'
        && berlinAddress(place.verifiedAddress)?.toLocaleLowerCase('de-DE') === address)) return null
    const first = results[0]
    return results.every(a => results.every(b => distanceInMeters(a, b) <= 30)) ? first : null
}

export function groupAddressCandidates(results: AddressLocation[]): AddressLocation[] {
    const seen = new Set<string>()
    return results.filter(place => {
        const verified = place.verifiedAddress && berlinAddress(place.verifiedAddress)
        if (place.approximate || !verified || !insideBerlin(place.latitude, place.longitude)) return true
        const key = JSON.stringify([verified.toLocaleLowerCase('de-DE'), place.latitude, place.longitude,
            place.address.trim().replace(/\s+/g, ' ').toLocaleLowerCase('de-DE')])
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
}
