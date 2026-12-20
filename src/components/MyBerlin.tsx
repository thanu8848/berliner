import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loadBoundaries, type Boundary } from '../services/neighborhoodBoundaries'
import { cityGeometry, progress } from '../services/progress'
import { normalizePlaceName } from '../services/placeDuplicates'
import { latestRatings, personalAverage } from '../services/ratings'
import { categoryLabels, statusLabels } from '../data/placeLabels'
import { statusColors } from '../services/mapGroups'
import { surprise } from '../services/discovery'
import type { AppData } from '../services/localStore'
import type { prepareImport } from '../services/backup'
import Backup from './Backup'
import './MyBerlin.css'

interface Props {
    data: AppData
    close: ()=>void
    select: (id:string)=>void
    save: (batch:ReturnType<typeof prepareImport>)=>boolean
}
const tabs = ['Fortschritt','Sammlung','Sicherung'] as const
export default function MyBerlin({data,close,select,save}: Props) {
    const {t,i18n} = useTranslation()
    const dialog = useRef<HTMLDialogElement>(null)
    const body = useRef<HTMLDivElement>(null)
    const [tab,setTab] = useState<typeof tabs[number]>('Fortschritt')
    const [boundaries,setBoundaries] = useState<Boundary[]>([])
    const [failed,setFailed] = useState(false)
    const [attempt,setAttempt] = useState(0)
    const [area,setArea] = useState('')
    const [query,setQuery] = useState('')
    const [sort,setSort] = useState('name')
    useEffect(()=>{
        const panel = dialog.current!
        panel.showModal()
        return ()=>panel.close()
    },[])
    useEffect(()=>{
        let active = true
        loadBoundaries().then(result=>{if(active)setBoundaries(result)})
            .catch(()=>{if(active)setFailed(true)})
        return ()=>{active=false}
    },[attempt])
    const stats = useMemo(()=>progress(data.places,boundaries),[data.places,boundaries])
    const geometry = useMemo(()=>boundaries.length ? cityGeometry(boundaries) : null,[boundaries])
    const selected = stats.byName.get(area)
    const scores = useMemo(()=>new Map(latestRatings(data.ratings)
        .filter(r=>r.userId===data.userId && r.recommendation!==null)
        .map(r=>[r.placeId,personalAverage(r.scores) ?? 0])),[data.ratings,data.userId])
    function switchTab(next:typeof tab) {
        setTab(next)
        body.current?.scrollTo(0,0)
    }
    function collection(name='') {
        setArea(name)
        setQuery('')
        switchTab('Sammlung')
    }
    const ratio = Math.round(stats.explored/stats.areas.length*100)
    const search = normalizePlaceName(query)
    const matches = tab==='Sammlung' ? (selected?.places ?? data.places).filter(p=>
        [p.name,p.address,stats.names.get(p.id),p.district,t(categoryLabels[p.category]),...p.cuisine ?? []]
            .some(value=>value && normalizePlaceName(value).includes(search)))
        .sort((a,b)=>(sort==='score' ? (scores.get(b.id)??0)-(scores.get(a.id)??0) : 0)
            || a.name.localeCompare(b.name,i18n.resolvedLanguage)) : []
    return <dialog className="my-berlin" ref={dialog} aria-labelledby="berlin-title" onCancel={close}>
        <header><h2 id="berlin-title">{t('Mein Berlin')}<span className="brand-dot">.</span></h2>
            <button onClick={close} aria-label={t('Schließen')}>✕</button>
        </header>
        <nav>{tabs.map(name=><button key={name} aria-pressed={tab===name}
            onClick={()=>name==='Sammlung' ? collection() : switchTab(name)}>{t(name)}</button>)}</nav>
        <div className="berlin-body" ref={body}>
            {tab==='Fortschritt' && <>
                <section className="atlas">
                    <div className="atlas-title">
                        <div><strong>{stats.explored} / {stats.areas.length}</strong><span>{t('Ortsteile entdeckt')}</span></div>
                        <b>{ratio} %</b>
                    </div>
                    <progress max={stats.areas.length} value={stats.explored} aria-label={t('Ortsteile entdeckt')}/>
                    {geometry ? <svg viewBox={geometry.viewBox} role="img" aria-label={t('Berliner Ortsteile nach Entdeckerfortschritt')}>
                        {geometry.shapes.map(shape=>{
                            const part=stats.byName.get(shape.name)!
                            return <path key={shape.name} d={shape.path} fillRule="evenodd"
                                fill={part.visited?'#238267':part.places.length?'#e6b24e':'#d4dfd8'}
                                className={area===shape.name?'chosen':''}
                                onClick={()=>setArea(shape.name)}>
                                <title>{shape.name} · {part.visited} / {part.places.length}</title>
                            </path>
                        })}
                    </svg> : failed ? <button onClick={()=>{setFailed(false);setAttempt(n=>n+1)}}>{t('Karte erneut laden')}</button>
                        : <p role="status">{t('Karte wird geladen …')}</p>}
                    <div className="legend"><span>{t('Besucht')}</span><span>{t('Geplant')}</span><span>{t('Noch leer')}</span></div>
                    <select aria-label={t('Ortsteil wählen')} value={area} onChange={e=>setArea(e.target.value)}>
                        <option value="">{t('Ortsteil antippen oder wählen')}</option>
                        {stats.districts.map(d=><optgroup key={d.name} label={d.name}>
                            {d.parts.map(a=><option key={a.name} value={a.name}>{a.name} ({a.visited}/{a.places.length})</option>)}
                        </optgroup>)}
                    </select>
                    {selected && <div className="area-summary" aria-live="polite">
                        <small>{selected.district}</small>
                        {selected.places.length ? <button onClick={()=>collection(area)}>{t('{{visited}} von {{total}} besucht · Orte ansehen',{visited:selected.visited,total:selected.places.length})} →</button>
                            : <p>{t('Hier hast du noch keine Orte gespeichert.')}</p>}
                    </div>}
                </section>
                {stats.targets.length>0 && <button className="primary-button next-area" onClick={()=>select(surprise(stats.targets).id)}>
                    {t('Neuen Ortsteil entdecken')} <span>→</span>
                </button>}
                <div className="berlin-counts">
                    <div><b>{data.places.length}</b>{t('Gespeichert')}</div>
                    <div><b>{stats.visits}</b>{t('Besucht')}</div>
                    <div><b>{data.places.length-stats.visits}</b>{t('Noch offen')}</div>
                </div>
                <div className="rating-counts">
                    {(['empfohlen','nicht_empfohlen'] as const).map(status=><span key={status}>
                        <i style={{background:statusColors[status]}}/>
                        {data.places.filter(p=>p.status===status).length} {t(statusLabels[status])}
                    </span>)}
                </div>
                <small>{t('Empfohlen und Nicht empfohlen zählen als besucht. Jeder Ortsteil zählt einmal.')}</small>
                {stats.unassigned>0 && <p>{t('Ohne eindeutigen Ortsteil: {{count}}',{count:stats.unassigned})}</p>}
                <h3>{t('Bezirke')} · {stats.districts.filter(d=>d.visited).length} / {stats.districts.length}</h3>
                {stats.districts.map(d=><details key={d.name}>
                    <summary>{d.name} <strong>{d.visited} / {d.parts.length}</strong></summary>
                    {d.parts.map(a=><button className="area-row" key={a.name} onClick={()=>{
                        setArea(a.name)
                        body.current?.scrollTo(0,0)
                    }}>{a.name}<span>{a.visited ? '✓ ' : ''}{a.visited} / {a.places.length}</span></button>)}
                </details>)}
                <small>Geoportal Berlin · ALKIS Berlin Ortsteile · DL-DE-Zero 2.0</small>
            </>}
            {tab==='Sammlung' && <>
                {selected && <button className="area-reset" onClick={()=>collection()}>{area} ✕</button>}
                <input type="search" value={query} aria-label={t('Sammlung durchsuchen')} placeholder={t('Name, Ortsteil oder Küche')} onChange={e=>setQuery(e.target.value)}/>
                <div className="collection-sort"><strong>{t('Orte')} · {matches.length}</strong>
                    <select value={sort} aria-label={t('Sortierung')} onChange={e=>setSort(e.target.value)}>
                        <option value="name">{t('Name A–Z')}</option>
                        <option value="score">{t('Beste Bewertung')}</option>
                    </select>
                </div>
                {!matches.length && <p>{t('Keine passenden Orte.')}</p>}
                {matches.map(p=><button className="collection-item" key={p.id} onClick={()=>select(p.id)}>
                    <strong>{p.name}</strong>
                    {scores.get(p.id) ? <b>{scores.get(p.id)?.toLocaleString(i18n.resolvedLanguage,{maximumFractionDigits:1})} / 10</b> : null}
                    <small>{t(categoryLabels[p.category])} · {stats.names.get(p.id) ?? p.district}</small>
                    <small><i style={{background:statusColors[p.status]}}/>{t(statusLabels[p.status])}</small>
                </button>)}
            </>}
            {tab==='Sicherung' && <Backup data={data} save={save}/>}
        </div>
    </dialog>
}
