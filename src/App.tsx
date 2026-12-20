import MyBerlin from './components/MyBerlin'
import { openLocalStore } from './services/localStore'
import { updateRating, latestRatings } from './services/ratings'
import type { Rating, Scores } from './types/rating'
import type { AddressLocation } from './services/addressLookup'
import { validLocation } from './services/placeValidation'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './components/LanguageSwitcher'
import EditorPanel from './components/EditorPanel'
import MapView from './components/MapView'
import type { Location } from './components/MapView'
import PlaceForm from './components/PlaceForm'
import { places } from './data/places'
import type { Place } from './types/place'
import type { OsmPlace } from './services/osm'
import { duplicateConfirmationKey, findPossibleDuplicates } from './services/placeDuplicates'
import { parseGoogleMapsLink, extractGoogleMapsPlaceName, splitPlaceLabel, resolveGoogleMapsLink } from './services/googleMaps'
import { googleMapsUrl } from './services/googleMapsUrls'
import './App.css'

interface Draft {
    key: string
    location: Location | null
    editing: Place | null
    suggestion: OsmPlace | null
    googleUrl: string | null
    name: string | null
    address: string
}
const emptyDraft = (): Draft => ({ key: crypto.randomUUID(), location: null, editing: null, suggestion: null, googleUrl: null, name: null, address: '' })
type Screen = 'choose' | 'google' | 'form'

export default function App() {
    const { t } = useTranslation()
    const [store] = useState(() => { try { return openLocalStore(localStorage, places) } catch { return null } })
    const [allPlaces, setAllPlaces] = useState<Place[]>(store?.data.places ?? places)
    const [ratings, setRatings] = useState<Rating[]>(store?.data.ratings ?? [])
    const userId = store?.data.userId ?? ''
    const [storageError, setStorageError] = useState(!store)
    function persistPlaces(next: Place[], nextRatings = ratings): boolean {
        try {
            if (!store) throw new Error('storage_unavailable')
            store.save(next, nextRatings)
            setAllPlaces(next); setRatings(nextRatings)
            setStorageError(false)
            return true
        } catch { setStorageError(true); return false }
    }
    const [notice,setNotice] = useState<{label:string; name:string; undo?:()=>void} | null>(null)
    useEffect(()=>{
        if (!notice) return
        const timer = window.setTimeout(()=>setNotice(null),notice.undo ? 9000 : 2800)
        return () => clearTimeout(timer)
    },[notice])
    const [draft, setDraft] = useState<Draft | null>(null)
    const [profile,setProfile] = useState(false)
    const revealPlace = useRef<((id:string)=>void) | null>(null)
    const [panelOpen, setPanelOpen] = useState(false)
    const [screen, setScreen] = useState<Screen>('choose')
    const [addressPreview, setAddressPreview] = useState<(AddressLocation & { name: string }) | null>(null)
    const [picking, setPicking] = useState(false)
    const [googleInput, setGoogleInput] = useState('')
    const [importMessage, setImportMessage] = useState('')
    const [importing, setImporting] = useState(false)
    const importRequest = useRef<AbortController | null>(null)
    useEffect(() => () => importRequest.current?.abort(), [])

    function stopImport() {
        importRequest.current?.abort()
        importRequest.current = null
        setImporting(false)
    }
    function finishDraft() {
        stopImport()
        setDraft(null)
        setAddressPreview(null)
        setPicking(false)
        setPanelOpen(false)
        setScreen('choose')
        setImportMessage('')
        setGoogleInput('')
    }
    function startPicking() {
        setAddressPreview(null)
        if (!draft) setDraft(emptyDraft())
        setPicking(true)
        setPanelOpen(false)
        setScreen('form')
    }
    function selectLocation(location: Location) {
        if (!validLocation(location)) return
        setAddressPreview(null)
        setDraft(current => ({ ...(current ?? emptyDraft()), location }))
        setPicking(false)
        setScreen('form')
        setPanelOpen(true)
    }
    function editPlace(place: Place) {
        if (draft && !window.confirm(t('Vorhandenen Eintrag bearbeiten? Deine Eingaben für den neuen Ort werden dabei verworfen.'))) return
        openExisting(place)
    }
    function openExisting(place: Place) {
        setAddressPreview(null)
        stopImport()
        setDraft({ ...emptyDraft(), editing: place, location: { latitude: place.latitude, longitude: place.longitude } })
        setPicking(false)
        setImportMessage('')
        setScreen('form')
        setPanelOpen(true)
    }
    function addPlace(place: Place, confirmedKey?: string, scores: Scores = {}): boolean {
        const duplicates = findPossibleDuplicates(place, allPlaces)
        if (duplicates.length && confirmedKey !== duplicateConfirmationKey(place, duplicates)) {
            const names = duplicates.map(p => `„${p.name}“`).join(', ')
            if (!window.confirm(t('Dieser Ort könnte bereits in deiner Sammlung vorhanden sein.\n\nVorhandene Orte: {{names}}\n\nTrotzdem hinzufügen? Mit OK hinzufügen oder mit Abbrechen zurück zum Formular.', { names }))) return false
        }
        if (!persistPlaces([...allPlaces, place], updateRating(ratings, place.id, userId, scores, place.status))) return false
        setNotice({label:'{{name}} gespeichert',name:place.name})
        finishDraft()
        return true
    }
    function updatePlace(place: Place, scores: Scores = {}) {
        if (!persistPlaces(allPlaces.map(existing => existing.id === place.id ? place : existing), updateRating(ratings, place.id, userId, scores, place.status))) return
        setNotice({label:'{{name}} aktualisiert',name:place.name})
        finishDraft()
    }
    function deletePlace(place: Place) {
        if (!window.confirm(t('Möchtest du „{{name}}“ wirklich löschen?', { name: place.name }))) return
        if (!persistPlaces(allPlaces.filter(existing => existing.id !== place.id), ratings.filter(rating => rating.placeId !== place.id))) return
        // A subsequent successful write replaces this notice and its snapshot.
        setNotice({label:'{{name}} gelöscht',name:place.name,undo:()=>{
            if (persistPlaces(allPlaces,ratings)) setNotice({label:'{{name}} wiederhergestellt',name:place.name})
        }})
        if (draft?.editing?.id === place.id) finishDraft()
    }
    function chooseCatalog(place: OsmPlace): boolean {
        if ((draft || googleInput.trim()) && !window.confirm(t('Diesen Ort übernehmen? Deine bisherigen, ungespeicherten Eingaben werden dabei verworfen.'))) return false
        stopImport()
        setImportMessage('')
        setGoogleInput('')
        setPicking(false)
        setPanelOpen(true)
        setDraft({ ...emptyDraft(), suggestion: place, location: { latitude: place.latitude, longitude: place.longitude } })
        setScreen('form')
        return true
    }
    async function importGoogle() {
        const original = googleMapsUrl(googleInput)
        if (!original) { setImportMessage('Bitte gib einen gültigen Google-Maps-Link ein.'); return }
        stopImport()
        const controller = new AbortController()
        importRequest.current = controller
        setImporting(true)
        setImportMessage('')
        const timer = window.setTimeout(() => controller.abort(), 9000)
        let resolved = original.href
        let message = ''
        try {
            resolved = await resolveGoogleMapsLink(original.href, import.meta.env.VITE_MAPS_RESOLVER_URL, controller.signal)
        } catch (error) {
            if (importRequest.current !== controller) return
            message = error instanceof Error && error.message === 'resolver_unconfigured'
                ? 'Link übernommen. Die Kurzlink-Auflösung ist noch nicht freigeschaltet. Nutze die Suche oder die Karte.'
                : 'Link übernommen. Der Ort konnte nicht automatisch erkannt werden. Nutze die Suche oder die Karte.'
        } finally { clearTimeout(timer) }
        if (importRequest.current !== controller) return
        const result = parseGoogleMapsLink(resolved)
        const label = splitPlaceLabel(extractGoogleMapsPlaceName(resolved))
        setDraft({ ...emptyDraft(), googleUrl: original.href, name: label.name || null, address: label.address,
            location: result.kind === 'coordinates' ? { latitude: result.latitude, longitude: result.longitude } : null })
        setImportMessage(message || (result.kind === 'coordinates'
            ? 'Angaben erkannt. Bitte prüfe Name und Standort vor dem Speichern.'
            : 'Link übernommen. Bitte prüfe und vervollständige die Angaben unten.'))
        setImporting(false)
        importRequest.current = null
        setScreen('form')
    }
    const panelTitle = screen === 'choose' ? t('Ort hinzufügen') : screen === 'google' ? t('Mit Google Maps hinzufügen') : t(draft?.editing ? 'Ort bearbeiten' : 'Angaben prüfen')
    return <main className="app">
        <header className="app-header"><div><h1>Berliner<span className="brand-dot">.</span></h1><p>{t('Deine Stadt. Deine Lieblingsorte.')}</p></div>
            <button className="my-berlin-link" disabled={picking || !!addressPreview || !store} onClick={()=>setProfile(true)}>
                {t('Mein Berlin')}
            </button>
            <LanguageSwitcher />
        </header>
        {profile && <MyBerlin data={{version:2,userId,places:allPlaces,ratings}}
            close={()=>setProfile(false)}
            select={id=>{setProfile(false);revealPlace.current?.(id)}}
            save={batch=>{
                if (!persistPlaces(batch.fresh ? batch.places : [...allPlaces,...batch.places],[...ratings,...batch.ratings])) return false
                setNotice(null)
                return true
            }}/>}
        {storageError && <p className="storage-error" role="alert">{t('Lokale Daten konnten nicht sicher gespeichert oder geladen werden. Bitte sichere deine Eingaben und lade die Seite neu.')}</p>}
        <div className="map-stage">
            <MapView revealPlace={revealPlace} ratings={ratings} userId={userId} onChoosePlace={chooseCatalog} places={allPlaces} selection={addressPreview ?? draft?.location ?? null} picking={picking || Boolean(addressPreview)} draggableSelection={Boolean(addressPreview)} onPick={point => addressPreview ? setAddressPreview(current => current ? { ...current, ...point } : null) : selectLocation(point)} onEdit={editPlace} onDelete={deletePlace} />
            {addressPreview ? <div className="map-pick-card address-confirmation">
                <strong>{t('Möglichen Standort gefunden')}</strong>
                <span>{addressPreview.name || t('Neuer Ort')} · {addressPreview.address}</span>
                <small>{t(addressPreview.approximate ? 'Nur ungefähr: Bitte setze den Marker am richtigen Gebäude.' : 'Bitte prüfe das Gebäude. Du kannst den Marker verschieben oder auf die Karte tippen.')}</small>
                <small>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></small>
                <button className="primary-button" onClick={() => { if (!draft?.location) selectLocation(addressPreview) }}>{t('Standort bestätigen')}</button>
                <button onClick={() => { setAddressPreview(null); setPanelOpen(true) }}>{t('Zurück zum Formular')}</button>
            </div> : picking ? <div className="map-pick-card"><strong>{t('Tippe auf den Standort des Ortes.')}</strong><button onClick={() => { setPicking(false); setPanelOpen(true) }}>{t('Zurück zum Formular')}</button></div>
                : <button className="add-place-fab" onClick={() => { setScreen(draft ? 'form' : 'choose'); setPanelOpen(true) }}>{t(draft ? 'Eintragung fortsetzen' : '+ Ort hinzufügen')}</button>}
            {notice && <div className="place-notice" role="status">
                <span>✓ {t(notice.label,{name:notice.name})}</span>
                {notice.undo && <button onClick={notice.undo}>{t('Rückgängig')}</button>}
            </div>}
        </div>
        <EditorPanel open={panelOpen} title={panelTitle} onClose={() => { stopImport(); setPanelOpen(false) }}>
            {screen === 'choose' && <div className="entry-options"><p className="panel-intro">{t('Wie möchtest du den Ort hinzufügen?')}</p>
                <button className="entry-option" onClick={() => setScreen('google')}><strong>{t('Google-Maps-Link einfügen')}</strong><span>{t('Teilen-Link einfügen und Angaben prüfen')}</span></button>
                <button className="entry-option" onClick={startPicking}><strong>{t('Standort selbst markieren')}</strong><span>{t('Standort auf der Karte auswählen')}</span></button>
                <p className="panel-intro">{t('Vorhandene Geschäfte kannst du direkt auf der Karte antippen und übernehmen.')}</p>
                <small>{t('Deine Einträge bleiben vorerst in diesem Browser gespeichert.')}</small>
            </div>}
            {screen === 'google' && <section className="google-import"><p>{t('Kopiere den Link über „Teilen“ in Google Maps und füge ihn hier ein.')}</p>
                <label>{t('Google-Maps-Link')}<textarea value={googleInput} rows={3} placeholder="https://maps.app.goo.gl/…" onChange={event => { stopImport(); setGoogleInput(event.target.value); setImportMessage('') }} /></label>
                {importMessage && <p role="status">{t(importMessage)}</p>}
                <button className="primary-button" disabled={!googleInput.trim() || importing} onClick={() => void importGoogle()}>{t(importing ? 'Link wird geprüft …' : 'Link prüfen')}</button>
                {importing && <button onClick={stopImport}>{t('Abbrechen')}</button>}
                <button className="text-button" onClick={() => { stopImport(); setScreen('choose') }}>{t('Andere Methode wählen')}</button>
            </section>}
            {draft && <div hidden={screen !== 'form'}>
                {storageError && <p role="alert">{t('Lokale Daten konnten nicht sicher gespeichert oder geladen werden. Bitte sichere deine Eingaben und lade die Seite neu.')}</p>}

                <PlaceForm personalRating={latestRatings(ratings).find(rating => rating.placeId === draft.editing?.id && rating.userId === userId)} onPreviewAddress={(place, name) => {
                    if (draft.location) return
                    setAddressPreview({ ...place, name }); setPicking(false); setPanelOpen(false)
                }} active={panelOpen && screen === 'form'} key={draft.key} selectedLocation={draft.location} editingPlace={draft.editing} osmSuggestion={draft.suggestion}
                    googleMapsSuggestion={draft.googleUrl} googlePlaceName={draft.name} googleAddress={draft.address}
                    allPlaces={allPlaces} onEditExisting={openExisting} onCancelNew={finishDraft} onAddPlace={addPlace}
                    onUpdatePlace={updatePlace} onCancelEdit={finishDraft} onPickLocation={startPicking} onChooseLocation={(location, replace) => setDraft(current => current ? { ...current, location: replace ? location : current.location ?? location } : current)} />
            </div>}
        </EditorPanel>
    </main>
}
