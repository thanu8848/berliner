import { berlinOrtsteile, getDistrictForNeighborhood } from '../data/berlinOrtsteile'
import { locateNeighborhood, type Boundary } from './neighborhoodBoundaries'
import { canRate } from './ratings'
import type { Place } from '../types/place'

export function progress(places: Place[], boundaries: Boundary[]) {
    const areas = berlinOrtsteile.map(name => ({
        name, district:getDistrictForNeighborhood(name), places:[] as Place[], visited:0
    }))
    const byName = new Map(areas.map(area => [area.name,area]))
    const names = new Map<string,string>()
    let visits = 0
    for (const place of places) {
        const visited = canRate(place.status)
        if (visited) visits++
        let area = byName.get(place.neighborhood ?? '')
        if (!area && boundaries.length) {
            const match = locateNeighborhood(boundaries,place)
            if (!match.uncertain && match.name) area = byName.get(match.name)
        }
        if (!area) continue
        names.set(place.id,area.name)
        area.places.push(place)
        if (visited) area.visited++
    }
    const districts = [...new Set(areas.map(a=>a.district))].sort((a,b)=>a.localeCompare(b,'de'))
        .map(name=>{
            const parts = areas.filter(a=>a.district===name)
            return {name,parts,visited:parts.filter(a=>a.visited).length}
        })
    const targets = areas.filter(a=>a.places.length && !a.visited).flatMap(a=>a.places)
    return {areas,byName,names,districts,visits,targets,
        explored:areas.filter(a=>a.visited).length,unassigned:places.length-names.size}
}

// Local equirectangular projection with the longitude scale at Berlin's latitude.
export function cityGeometry(boundaries: Boundary[]) {
    const left = Math.min(...boundaries.map(b=>b.bounds[0]))
    const top = Math.max(...boundaries.map(b=>b.bounds[3]))
    const width = Math.max(...boundaries.map(b=>b.bounds[2])) - left
    const sx = 600 / width, sy = sx / Math.cos(52.52 * Math.PI / 180)
    const height = (top - Math.min(...boundaries.map(b=>b.bounds[1]))) * sy
    const shapes = boundaries.map(b=>({
        name:b.name,
        path:b.polygons.flatMap(polygon=>polygon.map(ring=>
            'M'+ring.map(([x,y])=>((x-left)*sx).toFixed(1)+','+((top-y)*sy).toFixed(1)).join(' ')+'Z'
        )).join('')
    }))
    return {viewBox:'-4 -4 608 '+(height+8),shapes}
}
