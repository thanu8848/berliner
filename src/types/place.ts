
export type PlaceCategory =
    | 'restaurant'
    | 'imbiss'
    | 'cafe'
    | 'bar'
    | 'kneipe'

export type PlaceStatus =
    | 'unentdeckt'
    | 'vorgemerkt'
    | 'empfohlen'
    | 'nicht_empfohlen'

export type SmokingPolicy =
    | 'indoor'
    | 'separate'
    | 'none'

export type Seating =
    | 'yes'
    | 'no'
    | 'unknown'

export type SeatingCapacity =
    | 'few'
    | 'some'
    | 'many'
    | 'unknown'


export type SeatingSpace =
    | 'cramped'
    | 'normal'
    | 'spacious'
    | 'unknown'

export interface SeatingDetails {
    available: Seating
    capacity?: SeatingCapacity
    indoor?: boolean
    outdoor?: boolean
    cozy?: boolean
    space?: SeatingSpace
}



export interface Place {
    id: string
    name: string
    category: PlaceCategory
    latitude: number
    longitude: number
    district: string
    neighborhood?: string
    status: PlaceStatus

    smokingAllowed?: boolean
    smokingPolicy?: SmokingPolicy
    address?: string
    osmId?: string
    openingHours?: string
    openingHoursSource?: 'osm'
    website?: string
    googleMapsUrl?: string
    payment?: { card?: true; cash?: true }
    notes?: string

    cuisine?: string[]
    seating?: SeatingDetails
}

