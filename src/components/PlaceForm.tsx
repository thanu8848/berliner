import { paymentOptions } from '../services/payment'
import { compactAddress } from '../services/compactAddress'
import { loadCatalog } from '../services/catalog'
import type { Catalog } from '../services/catalog'
import { applyOpeningHours, reliableBusinessMatch } from '../services/openingHours'
import type { HoursDraft } from '../services/openingHours'
import OpeningHoursEditor from './OpeningHoursEditor'
import RatingEditor from './RatingEditor'
import type { Rating, Scores } from '../types/rating'
import { shouldAutoLookup } from '../services/importLocationSuggestion'
import { loadBoundaries, locateNeighborhood } from '../services/neighborhoodBoundaries'
import type { Boundary } from '../services/neighborhoodBoundaries'
import AddressSearch from './AddressSearch'
import type { AddressLocation } from '../services/addressLookup'
import { statusLabels } from '../data/placeLabels'
import { translateValidation, clearValidation } from '../i18n'
import { useTranslation } from 'react-i18next'

import { useEffect, useState, useId, useRef } from 'react'
import type { FormEvent } from 'react'
import { duplicateConfirmationKey, findPossibleDuplicates } from '../services/placeDuplicates'
import { placeRequirements, validLocation } from '../services/placeValidation'
import PlaceSearch from './PlaceSearch'
import NeighborhoodInput from './NeighborhoodInput'
import type { OsmPlace } from '../services/osm'
import {
    getDistrictForNeighborhood
} from '../data/berlinOrtsteile'

import type {
    Place,
    PlaceCategory,
    PlaceStatus,
    Seating,
    SeatingCapacity,
    SeatingSpace,
    SmokingPolicy
} from '../types/place'

// Informationen, die App.tsx an das Formular übergibt
interface PlaceFormProps {
    personalRating?: Rating
    onPreviewAddress: (place: AddressLocation, name: string) => void
    active: boolean
    selectedLocation: {
        latitude: number
        longitude: number
    } | null

    editingPlace: Place | null
    osmSuggestion: OsmPlace | null
    allPlaces: Place[]
    onEditExisting: (place: Place) => void
    onCancelNew: () => void
    onAddPlace: (place: Place, confirmedDuplicateKey?: string, scores?: Scores) => boolean
    onUpdatePlace: (place: Place, scores?: Scores) => void
    onCancelEdit: () => void
    googleMapsSuggestion: string | null
    googlePlaceName: string | null
    googleAddress: string
    onPickLocation: () => void
    onChooseLocation: (location: { latitude: number; longitude: number }, replace?: boolean) => void
}

function PlaceForm({
                       personalRating,
                       onPreviewAddress,
                       active,
                       selectedLocation,
                       editingPlace,
                       osmSuggestion,
                       allPlaces,
                       onEditExisting,
                       onCancelNew,
                       onAddPlace,
                       onUpdatePlace,
                       onCancelEdit,
                       googleMapsSuggestion,
                       googlePlaceName,
                       googleAddress,
                       onPickLocation,
                       onChooseLocation
                   }: PlaceFormProps) {
    const { t } = useTranslation()
    const hintId = useId()
    const [scores, setScores] = useState<Scores>(() => ({...personalRating?.scores}))
    const [hoursEditing, setHoursEditing] = useState(false)
    const [step, setStep] = useState(editingPlace ? 2 : 1)
    const stepHeading = useRef<HTMLHeadingElement>(null)
    useEffect(() => {
        const heading = stepHeading.current
        heading?.focus({ preventScroll: true })
        heading?.closest('.editor-scroll')?.scrollTo(0, 0)
    }, [step])
    const [smokingPolicy, setSmokingPolicy] = useState<SmokingPolicy | undefined>(
        editingPlace?.smokingPolicy
    )
    const [selectedOsmId, setSelectedOsmId] = useState(editingPlace?.osmId ?? osmSuggestion?.osmId)
    const [hoursDraft, setHoursDraft] = useState<HoursDraft | null>(() => editingPlace
        ? { value: editingPlace.openingHours ?? '', source: editingPlace.openingHoursSource, manual: true }
        : applyOpeningHours(null, osmSuggestion?.openingHours))
    const [catalogFinished, setCatalogFinished] = useState(false)
    const [neighborhoodOpen, setNeighborhoodOpen] = useState(false)
    const [houseLocation, setHouseLocation] = useState<{ latitude: number; longitude: number } | null>(null)
    const [hoursCatalog, setHoursCatalog] = useState<Catalog>()
    useEffect(() => {
        if (!active || !googleMapsSuggestion || editingPlace) return
        const controller = new AbortController()
        loadCatalog(controller.signal).then(data => { if (!controller.signal.aborted) setHoursCatalog(data) })
            .catch(() => { /* Address fallback remains available. */ })
            .finally(() => { if (!controller.signal.aborted) setCatalogFinished(true) })
        return () => controller.abort()
    }, [active, googleMapsSuggestion, editingPlace])

    // Eingabefelder mit vorhandenen Daten initialisieren
    const [name, setName] = useState(
        editingPlace?.name ??
        osmSuggestion?.name ??
        googlePlaceName ??
        ''
    )

    const [categoryInput, setCategory] = useState<PlaceCategory>(
        editingPlace?.category ?? osmSuggestion?.category ?? 'restaurant'
    )

    const [categoryChosen, setCategoryChosen] = useState(Boolean(editingPlace || osmSuggestion))
    const [searchOpen, setSearchOpen] = useState(false)
    const addressEdited = useRef(false)
    const [address, setAddress] = useState(editingPlace?.address ?? osmSuggestion?.address ?? googleAddress)


    const [cuisineInput, setCuisine] = useState<string | null>(
        editingPlace?.cuisine?.join(', ') ?? osmSuggestion?.cuisine?.join(', ') ?? null
    )

    const [neighborhoodInput, setNeighborhoodInput] = useState<string | null>(
        editingPlace?.neighborhood ?? null
    )

    const [websiteInput, setWebsite] = useState<string | null>(
        editingPlace?.website ?? osmSuggestion?.website ?? null
    )
    const [websiteEditorOpen, setWebsiteEditorOpen] = useState(false)


    const googleMapsUrl = editingPlace?.googleMapsUrl ?? googleMapsSuggestion ?? ''

    const [card, setCard] = useState(Boolean(editingPlace?.payment?.card))
    const [cash, setCash] = useState(Boolean(editingPlace?.payment?.cash))
    const [notes, setNotes] = useState(
        editingPlace?.notes ?? ''
    )


    const [status, setStatus] = useState<PlaceStatus>(
        editingPlace?.status ?? 'vorgemerkt'
    )

    // Sitzmöglichkeiten
    const [seating, setSeating] = useState<Seating>(
        editingPlace?.seating?.available ?? 'unknown'
    )

    const [capacity, setCapacity] = useState<SeatingCapacity>(
        editingPlace?.seating?.capacity ?? 'unknown'
    )

    const [indoor, setIndoor] = useState(
        editingPlace?.seating?.indoor ?? false
    )

    const [outdoor, setOutdoor] = useState(
        editingPlace?.seating?.outdoor ?? false
    )

    const [cozy, setCozy] = useState(
        editingPlace?.seating?.cozy ?? false
    )

    const [space, setSpace] = useState<SeatingSpace>(
        editingPlace?.seating?.space ?? 'unknown'
    )

    // The parent owns coordinates, so returning to the map never remounts this form.
    const formLocation = validLocation(selectedLocation) ? selectedLocation : null
    const [saveAttempted, setSaveAttempted] = useState(false)
    const [addressSearch, setAddressSearch] = useState<{ address: string; busy: boolean } | null>(null)
    const businessMatch = hoursCatalog && !editingPlace ? reliableBusinessMatch(hoursCatalog.places, name, address, formLocation, categoryChosen ? categoryInput : undefined) : null
    const category = categoryChosen ? categoryInput : businessMatch?.category ?? categoryInput
    const visited =
        status === 'empfohlen' ||
        status === 'nicht_empfohlen'

// Bei Bars und Kneipen direkt anzeigen
    const isBarOrPub =
        category === 'bar' ||
        category === 'kneipe'
    const website = websiteInput ?? businessMatch?.website ?? ''
    const cuisine = cuisineInput ?? businessMatch?.cuisine.join(', ') ?? ''
    const catalogPending = Boolean(googleMapsSuggestion) && !editingPlace && !catalogFinished
    const autoAddress = Boolean(googleMapsSuggestion) && !catalogPending && !businessMatch && shouldAutoLookup(googleAddress, address, Boolean(formLocation))
    useEffect(() => {
        if (active && businessMatch?.address && !addressEdited.current) setAddress(current => current || businessMatch.address!)
        if (active && !searchOpen && !formLocation && businessMatch) {
            onChooseLocation({ latitude: businessMatch.latitude, longitude: businessMatch.longitude })
        }
    }, [active, searchOpen, formLocation, businessMatch, onChooseLocation])
    const [boundaries, setBoundaries] = useState<Boundary[]>()
    const [boundaryError, setBoundaryError] = useState(false)
    const hasLocation = Boolean(formLocation)
    useEffect(() => {
        if (!hasLocation) return
        let cancelled = false
        loadBoundaries().then(data => { if (!cancelled) { setBoundaries(data); setBoundaryError(false) } })
            .catch(() => { if (!cancelled) setBoundaryError(true) })
        return () => { cancelled = true }
    }, [hasLocation])
    const resolving = active && ((!searchOpen && !hasLocation && (catalogPending || Boolean(businessMatch) || (addressSearch?.address === address && addressSearch.busy) || (autoAddress && (addressSearch?.address !== address || addressSearch.busy)))) || (hasLocation && !boundaries && !boundaryError))
    const showErrors = saveAttempted || !resolving
    const detected = boundaries && formLocation ? locateNeighborhood(boundaries, formLocation) : null
    const automaticNeighborhood = detected && !detected.uncertain ? detected.name : null
    const neighborhood = neighborhoodInput ?? automaticNeighborhood ?? ''
    const setNeighborhood = (value: string | ((current: string) => string)) => setNeighborhoodInput(typeof value === 'function' ? value(neighborhood) : value)
    const { district, missing } = placeRequirements(name, neighborhood, formLocation, editingPlace?.district)

    const hours = hoursDraft ?? applyOpeningHours(null, businessMatch?.openingHours)
    const openingHours = hours?.value ?? ''

    function enrichFromCatalog(place: OsmPlace) {
        const changing = Boolean(name.trim()) && !reliableBusinessMatch([place], name, address, formLocation)
        if (changing && !window.confirm(t('Ort wechseln? Name, Kategorie, Adresse und Standort werden ersetzt. Eigene Ergänzungen bleiben erhalten.'))) return
        setSelectedOsmId(place.osmId)
        setHoursDraft(current => current?.manual ? current : applyOpeningHours(changing ? null : current, place.openingHours))
        setName(current => changing || !current.trim() ? place.name : current)
        setAddress(current => changing || !current.trim() ? place.address ?? '' : current)
        setCuisine(current => current ?? place.cuisine.join(', '))
        setWebsite(current => current ?? place.website ?? '')
        if (!categoryChosen || changing) { setCategory(place.category); setCategoryChosen(true) }
        if (!formLocation || changing) onChooseLocation({ latitude: place.latitude, longitude: place.longitude }, changing)
        setHouseLocation(null)
        setSearchOpen(false)
    }

    const [settledName, setSettledName] = useState(name)
    const [confirmedDuplicateKey, setConfirmedDuplicateKey] = useState<string>()

    // Importierte Namen sind sofort verfügbar; beim Tippen kurz warten.
    useEffect(() => {
        const timeout = window.setTimeout(() => setSettledName(name), 500)
        return () => window.clearTimeout(timeout)
    }, [name])

    const candidate = formLocation ? {
        ...formLocation,
        name: name.trim(),
        googleMapsUrl: googleMapsUrl.trim() || undefined
    } : null
    const duplicates = !editingPlace && candidate && name.trim() && settledName === name
        ? findPossibleDuplicates(candidate, allPlaces)
        : []
    const currentDuplicateKey = candidate ? duplicateConfirmationKey(candidate, duplicates) : ''
    const showDuplicates = duplicates.length > 0 && confirmedDuplicateKey !== currentDuplicateKey

    const editDuplicate = (place: Place) => {
        if (!window.confirm(
            t("Vorhandenen Eintrag bearbeiten? Deine Eingaben für den neuen Ort werden dabei verworfen.")
        )) return
        onEditExisting(place)
    }

    // Formular speichern
    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setSaveAttempted(true)

        // Pflichtfelder prüfen
        if (!formLocation || missing.length || !district) {
            setStep(1)
            return
        }
        if (step === 1) {
            // Keep accepted catalogue details stable during later map corrections.
            setWebsite(website); setCuisine(cuisine)
            setCategory(category); setCategoryChosen(true)
            setHoursDraft(current => current ?? hours)
            setStep(2); setSaveAttempted(false); return
        }
        if (showDuplicates || hoursEditing) return

        // Datensatz erstellen oder vorhandenen aktualisieren
        const placeData: Place = {
            // Vorhandene Informationen beibehalten
            ...(editingPlace ?? {}),

            // Bestehende ID behalten oder neue erzeugen
            id: editingPlace?.id ?? crypto.randomUUID(),

            name: name.trim(),
            category,

            // Mehrere Küchenrichtungen durch Komma trennen
            cuisine: cuisine
                .split(',')
                .map(item => item.trim())
                .filter(Boolean),

            district,
            neighborhood: neighborhood || undefined,
            address: address.trim() || undefined,
            osmId: selectedOsmId ?? businessMatch?.osmId,
            openingHours: openingHours.trim() ? openingHours : undefined,
            openingHoursSource: openingHours.trim() ? hours?.source : undefined,
            smokingPolicy: visited && isBarOrPub
                ? smokingPolicy
                : undefined,

            latitude: formLocation.latitude,
            longitude: formLocation.longitude,

            status,
            payment: paymentOptions(card, cash),
            notes: notes.trim() || undefined,
            website: website.trim() || undefined,
            googleMapsUrl: googleMapsUrl.trim() || undefined,

            seating: {
                available: seating,

                ...(seating === 'yes' && {
                    capacity,
                    indoor: indoor || undefined,
                    outdoor: outdoor || undefined,
                    cozy: cozy || undefined,
                    space
                })
            }
        }

        // Unterscheiden zwischen Bearbeiten und Hinzufügen
        if (editingPlace) {
            onUpdatePlace(placeData, scores)
        } else if (!onAddPlace(placeData, confirmedDuplicateKey, scores)) {
            // Abgebrochen: sämtliche Eingaben unverändert lassen.
            return
        }

        // Parent closes the editor only after a successful save.
    }

    const smokingField = (
        <label>
            {t("Rauchen im Lokal")}

            <select
                value={smokingPolicy ?? ''}
                onChange={e =>
                    setSmokingPolicy(
                        e.target.value
                            ? e.target.value as SmokingPolicy
                            : undefined
                    )
                }
            >
                <option value="">{t("Bitte auswählen (optional)")}</option>
                <option value="indoor">{t("Raucherlokal")}</option>
                <option value="separate">{t("Separater Raucherbereich")}</option>
                <option value="none">{t("Innen rauchfrei")}</option>
            </select>
        </label>
    )


    return (
        <div className="place-form">
            <form
                className="place-form-content"
                onSubmit={handleSubmit}
                onInvalidCapture={event => {
                    setSaveAttempted(true)
                    const field = event.target as HTMLElement
                    const details = field.closest('details')
                    if (details) details.open = true
                    translateValidation(event)
                }}
                onInputCapture={clearValidation}
            >

                {showDuplicates && (
                    <section className="duplicate-notice" aria-label={t("Mögliche Dubletten")}>
                        <p role="status"><strong>{t("Dieser Ort könnte bereits gespeichert sein.")}</strong></p>
                        {duplicates.map(place => (
                            <div key={place.id} className="duplicate-match">
                                <p><strong>{place.name}</strong> · {place.neighborhood ?? place.district}</p>
                                <p>{t('Status: {{status}}', { status: t(statusLabels[place.status]) })}</p>
                                <button type="button" onClick={() => editDuplicate(place)}>
                                    {t("Vorhandenen Eintrag bearbeiten")}
                                </button>
                            </div>
                        ))}
                        <div className="duplicate-actions">
                            <button type="button" onClick={() => setConfirmedDuplicateKey(currentDuplicateKey)}>
                                {t("Als neuen Ort fortfahren")}
                            </button>
                            <button type="button" onClick={onCancelNew}>{t("Abbrechen")}</button>
                        </div>
                    </section>
                )}

                <h3 className="form-step-title" ref={stepHeading} tabIndex={-1}>{t(step === 1 ? '1. Ort auswählen' : '2. Angaben ergänzen')}</h3>
                <fieldset className="form-step" hidden={step !== 1} disabled={step !== 1}>
                <legend className="sr-only">{t('Ort auswählen')}</legend>

                <div className="form-grid">

                    <label>
                        {t("Name des Ortes")}
                        <input
                            type="text"
                            value={name}
                            aria-invalid={!name.trim()}
                            aria-describedby={!name.trim() ? `${hintId}-name` : undefined}
                            onChange={e => { setName(e.target.value); setConfirmedDuplicateKey(undefined) }}
                            placeholder={t("z. B. Kebapci Hamdi Baba")}
                            required
                        />
                        {!name.trim() && <small id={`${hintId}-name`} className="field-hint">{t('Bitte gib einen Namen für den Ort ein.')}</small>}
                    </label>

                    <label>
                        {t("Kategorie")}
                        <select
                            value={category}
                            onChange={e => {
                                setCategoryChosen(true)
                                setCategory(e.target.value as PlaceCategory)
                            }}
                        >
                            <option value="restaurant">{t("Restaurant")}</option>
                            <option value="imbiss">{t("Imbiss")}</option>
                            <option value="cafe">{t("Café")}</option>
                            <option value="bar">{t("Bar")}</option>
                            <option value="kneipe">{t("Kneipe")}</option>
                        </select>
                    </label>


                <section className="enrichment">
                    {formLocation && <div className="location-confirmed">
                        <strong>{name}</strong>
                        {address && <span>{compactAddress(address)}</span>}
                        {neighborhood && <span>{t('Ortsteil: {{name}}', { name: neighborhood })}</span>}
                        <small className="location-success" role="status">{t('✓ Standort übernommen')}</small>
                        {houseLocation?.latitude === formLocation.latitude && houseLocation.longitude === formLocation.longitude && <small>{t('Hausadresse lokalisiert; der Eingang kann abweichen.')}</small>}
                        <div className="location-corrections">
                            <button type="button" onClick={onPickLocation}>{t('Standort ändern')}</button>
                            {neighborhood && <button type="button" onClick={() => setNeighborhoodOpen(open => !open)} aria-expanded={neighborhoodOpen}>{t('Ortsteil ändern')}</button>}
                        </div>
                    </div>}
                    {!formLocation && catalogPending && !searchOpen && <p role="status">{t('Passende Orte werden gesucht …')}</p>}
                    {!searchOpen && autoAddress && active && <AddressSearch key={address} automatic onSearchingChange={busy => setAddressSearch({ address, busy })} address={address} name={name} onPreview={onPreviewAddress} onAutoAccept={place => {
                        if (active && !formLocation && shouldAutoLookup(googleAddress, address, false)) {
                            setHouseLocation({ latitude: place.latitude, longitude: place.longitude })
                            onChooseLocation({ latitude: place.latitude, longitude: place.longitude })
                        }
                    }} />}
                    {!searchOpen && !formLocation && !catalogPending && !businessMatch && !autoAddress && googleMapsSuggestion && active && <PlaceSearch automatic fallback={<AddressSearch key={address} address={address} name={name} onSearchingChange={busy => setAddressSearch({ address, busy })} onPreview={onPreviewAddress} />} name={name} address={address} location={formLocation} onSelect={enrichFromCatalog} />}
                    <button className="place-search-toggle" type="button" aria-expanded={searchOpen} aria-controls={`${hintId}-manual-search`} onClick={() => setSearchOpen(open => !open)}>
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
                        <span><strong>{t('Ort suchen')}</strong><small>{t('Nach einem anderen Ort oder einer Adresse suchen')}</small></span>
                        <svg className="search-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
                    </button>
                    <div id={`${hintId}-manual-search`} hidden={!searchOpen}>{searchOpen && active && <PlaceSearch name={name} location={formLocation} category={categoryChosen ? category : undefined} onSelect={enrichFromCatalog} />}</div>
                </section>

                    {(neighborhoodOpen || (!neighborhood && !resolving) || (saveAttempted && !getDistrictForNeighborhood(neighborhood))) && <NeighborhoodInput
                        required={!editingPlace?.district}
                        showValidation={showErrors}
                        value={neighborhood}
                        onChange={setNeighborhood}
                    />}

                </div>
                {formLocation && (neighborhoodOpen || !neighborhood) && (!detected || detected.uncertain || neighborhood !== detected.name) && <small className="neighborhood-detection" role="status">
                    {boundaryError ? t('Ortsteil konnte nicht automatisch bestimmt werden. Bitte wähle ihn selbst aus.')
                        : !detected ? t('Ortsteil wird ermittelt …')
                        : detected.uncertain ? t('Standort nahe einer Grenze oder nicht eindeutig zuordenbar. Bitte prüfe den Ortsteil.')
                        : neighborhood === detected.name ? t('Ortsteil anhand des Standorts erkannt. Du kannst ihn korrigieren.')
                        : t('Zum Standort passt {{name}}. Bitte prüfe deine Ortsteil-Auswahl.', { name: detected.name })}
                    {' '}<a href="https://gdi.berlin.de/view/alkis_ortsteile" target="_blank" rel="noreferrer">Geoportal Berlin</a>
                    {automaticNeighborhood && neighborhood !== automaticNeighborhood && <button type="button" onClick={() => setNeighborhoodInput(automaticNeighborhood)}>{t('Erkannten Ortsteil übernehmen')}</button>}
                </small>}



                {!formLocation && !resolving && <div className="location-needed">
                    <button type="button" onClick={onPickLocation}>{t('Standort auf Karte auswählen')}</button>
                    {showErrors && <p id={`${hintId}-location`} className="field-hint" role="status">{t('Der Standort fehlt noch. Bitte wähle den Ort auf der Karte oder über die Suche.')}</p>}
                </div>}
                {!formLocation && <details className="extra-fields"><summary>{t('Adresse korrigieren')}</summary>
                    <label>{t('Adresse (optional)')}<input value={address} onChange={event => { addressEdited.current = true; setAddress(event.target.value) }} placeholder={t('Straße, Hausnummer, Postleitzahl')} /></label>
                </details>}
                </fieldset>
                <fieldset className="form-step" hidden={step !== 2} disabled={step !== 2}>
                <legend className="sr-only">{t('Angaben ergänzen')}</legend>
                <div className="location-summary">
                    <span><strong>{name}</strong><span>{neighborhood || district}</span>{address && <span>{compactAddress(address)}</span>}</span>
                    <button type="button" onClick={() => { setStep(1); onPickLocation() }}>{t('Standort ändern')}</button>
                </div>
                <div className="details-fields">
                    <label>{t('Entdeckerstatus')}<select value={status} onChange={e => setStatus(e.target.value as PlaceStatus)}>
                        {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                    </select></label>
                    <RatingEditor scores={scores} status={status} onChange={setScores} />
                    {visited && <div className="checkbox-group payment-options" role="group" aria-label={t('Zahlung')}>
                        <label><input type="checkbox" checked={card} onChange={e => setCard(e.target.checked)} />{t('Kartenzahlung möglich')}</label>
                        <label><input type="checkbox" checked={cash} onChange={e => setCash(e.target.checked)} />{t('Barzahlung möglich')}</label>
                    </div>}
                    <label>{t('Küche / Angebot')}<input value={cuisine} onChange={e => setCuisine(e.target.value)} placeholder={t('z. B. Döner, Vietnamesisch')} /></label>
                    <label>{t('Sitzmöglichkeiten')}<select value={seating} onChange={e => setSeating(e.target.value as Seating)}>
                        <option value="unknown">{t('Unbekannt')}</option><option value="yes">{t('Ja')}</option><option value="no">{t('Nein')}</option>
                    </select></label>
                    {seating === 'yes' && (
                        <div className="seating-details">

                        <label>
                            {t("Anzahl der Sitzplätze")}
                            <select
                                value={capacity}
                                onChange={e =>
                                    setCapacity(
                                        e.target.value as SeatingCapacity
                                    )
                                }
                            >
                                <option value="unknown">{t("Unbekannt")}</option>
                                <option value="few">{t("Wenige")}</option>
                                <option value="some">{t("Einige")}</option>
                                <option value="many">{t("Viele")}</option>
                            </select>
                        </label>

                        <div className="checkbox-group">

                            <label>
                                <input
                                    type="checkbox"
                                    checked={indoor}
                                    onChange={e =>
                                        setIndoor(e.target.checked)
                                    }
                                />
                                {t("Drinnen")}
                            </label>

                            <label>
                                <input
                                    type="checkbox"
                                    checked={outdoor}
                                    onChange={e =>
                                        setOutdoor(e.target.checked)
                                    }
                                />
                                {t("Draußen")}
                            </label>

                            <label>
                                <input
                                    type="checkbox"
                                    checked={cozy}
                                    onChange={e =>
                                        setCozy(e.target.checked)
                                    }
                                />
                                {t("Gemütlich")}
                            </label>

                            <label>
                                {t("Platzangebot")}

                                <select
                                    value={space}
                                    onChange={e =>
                                        setSpace(e.target.value as SeatingSpace)
                                    }
                                >
                                    <option value="unknown">{t("Unbekannt")}</option>
                                    <option value="cramped">{t("Eher eng")}</option>
                                    <option value="normal">{t("Normal")}</option>
                                    <option value="spacious">{t("Geräumig")}</option>
                                </select>
                            </label>

                        </div>
                    </div>
                )}
                    {visited && isBarOrPub && smokingField}

                    <OpeningHoursEditor value={openingHours} onEditingChange={setHoursEditing} onChange={value => setHoursDraft({value,manual:true})} />
                    {openingHours && hours?.source === 'osm' && <small><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{t('Öffnungszeiten laut OpenStreetMap')}</a></small>}

                    <div className="website-section">

                        {/^https?:\/\//i.test(website.trim()) && !websiteEditorOpen && (
                            <p className="website-display">
                                <strong>{t("Website")}:</strong>{' '}

                                <a
                                    href={website.trim()}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    {t("Website öffnen")}
                                </a>
                            </p>
                        )}

                        <button
                            type="button"
                            className="text-button"
                            onClick={() => setWebsiteEditorOpen(open => !open)}
                            aria-expanded={websiteEditorOpen}
                            aria-controls={`${hintId}-website-editor`}
                        >
                            {t(website ? "Website bearbeiten" : "Website hinzufügen")}
                        </button>

                        {websiteEditorOpen && (
                            <div id={`${hintId}-website-editor`}>
                                <label>
                                    {t("Website")}

                                    <input
                                        type="url"
                                        value={website}
                                        onChange={e => setWebsite(e.target.value)}
                                        placeholder="https://..."
                                    />
                                </label>
                            </div>
                        )}

                    </div>

                    <label>
                        {t("Was sollten andere über diesen Ort wissen?")}

                        <textarea
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                            rows={4}
                            placeholder={t("Was hat dir gefallen? Gibt es etwas Besonderes, das man wissen sollte?")}
                        />
                    </label>

                </div>


                </fieldset>
                <div className="form-actions">
                    {saveAttempted && missing.length > 0 && <div id={`${hintId}-missing`} className="validation-summary" role="alert">
                        <strong>{t('Zum Speichern fehlt noch:')}</strong><ul>{missing.map(message => <li key={message}>{t(message)}</li>)}</ul>
                    </div>}
                    {step === 2 && <button type="button" onClick={() => { setStep(1); setSaveAttempted(false) }}>{t('Zurück zur Ortsauswahl')}</button>}
                    {step === 2 && hoursEditing && <small role="status">{t('Öffnungszeiten zuerst übernehmen oder die Bearbeitung abbrechen.')}</small>}
                    <button type="submit" disabled={step === 2 && hoursEditing} className="save-place-button" aria-describedby={saveAttempted && missing.length ? `${hintId}-missing` : undefined}>
                        {t(step === 1 ? 'Weiter zu den Angaben' : editingPlace ? 'Änderungen speichern' : 'Ort hinzufügen')}
                    </button>
                    <button type="button" className="cancel-edit-button" onClick={editingPlace ? onCancelEdit : onCancelNew}>{t('Abbrechen')}</button>
                </div>

                {step === 1 && formLocation && <details className="search-info"><summary>{t('Datenquellen')}</summary>
                    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
                    {' · '}<a href="https://gdi.berlin.de/view/alkis_ortsteile" target="_blank" rel="noreferrer">Geoportal Berlin (ALKIS)</a>
                </details>}
            </form>
        </div>
    )
}

export default PlaceForm
