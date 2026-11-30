import { useTranslation } from 'react-i18next'
import { ratingKeys } from '../types/rating'
import type { Scores } from '../types/rating'
import type { PlaceStatus } from '../types/place'
import { canRate, ratingLabels, personalAverage } from '../services/ratings'
export default function RatingEditor({scores,status,onChange}:{scores:Scores;status:PlaceStatus;onChange:(value:Scores)=>void}) {
    const {t,i18n}=useTranslation()
    const format=(n:number)=>n.toLocaleString(i18n.resolvedLanguage,{minimumFractionDigits:1,maximumFractionDigits:1})
    const average=personalAverage(scores)
    return <section className="rating-editor" aria-label={t('Deine Bewertung')}>
        {canRate(status) && <><h4>{t('Deine Bewertung')} <small>{t('Optional')}</small></h4>
            <p>{average===null?t('Noch nicht bewertet'):t('Dein Durchschnitt: {{value}} / 10',{value:format(average)})}</p>
            {ratingKeys.map(key=><label key={key}>{t(ratingLabels[key])}
                <select value={scores[key]??''} onChange={event=>{const next={...scores};if(event.target.value==='') delete next[key];else next[key]=Number(event.target.value);onChange(next)}}>
                    <option value="">{t('Nicht bewertet')}</option>
                    {Array.from({length:19},(_,i)=>1+i*.5).map(value=><option key={value} value={value}>{format(value)} / 10</option>)}
                </select>
            </label>)}
            <small>{t('Nur in diesem Browser. Empfehlung und Zahlenbewertung bleiben unabhängig.')}</small>
        </>}
        {!canRate(status) && average!==null && <p role="status">{t('Deine Bewertung bleibt gespeichert und ist bei diesem Status pausiert.')}</p>}
        {average!==null && <button type="button" onClick={()=>{if(window.confirm(t('Deine Bewertung entfernen? Die Änderung wird erst mit dem Ort gespeichert.'))) onChange({})}}>{t('Eigene Bewertung entfernen')}</button>}
    </section>
}
