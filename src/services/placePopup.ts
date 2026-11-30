import { weeklyHours } from './openingHours'
import { dayLabels, weekDays } from './weeklyEditor'
import { aggregateRatings, latestRatings, personalAverage, ratingLabels } from './ratings'
import { ratingKeys } from '../types/rating'
import type { Rating } from '../types/rating'
import i18n from '../i18n'
import type { Place } from '../types/place'
import { categoryLabels, statusLabels } from '../data/placeLabels'

// Informationsfenster für einen gespeicherten Ort
export function createPlacePopup(
    place: Place,
    onEdit: (place: Place) => void,
    onDelete: (place: Place) => void,
    ratings: Rating[] = [],
    userId = ''
) {
    const t = i18n.t.bind(i18n)
    const content = document.createElement('div')

    // Name
    const title = document.createElement('h3')
    title.textContent = place.name

    // Kategorie und Bezirk
    const category = document.createElement('p')
    category.textContent =
        `${t(categoryLabels[place.category])} · ${place.neighborhood ?? place.district}`

    // Entdeckerstatus
    const status = document.createElement('p')
    status.textContent =
        t('Status: {{status}}', { status: t(statusLabels[place.status]) })

    content.append(title, category, status)

    if (place.address) {
        const address = document.createElement('p')
        address.textContent = place.address
        content.append(address)
    }

    // Küche
    if (place.cuisine && place.cuisine.length > 0) {
        const cuisine = document.createElement('p')
        cuisine.textContent =
            t('Küche: {{cuisine}}', { cuisine: place.cuisine.join(', ') })

        content.append(cuisine)
    }

    // Sitzmöglichkeiten
    if (place.seating) {
        const seating = document.createElement('p')

        const seatingLabels = {
            yes: t("Ja"),
            no: t("Nein"),
            unknown: t("Unbekannt")
        }

        seating.textContent =
            t('Sitzplätze: {{seating}}', { seating: seatingLabels[place.seating.available] })

        content.append(seating)

        if (place.seating.available === 'yes') {
            const details: string[] = []

            if (place.seating.capacity === 'few') {
                details.push(t("Wenige Sitzplätze"))
            }

            if (place.seating.capacity === 'some') {
                details.push(t("Einige Sitzplätze"))
            }

            if (place.seating.capacity === 'many') {
                details.push(t("Viele Sitzplätze"))
            }

            if (place.seating.indoor) {
                details.push(t("Drinnen"))
            }

            if (place.seating.outdoor) {
                details.push(t("Draußen"))
            }

            if (place.seating.cozy) {
                details.push(t("Gemütlich"))
            }

            if (place.seating.space === 'cramped') {
                details.push(t("Eher eng"))
            }

            if (place.seating.space === 'normal') {
                details.push(t("Normal"))
            }

            if (place.seating.space === 'spacious') {
                details.push(t("Geräumig"))
            }

            if (details.length > 0) {
                const seatingDetails = document.createElement('p')
                seatingDetails.textContent = details.join(' · ')
                content.append(seatingDetails)
            }
        }
    }

    // Rauchregelung
    if (place.smokingPolicy) {
        const smokingLabels = {
            indoor: t("Raucherlokal"),
            separate: t("Separater Raucherbereich"),
            none: t("Innen rauchfrei")
        }

        const smoking = document.createElement('p')

        smoking.textContent =
            `${t("Rauchen im Lokal")}: ${smokingLabels[place.smokingPolicy]}`

        content.append(smoking)
    }

    // Notizen
    if (place.notes) {
        const notes = document.createElement('p')
        notes.textContent = place.notes
        content.append(notes)
    }

    if (place.openingHours) {
        const hours = document.createElement('p')
        hours.className = 'opening-hours-text'
        const rows = weeklyHours(place.openingHours)
        hours.textContent = rows ? t('Öffnungszeiten') : `${t('Öffnungszeiten')}: ${place.openingHours}`
        content.append(hours)
        if (rows) {
            const week = document.createElement('dl'); week.className = 'opening-hours-week'
            for (const row of rows) {
                const pair=document.createElement('div'),day=document.createElement('dt'),time=document.createElement('dd')
                day.textContent=t(dayLabels[weekDays.indexOf(row.day as typeof weekDays[number])])
                time.textContent=row.hours==='off'?t('Geschlossen'):row.hours
                pair.append(day,time);week.append(pair)
            }
            content.append(week)
        }
        if (place.openingHoursSource === 'osm') {
            const source = document.createElement('a')
            source.href = 'https://www.openstreetmap.org/copyright'
            source.target = '_blank'
            source.rel = 'noopener noreferrer'
            source.textContent = t('Öffnungszeiten laut OpenStreetMap')
            const small = document.createElement('small')
            small.append(source)
            content.append(small)
        }
    }

    const own = latestRatings(ratings).find(r => r.placeId === place.id && r.userId === userId)
    const aggregate = aggregateRatings(ratings, place.id)
    const format = (value:number) => value.toLocaleString(i18n.resolvedLanguage, {minimumFractionDigits:1,maximumFractionDigits:1})
    const ratingSection = document.createElement('section')
    const personal = document.createElement('p')
    const ownAverage = own ? personalAverage(own.scores) : null
    personal.textContent = ownAverage === null ? t('Deine Bewertung: Noch nicht bewertet')
        : `${t('Deine Bewertung')}: ${format(ownAverage)} / 10${own?.recommendation === null ? ' · ' + t('Pausiert') : ''}`
    ratingSection.append(personal)
    if (own) {
        const details = document.createElement('details'), summary = document.createElement('summary')
        summary.textContent = t('Deine Einzelbewertungen'); details.append(summary)
        for (const key of ratingKeys) if (own.scores[key] !== undefined) {
            const row = document.createElement('p'); row.textContent = `${t(ratingLabels[key])}: ${format(own.scores[key]!)} / 10`; details.append(row)
        }
        ratingSection.append(details)
    }
    const local = document.createElement('p')
    local.textContent = aggregate.overall === null ? t('Noch keine aktiven lokalen Bewertungen')
        : t('Lokaler Durchschnitt: {{value}} / 10 · Bewertende: {{count}}', {value:format(aggregate.overall), count:aggregate.count})
    ratingSection.append(local)
    if (aggregate.count) {
        const details = document.createElement('details'), summary = document.createElement('summary')
        summary.textContent = t('Lokale Kategorie-Durchschnitte'); details.append(summary)
        for (const key of ratingKeys) if (aggregate.categories[key] !== null) {
            const row=document.createElement('p');row.textContent=`${t(ratingLabels[key])}: ${format(aggregate.categories[key]!)} / 10`;details.append(row)
        }
        ratingSection.append(details)
    }
    const scope = document.createElement('small'); scope.textContent = t('Nur Daten dieses Browsers, noch keine geräteübergreifende Community.'); ratingSection.append(scope)
    content.append(ratingSection)

    // Website
    if (place.website && /^https?:\/\//i.test(place.website)) {
        const website = document.createElement('a')
        website.href = place.website
        website.target = '_blank'
        website.rel = 'noopener noreferrer'
        website.textContent = t("Website öffnen")

        const websiteContainer = document.createElement('p')
        websiteContainer.append(website)
        content.append(websiteContainer)
    }

    
    // Navigation mit Google Maps
    const navigation = document.createElement('a')

// Gespeicherten Google-Maps-Link prüfen
    let googleMapsUrl: string | null = null

    if (place.googleMapsUrl) {
        try {
            const url = new URL(place.googleMapsUrl)

            const host = url.hostname.toLowerCase()

            const isGoogleMaps =
                url.protocol === 'https:' &&
                (
                    host === 'maps.app.goo.gl' ||
                    (host === 'goo.gl' &&
                        url.pathname.startsWith('/maps/')) ||
                    (
                        [
                            'google.com',
                            'www.google.com',
                            'maps.google.com',
                            'google.de',
                            'www.google.de'
                        ].includes(host) &&
                        url.pathname.startsWith('/maps')
                    )
                )

            if (isGoogleMaps) {
                googleMapsUrl = url.href
            }
        } catch {
            // Ungültiger Link: andere Navigationsmethode verwenden
        }
    }

// Adresse bevorzugen, sonst Koordinaten verwenden
    const destination =
        place.address?.trim() ||
        `${place.latitude},${place.longitude}`

// Navigationsziel festlegen
    navigation.href = googleMapsUrl ??
        `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`

    navigation.target = '_blank'
    navigation.rel = 'noopener noreferrer'

    navigation.textContent = googleMapsUrl
        ? t('Ort in Google Maps öffnen')
        : t('Route in Google Maps öffnen')
    const navigationContainer = document.createElement('p')
    navigationContainer.append(navigation)

    content.append(navigationContainer)

    // Aktionen: Bearbeiten und Löschen
    const actions = document.createElement('div')
    actions.className = 'popup-actions'

    const editButton = document.createElement('button')
    editButton.type = 'button'
    editButton.textContent = t("Bearbeiten")

    editButton.addEventListener('click', (event) => {
        event.stopPropagation()
        onEdit(place)
    })

    const deleteButton = document.createElement('button')
    deleteButton.type = 'button'
    deleteButton.textContent = t("Löschen")

    deleteButton.addEventListener('click', (event) => {
        event.stopPropagation()
        onDelete(place)
    })

    actions.append(editButton, deleteButton)
    content.append(actions)

    return content
}
