import { useTranslation } from 'react-i18next'
import type { RefObject } from 'react'
import { defaults, type Filters } from '../services/discovery'
import { categoryLabels, statusLabels } from '../data/placeLabels'

interface Props {
    panel: RefObject<HTMLDetailsElement | null>
    filters: Filters
    count: number
    pending: boolean
    change: (next: Filters) => void
    nearby: () => void
    choose: () => void
    list: () => void
}
export default function DiscoveryBar({panel,filters,count,pending,change,nearby,choose,list}: Props) {
    const { t } = useTranslation()
    const active = Object.values(filters).filter(Boolean).length
    return <div className="discovery">
        <details ref={panel} className="map-filters">
            <summary aria-label={t('Filter & Ortsliste') + ' · ' + count}>{t('Filter')} · {count}{active > 0 && <b>{active}</b>}</summary>
            <div className="filter-menu">
                <small>{t('Überrasch mich wählt aus den gefilterten Orten.')}</small>
                <button onClick={list}>{t('Orte als Liste anzeigen')} ({count})</button>
                <label>{t('Kategorie')}
                    <select value={filters.category} onChange={e=>change({...filters, category:e.target.value as Filters['category']})}>
                        <option value="">{t('Alle')}</option>
                        {Object.entries(categoryLabels).map(([v,label])=><option key={v} value={v}>{t(label)}</option>)}
                    </select>
                </label>
                <label>{t('Entdeckerstatus')}
                    <select value={filters.status} onChange={e=>change({...filters, status:e.target.value as Filters['status']})}>
                        <option value="">{t('Alle')}</option>
                        {Object.entries(statusLabels).map(([v,label])=><option key={v} value={v}>{t(label)}</option>)}
                    </select>
                </label>
                {([['outdoor','Außenplätze'],['card','Kartenzahlung möglich'],['rated','Meine Bewertung ab 8']] as const).map(([key,label])=><label className="filter-check" key={key}>
                    <input type="checkbox" checked={filters[key]} onChange={()=>change({...filters,[key]:!filters[key]})}/>
                    {t(label)}
                </label>)}
                <small>{t('Filter gelten für gespeicherte Orte. Kartengeschäfte bleiben sichtbar.')}</small>
                {active > 0 && <button onClick={()=>change(defaults)}>{t('Filter zurücksetzen')}</button>}
            </div>
        </details>
        <button className="primary-button surprise" disabled={pending} onClick={choose}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="4" transform="rotate(-10 12 12)"/>
                <path strokeLinecap="round" strokeWidth="3" d="M7 9h.1M12 12h.1M17 15h.1"/>
            </svg>{t('Überrasch mich')}
        </button>
        <div className="quick-filters" role="group" aria-label={t('Schnellfilter')}>
            <button aria-pressed={!active} onClick={()=>change(defaults)}>{t('Alle')}</button>
            <button aria-pressed={filters.open} onClick={()=>change({...filters,open:!filters.open})}>{t('Jetzt geöffnet')}</button>
            <button disabled={pending} aria-pressed={filters.nearby} onClick={nearby}>{pending?t('Standort wird ermittelt …'):t('Bis 2 km')}</button>
            {(['vorgemerkt','empfohlen','unentdeckt'] as const).map(status=><button key={status} aria-pressed={filters.status===status}
                onClick={()=>change({...filters,status:filters.status===status?'':status})}>{t(statusLabels[status])}</button>)}
        </div>
    </div>
}
