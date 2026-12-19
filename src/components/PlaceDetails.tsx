import { openingState, swipeAction, type berlinTime } from '../services/discovery'
import { paymentLabel } from '../services/payment'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Place } from '../types/place'
import type { Rating } from '../types/rating'
import { ratingKeys } from '../types/rating'
import { categoryLabels, statusLabels } from '../data/placeLabels'
import { aggregateRatings, latestRatings, personalAverage, ratingLabels } from '../services/ratings'
import { navigationUrl, statusColors } from '../services/mapGroups'
import { weeklyHours } from '../services/openingHours'
import OpeningHours from './OpeningHours'
export default function PlaceDetails({ place, ratings, userId, now, distance, onClose, onEdit, onDelete }: {
    now: ReturnType<typeof berlinTime>
    distance?: number
    place: Place; ratings: Rating[]; userId: string; onClose: () => void; onEdit: (p:Place)=>void; onDelete: (p:Place)=>void
}) {
    const {t, i18n} = useTranslation()
    const [expanded, setExpanded] = useState(false)
    const drag = useRef<{id:number; y:number} | null>(null)
    const sheet = useRef<HTMLElement>(null)
    const state = openingState(place.openingHours,now)
    const meters = distance === undefined ? null : distance < 1000 ? Math.round(distance)+' m'
        : (distance/1000).toLocaleString(i18n.resolvedLanguage,{maximumFractionDigits:1})+' km'
    function resetDrag() {
        drag.current = null
        sheet.current?.style.removeProperty('translate')
    }
    const previousHeight = useRef(0)
    useLayoutEffect(()=>{
        const panel = sheet.current
        if (!panel) return
        const delta = panel.offsetHeight - previousHeight.current
        if (previousHeight.current && delta && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            panel.animate([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],{duration:200,easing:'ease-out'})
        }
        previousHeight.current = panel.offsetHeight
        panel.querySelector('.saved-place-body')?.scrollTo(0,0)
    },[expanded])
    const heading = useRef<HTMLHeadingElement>(null)
    useEffect(() => { heading.current?.focus() }, [])
    const own = latestRatings(ratings).find(r=>r.placeId===place.id && r.userId===userId)
    const average = own ? personalAverage(own.scores) : null
    const aggregate = aggregateRatings(ratings,place.id)
    const payment = paymentLabel(place.payment)
    const website = place.website && /^https?:\/\//i.test(place.website) ? place.website : undefined
    const seats = place.seating?.available
    const features = place.seating?.available === 'yes' && [
        place.seating.capacity && ({few:'Wenige Sitzplätze',some:'Einige Sitzplätze',many:'Viele Sitzplätze',unknown:''})[place.seating.capacity],
        place.seating.indoor && 'Drinnen', place.seating.outdoor && 'Draußen',place.seating.cozy && 'Gemütlich',
        place.seating.space && ({cramped:'Eher eng',normal:'Normal',spacious:'Geräumig',unknown:''})[place.seating.space]
    ].filter(Boolean).map(s=>t(s as string)).join(' · ')
    const format = (n:number) => n.toLocaleString(i18n.resolvedLanguage,{minimumFractionDigits:1, maximumFractionDigits:1})
    return <section ref={sheet} className={`saved-place-panel place-sheet ${expanded ? 'is-expanded' : ''}`} aria-labelledby="saved-place-title" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}}}>
        <header
            onPointerDown={event=>{
                if (!event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest('button')) return
                event.currentTarget.setPointerCapture(event.pointerId)
                drag.current = {id:event.pointerId,y:event.clientY}
            }}
            onPointerMove={event=>{
                if (drag.current?.id !== event.pointerId || !sheet.current) return
                const delta = event.clientY - drag.current.y
                sheet.current.style.translate = '0 ' + Math.max(-16,delta*0.65) + 'px'
            }}
            onPointerCancel={resetDrag}
            onLostPointerCapture={resetDrag}
            onPointerUp={event=>{
                if (drag.current?.id !== event.pointerId) return
                const action = swipeAction(event.clientY - drag.current.y,expanded)
                resetDrag()
                if (action === 'close') onClose()
                if (action === 'expand' || action === 'collapse') setExpanded(action === 'expand')
            }}>
            <div><h2 id="saved-place-title" tabIndex={-1} ref={heading}>{place.name}</h2></div><button onClick={onClose} aria-label={t('Schließen')}>✕</button></header>
        <div className="saved-place-body">
            <p>{t(categoryLabels[place.category])} · {place.neighborhood || place.district}{expanded && place.cuisine?.length ? ' · '+place.cuisine.join(', ') : ''}</p>
            <p className="opening-state">
                <strong className={state.open === null ? '' : !state.open ? 'closed' : state.minutes && state.minutes <= 30 ? 'soon' : 'open'}>
                    {t(state.label, {time:state.time,minutes:state.minutes})}
                </strong>
                {meters && <span>{meters} {t('Luftlinie')}</span>}
            </p>
            <p className="place-status"><span style={{background:statusColors[place.status]}} />{t(statusLabels[place.status])}
                {!expanded && (seats === 'yes' || seats === 'no') && ' · ' + t(seats === 'yes' ? 'Sitzplätze vorhanden' : 'Keine Sitzplätze')}
            </p>
            {!expanded && average !== null && own?.recommendation !== null && <p>{t('Deine Bewertung')}: <strong>{format(average)} / 10</strong></p>}
            {payment && <p>{t('Zahlung')}: {t(payment)}</p>}
            {expanded && <>
                <details open><summary>{t('Bewertungen & Erfahrungen')}</summary>
                    <p>{average===null ? t('Deine Bewertung: Noch nicht bewertet') : `${t('Deine Bewertung')}: ${format(average)} / 10${own?.recommendation===null ? ' · '+t('Pausiert') : ''}`}</p>
                    {own && <dl className="detail-values">{ratingKeys.filter(k=>own.scores[k]!==undefined).map(k=><div key={k}><dt>{t(ratingLabels[k])}</dt><dd>{format(own.scores[k]!)} / 10</dd></div>)}</dl>}
                    {aggregate.overall!==null && <><p>{t('Lokaler Durchschnitt: {{value}} / 10 · Bewertende: {{count}}',{value:format(aggregate.overall),count:aggregate.count})}</p><details><summary>{t('Lokale Kategorie-Durchschnitte')}</summary><dl className="detail-values">{ratingKeys.filter(k=>aggregate.categories[k]!==null).map(k=><div key={k}><dt>{t(ratingLabels[k])}</dt><dd>{format(aggregate.categories[k]!)} / 10</dd></div>)}</dl></details></>}
                    <small>{t('Nur Daten dieses Browsers, noch keine geräteübergreifende Community.')}</small>
                    {place.notes && <p className="place-notes">{place.notes}</p>}
                </details>
                {(place.seating?.available && place.seating.available!=='unknown' || (['bar','kneipe'].includes(place.category) && place.smokingPolicy)) && <details><summary>{t('Ausstattung')}</summary>
                    {place.seating?.available!=='unknown' && place.seating && <p>{t('Sitzmöglichkeiten')}: {t(place.seating.available==='yes'?'Ja':'Nein')}</p>}
                    {features && <p>{features}</p>}
                    {['bar','kneipe'].includes(place.category) && place.smokingPolicy && <p>{t('Rauchen im Lokal')}: {t(({indoor:'Raucherlokal',separate:'Separater Raucherbereich',none:'Innen rauchfrei'})[place.smokingPolicy])}</p>}
                </details>}
                {(place.address || website || place.openingHours) && <details>
                    <summary>{t('Weitere Infos')}</summary>
                    {place.address && <p>{place.address}</p>}
                    {website && <p><a href={website} target="_blank" rel="noreferrer">{t('Website öffnen')} ↗</a></p>}
                    {place.openingHours && <details><summary>{t('Öffnungszeiten')}</summary>{weeklyHours(place.openingHours) ? <OpeningHours value={place.openingHours} fullWeek/> : <><p>{t('Sonderregelungen: Originalangaben beachten.')}</p><p className="opening-hours-text">{place.openingHours}</p></>}
                        {place.openingHoursSource==='osm' && <small><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{t('Öffnungszeiten laut OpenStreetMap')}</a></small>}</details>}
                </details>}
                <div className="detail-actions"><button onClick={()=>onDelete(place)}>{t('Löschen')}</button></div>
            </>}
        </div>
        <footer>
            <a className="primary-button" href={navigationUrl(place)} target="_blank" rel="noreferrer">{t('Route')}</a>
            <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{t(expanded ? 'Weniger' : 'Details')}</button>
            <button onClick={()=>onEdit(place)}>{t('Bearbeiten')}</button>
        </footer>
    </section>
}
