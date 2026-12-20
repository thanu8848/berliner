import type { Rating } from '../types/rating'
import { useImperativeHandle, type Ref, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Map, Marker, NavigationControl, GeolocateControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { GeoJSONSource } from 'maplibre-gl'
import PlaceDetails from './PlaceDetails'
import DiscoveryBar from './DiscoveryBar'
import { berlinTime, defaults, discover, surprise, type Filters, type Position } from '../services/discovery'
import { distanceInMeters } from '../services/placeDuplicates'
import { mapGroups } from '../services/mapGroups'
import { statusLabels } from '../data/placeLabels'
import { bindMapLanguage } from '../services/mapLanguage'
import { loadCatalog } from '../services/catalog'
import { matchMapPlaces } from '../services/mapPlaces'
import type { MapPlace } from '../services/mapPlaces'
import type { OsmPlace } from '../services/osm'
import { categoryLabels } from '../data/placeLabels'
import type { Place } from '../types/place'
setWorkerUrl(workerUrl)
export interface Location { latitude: number; longitude: number }
interface Props {
    revealPlace?: Ref<(id:string)=>void>
    ratings: Rating[]
    userId: string
    places: Place[]
    selection: Location | null
    picking: boolean
    draggableSelection?: boolean
    onChoosePlace: (place: OsmPlace) => boolean
    onPick: (point: Location) => void
    onEdit: (place: Place) => void
    onDelete: (place: Place) => void
}
export default function MapView(props: Props) {
    const container = useRef<HTMLDivElement>(null)
    const mapRef = useRef<Map | null>(null)
    const latest = useRef(props)
    useEffect(() => { latest.current = props })
    const filterPanel = useRef<HTMLDetailsElement>(null)
    const [filters,setFilters] = useState<Filters>(defaults)
    const [position,setPosition] = useState<Position | null>(null)
    const [pending,setPending] = useState(false)
    const request = useRef(0)
    const [now,setNow] = useState(()=>berlinTime(new Date()))
    useEffect(()=>{
        const refresh = () => {
            const next = berlinTime(new Date())
            setNow(old => old.minute === next.minute && old.day === next.day ? old : next)
        }
        const timer = window.setInterval(refresh, 15000)
        document.addEventListener('visibilitychange',refresh)
        return () => { clearInterval(timer); document.removeEventListener('visibilitychange',refresh) }
    },[])
    const filterTime = filters.open ? now : null
    const visiblePlaces = useMemo(()=>discover(props.places,filters,position,filterTime,props.ratings,props.userId),
        [props.places,filters,position,filterTime,props.ratings,props.userId])
    const visibleRef = useRef(visiblePlaces)
    useEffect(() => { visibleRef.current = visiblePlaces }, [visiblePlaces])
    const fromMenu = useRef(false)
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [groupLabel, setGroupLabel] = useState('Orte an diesem Standort')
    const [groupIds, setGroupIds] = useState<string[]>([])
    const [listOpen, setListOpen] = useState(false)
    const listHeading = useRef<HTMLHeadingElement>(null)
    useEffect(() => { if(listOpen || groupIds.length) listHeading.current?.focus() }, [listOpen, groupIds])
    const selected = visiblePlaces.find(p=>p.id===selectedId)
    // Discard a selection that disappeared after a deletion or closing time.
    if (selectedId && !selected) setSelectedId(null)
    const closeSelection = () => { setSelectedId(null); setGroupIds([]); mapRef.current?.getCanvas().focus() }
    const [locationError, setLocationError] = useState('')
    const { t } = useTranslation()
    const [targets, setTargets] = useState<MapPlace[]>([])
    const [suggestions, setSuggestions] = useState<OsmPlace[]>([])
    const [lookupState, setLookupState] = useState<'loading' | 'ready' | 'error'>('loading')
    const [retry, setRetry] = useState(0)
    useEffect(() => {
        if (!targets.length || props.picking) return
        const controller = new AbortController()
        loadCatalog(controller.signal).then(catalog => {
            if (controller.signal.aborted) return
            setSuggestions(matchMapPlaces(catalog.places, targets))
            setLookupState('ready')
        }).catch(() => {
            if (!controller.signal.aborted) setLookupState('error')
        })
        return () => controller.abort()
    }, [targets, retry, props.picking])
    useEffect(() => {
        if (!container.current) return
        const map = new Map({ container: container.current, style: 'https://tiles.openfreemap.org/styles/liberty', center: [13.405, 52.52], zoom: 11 })
        mapRef.current = map
        map.on('load', () => {
            map.addSource('saved-places', {type:'geojson',data:mapGroups(visibleRef.current),cluster:true,clusterMaxZoom:16,clusterRadius:48,clusterProperties:{total:['+', ['get','size']]}})
            map.addLayer({id:'saved-clusters',type:'circle',source:'saved-places',filter:['has','point_count'],paint:{'circle-color':'#425b68','circle-radius':24,'circle-stroke-width':3,'circle-stroke-color':'#fff'}})
            map.addLayer({id:'saved-cluster-count',type:'symbol',source:'saved-places',filter:['has','point_count'],layout:{'text-field':['to-string',['get','total']],'text-size':14,'text-allow-overlap':true},paint:{'text-color':'#fff'}})
            map.addLayer({id:'saved-points',type:'circle',source:'saved-places',filter:['!', ['has','point_count']],paint:{'circle-color':['get','color'],'circle-radius':['case',['>', ['get','size'],1],22,13],'circle-stroke-width':3,'circle-stroke-color':'#fff'}})
            map.addLayer({id:'saved-group-count',type:'symbol',source:'saved-places',filter:['all',['!', ['has','point_count']],['>', ['get','size'],1]],layout:{'text-field':['to-string',['get','size']],'text-size':14,'text-allow-overlap':true},paint:{'text-color':'#fff'}})
            for (const layer of ['saved-clusters','saved-points']) {
                map.on('mouseenter',layer,()=>{map.getCanvas().style.cursor='pointer'})
                map.on('mouseleave',layer,()=>{map.getCanvas().style.cursor=''})
            }
        })
        map.addControl(new NavigationControl(), 'top-right')
        const locate = new GeolocateControl({ trackUserLocation: false, showUserLocation: true, positionOptions: { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 } })
        map.addControl(locate, 'top-right')
        locate.on('geolocate', event => {
            setLocationError('')
            setPosition({latitude:event.coords.latitude, longitude:event.coords.longitude})
        })
        locate.on('error', () => setLocationError('Standort nicht verfügbar. Du kannst die Karte weiterhin verwenden.'))
        map.on('click', event => {
            // Marker/control clicks must never silently move the restaurant location.
            const target = event.originalEvent.target as HTMLElement
            setTargets([])
            if (target.closest('.maplibregl-marker, .maplibregl-popup, .maplibregl-ctrl')) return
            const saved = map.getLayer('saved-points') ? map.queryRenderedFeatures([[event.point.x-12,event.point.y-12],[event.point.x+12,event.point.y+12]],{layers:['saved-points','saved-clusters']}) : []
            if (saved.length) {
                if (latest.current.picking) return
                fromMenu.current = false
                setSelectedId(null); setGroupIds([]); setListOpen(false)
                if (filterPanel.current) filterPanel.current.open = false
                const feature = saved[0]
                if (feature.properties.cluster) {
                    const source = map.getSource('saved-places') as GeoJSONSource
                    source.getClusterExpansionZoom(feature.properties.cluster_id).then(zoom=>{
                        if(mapRef.current===map && feature.geometry.type==='Point') map.easeTo({center:feature.geometry.coordinates as [number,number],zoom:Math.min(zoom,18)})
                    }).catch(()=>setListOpen(true))
                } else {
                    setGroupLabel(new Set(saved.filter(f=>!f.properties.cluster).map(f=>f.properties.key)).size > 1 ? 'Orte in der Nähe' : 'Orte an diesem Standort')
                    const ids = [...new Set(saved.filter(f=>!f.properties.cluster).flatMap(f=>JSON.parse(f.properties.ids) as string[]))]
                    if(ids.length===1) setSelectedId(ids[0]); else setGroupIds(ids)
                }
                return
            }
            setSelectedId(null);setGroupIds([])
            if (filterPanel.current) filterPanel.current.open=false
            if (latest.current.picking) {
                latest.current.onPick({ latitude: event.lngLat.lat, longitude: event.lngLat.lng })
                return
            }
            const features = map.queryRenderedFeatures([
                [event.point.x - 8, event.point.y - 8],
                [event.point.x + 8, event.point.y + 8]
            ])
            const found: MapPlace[] = []
            for (const feature of features) {
                if (feature.sourceLayer !== 'poi' || feature.layer.type !== 'symbol'
                    || feature.geometry.type !== 'Point') continue
                const name = feature.properties?.name
                const [longitude, latitude] = feature.geometry.coordinates
                if (typeof name !== 'string' || !name.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue
                if (!found.some(p => p.name === name && p.latitude === latitude && p.longitude === longitude)) {
                    found.push({ name, latitude, longitude })
                }
            }
            setListOpen(false)
            setSuggestions([])
            setLookupState('loading')
            setTargets(found)

        })
        const unbind = bindMapLanguage(map.getContainer())
        const resize = new ResizeObserver(() => map.resize())
        resize.observe(container.current)
        return () => { unbind(); resize.disconnect(); map.remove(); mapRef.current = null }
    }, [])
    useEffect(() => {
        const source = mapRef.current?.getSource('saved-places') as GeoJSONSource | undefined
        source?.setData(mapGroups(visiblePlaces))
    }, [visiblePlaces])
    useEffect(() => {
        const map = mapRef.current
        if (!map || !props.selection) return
        const { longitude, latitude } = props.selection
        const marker = new Marker({ color: props.draggableSelection ? '#d98a16' : '#2563eb', draggable: props.draggableSelection }).setLngLat([longitude, latitude]).addTo(map)
        marker.on('dragend', () => {
            const point = marker.getLngLat()
            latest.current.onPick({ latitude: point.lat, longitude: point.lng })
        })
        map.flyTo({ center: [longitude, latitude], zoom: Math.max(16, map.getZoom()), padding: props.draggableSelection ? { bottom: 230, top: 0, left: 0, right: 0 } : 0, essential: false })
        return () => { marker.remove() }
    }, [props.selection, props.draggableSelection])
    function change(next: Filters) {
        request.current++
        setPending(false)
        setLocationError('')
        setFilters(next)
        setListOpen(false)
        setSelectedId(null)
        setTargets([])
        setGroupIds([])
    }
    function nearby() {
        if (filters.nearby) return change({...filters,nearby:false})
        const id = ++request.current
        const failure = () => {
            if (id !== request.current) return
            setPending(false)
            setPosition(null)
            setLocationError('Standort nicht verfügbar. Du kannst die Karte weiterhin verwenden.')
        }
        if (!navigator.geolocation) return failure()
        setPending(true)
        navigator.geolocation.getCurrentPosition(({coords})=>{
            if (id !== request.current) return
            setPosition({latitude:coords.latitude, longitude:coords.longitude})
            change({...filters,nearby:true})
        },failure,{ timeout:10000,maximumAge:60000 })
    }
    function show(id: string | null) {
        request.current++
        setPending(false)
        setLocationError('')
        fromMenu.current = true
        setSelectedId(id)
        setListOpen(!id)
        setGroupIds([])
        setTargets([])
        if (filterPanel.current) filterPanel.current.open=false
    }
    useImperativeHandle(props.revealPlace,()=> (id:string)=>{
        if (!visiblePlaces.some(place=>place.id===id)) setFilters(defaults)
        show(id)
    })
    function choose() {
        const time = berlinTime(new Date())
        const current = filters.open
            ? discover(props.places,filters,position,time,props.ratings,props.userId)
            : visiblePlaces
        const place = surprise(current,selectedId)
        setNow(time)
        if (place) show(place.id)
        else {
            show(null)
            setListOpen(false)
            setLocationError('Keine Orte für diese Filter.')
        }
    }
    useEffect(()=>{
        const map = mapRef.current
        const stage = container.current?.parentElement
        const sheet = stage?.querySelector('.place-sheet')
        if (!map || !selected || !stage || !sheet || props.picking) return
        const center: [number,number] = [selected.longitude,selected.latitude]
        const ring = document.createElement('div')
        ring.className = 'selected-ring'
        const marker = new Marker({element:ring}).setLngLat(center).addTo(map)
        const frame = () => {
            const width = stage.clientWidth, height = stage.clientHeight
            const side = width > 600
            const x = side ? (width + sheet.clientWidth + 12)/2 : width/2
            const free = height - sheet.clientHeight
            const y = side ? height/2 : free > 120 ? (free + 56)/2 : free/2
            map.easeTo({center,zoom:fromMenu.current ? Math.max(map.getZoom(),17) : map.getZoom(),offset:[x-width/2,y-height/2],duration:350})
        }
        const observer = new ResizeObserver(frame)
        observer.observe(sheet)
        observer.observe(stage)
        return () => { observer.disconnect(); marker.remove() }
    },[selected,props.picking])
    return <>
        <div ref={container} className={`map ${props.picking ? 'is-picking' : ''}`} />
        {!props.picking && <DiscoveryBar panel={filterPanel} count={visiblePlaces.length} filters={filters}
            pending={pending} change={change} nearby={nearby} choose={choose} list={()=>show(null)} />}
        {!props.picking && (groupIds.length>0 || listOpen) && <section className="saved-place-panel place-list" aria-label={t('Gespeicherte Orte')} onKeyDown={e=>{if(e.key==='Escape'){setListOpen(false);closeSelection()}}}>
            <header><h2 ref={listHeading} tabIndex={-1}>{groupIds.length > 0 && `${groupIds.length} · `}{t(groupIds.length?groupLabel:'Gespeicherte Orte')}</h2><button aria-label={t('Schließen')} onClick={()=>{setListOpen(false);closeSelection()}}>✕</button></header>
            <div className="saved-place-body">{!visiblePlaces.length && <p>{t('Keine Orte für diese Filter.')}</p>}{visiblePlaces.filter(p=>!groupIds.length || groupIds.includes(p.id)).map(p=><button className="place-list-item" key={p.id} onClick={()=>show(p.id)}><strong>{p.name}</strong><small>{t(categoryLabels[p.category])} · {p.neighborhood || p.district} · {t(statusLabels[p.status])}</small></button>)}</div>
        </section>}
        {selected && !props.picking && !listOpen && <PlaceDetails key={selected.id} place={selected} now={now}
            distance={position ? distanceInMeters(position,selected) : undefined}
            ratings={props.ratings} userId={props.userId} onClose={closeSelection} onEdit={p=>{closeSelection();props.onEdit(p)}} onDelete={props.onDelete}/>}
        {targets.length > 0 && !props.picking && <section className="map-place-preview" aria-label={t('Ort auf der Karte')}>
            <div className="map-place-preview-header"><strong>{t('Ort auf der Karte')}</strong>
                <button type="button" onClick={() => setTargets([])} aria-label={t('Schließen')}>✕</button></div>
            <div role="status">
                {lookupState === 'loading' && <p>{t('Ortsangaben werden geladen …')}</p>}
                {lookupState === 'error' && <p>{t('Ortskatalog konnte nicht geladen werden. Bitte versuche es erneut.')}</p>}
                {lookupState === 'ready' && suggestions.length === 0 && <p>{t('Kein passender Katalogeintrag für „{{name}}“. Nutze „Ort selbst hinzufügen“.', { name: targets.map(p => p.name).join(', ') })}</p>}
            </div>
            {lookupState === 'error' && <button onClick={() => { setLookupState('loading'); setRetry(n => n + 1) }}>{t('Erneut versuchen')}</button>}
            {lookupState === 'ready' && suggestions.map(place => <div className="map-place-preview-result" key={place.osmId}>
                <strong>{place.name}</strong><span>{t(categoryLabels[place.category])}</span>
                {place.address && <small>{place.address}</small>}
                <button className="primary-button" onClick={() => { if (props.onChoosePlace(place)) setTargets([]) }}>{t('Ort übernehmen')}</button>
            </div>)}
            <small>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></small>
        </section>}
        {locationError && <div className="map-message" role="status">{t(locationError)} <button onClick={() => setLocationError('')}>{t('Schließen')}</button></div>}
    </>
}
