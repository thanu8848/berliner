import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import OpeningHours from './OpeningHours'
import { weeklyHours } from '../services/openingHours'
import { parseWeek, serializeWeek, dayLabels } from '../services/weeklyEditor'
import type { WeekHours } from '../services/weeklyEditor'
export default function OpeningHoursEditor({value,onChange,onEditingChange}:{value:string;onChange:(value:string)=>void;onEditingChange:(editing:boolean)=>void}) {
    const {t}=useTranslation()
    const [editing,setEditing]=useState(false),[week,setWeek]=useState<WeekHours|null>(null),[raw,setRaw]=useState(''),[error,setError]=useState(false)
    const [copyDay,setCopyDay]=useState(0),[targets,setTargets]=useState<number[]>([])
    function open() {setWeek(parseWeek(value));setRaw(value);setError(false);setEditing(true);onEditingChange(true)}
    function close() {setEditing(false);onEditingChange(false)}
    const update=(index:number,day:WeekHours[number])=>{setWeek(current=>current?.map((old,i)=>i===index?day:old)??null);setError(false)}
    return <section className="hours-editor" aria-label={t('Öffnungszeiten')}>
        <h4>{t('Öffnungszeiten')} <small>{t('Optional')}</small></h4>
        {!editing && <>
            {value && (weeklyHours(value)?<OpeningHours value={value}/>:<><p>{t('Sonderregelungen: Originalangaben beachten.')}</p><p className="opening-hours-text">{value}</p></>)}
            <button type="button" onClick={open}>{t(value?'Öffnungszeiten bearbeiten':'Öffnungszeiten hinzufügen')}</button>
            {value && <button className="text-button" type="button" onClick={()=>{if(window.confirm(t('Öffnungszeiten entfernen? Gespeichert wird erst mit dem Ort.'))) onChange('')}}>{t('Öffnungszeiten entfernen')}</button>}
        </>}
        {editing && <>
            {week ? <>
                <p>{t('Ende vor Beginn bedeutet: bis zum Folgetag. 00:00 ist Mitternacht.')}</p>
                {week.map((day,index)=><fieldset className="hours-day" key={index}><legend>{t(dayLabels[index])}</legend>
                    <select aria-label={t('Zeitregel für {{day}}',{day:t(dayLabels[index])})} value={day.mode} onChange={event=>update(index,{mode:event.target.value as typeof day.mode,slots:day.slots.length?day.slots:[{start:'10:00',end:'18:00'}]})}>
                        <option value="unknown">{t('Keine Angabe')}</option><option value="closed">{t('Geschlossen')}</option><option value="open">{t('Zeitfenster')}</option><option value="allDay">{t('24 Stunden')}</option>
                    </select>
                    {day.mode==='open' && <>{day.slots.map((slot,j)=><div className="hours-slot" key={j}>
                        <label>{t('Von')}<input type="time" value={slot.start} onChange={e=>update(index,{...day,slots:day.slots.map((s,k)=>k===j?{...s,start:e.target.value}:s)})}/></label>
                        <label>{t('Bis')}<input type="time" value={slot.end==='24:00'?'00:00':slot.end} onChange={e=>update(index,{...day,slots:day.slots.map((s,k)=>k===j?{...s,end:e.target.value}:s)})}/></label>
                        <button type="button" aria-label={t('Zeitfenster entfernen')} onClick={()=>update(index,{...day,slots:day.slots.filter((_,k)=>k!==j)})}>×</button>
                    </div>)}<button type="button" onClick={()=>update(index,{...day,slots:[...day.slots,{start:'18:00',end:'22:00'}]})}>{t('Zeitfenster hinzufügen')}</button></>}
                </fieldset>)}
                <details><summary>{t('Zeiten auf andere Tage übertragen')}</summary>
                    <label>{t('Vorlage')}<select value={copyDay} onChange={e=>setCopyDay(Number(e.target.value))}>{dayLabels.map((day,i)=><option key={day} value={i}>{t(day)}</option>)}</select></label>
                    <div className="hours-copy">{dayLabels.map((day,i)=><label key={day}><input type="checkbox" checked={targets.includes(i)} onChange={e=>setTargets(old=>e.target.checked?[...old,i]:old.filter(v=>v!==i))}/>{t(day)}</label>)}</div>
                    <button type="button" disabled={!targets.length} onClick={()=>setWeek(current=>current?.map((day,i)=>targets.includes(i)?structuredClone(current[copyDay]):day)??null)}>{t('Auf ausgewählte Tage übertragen')}</button>
                </details>
            </> : <><p>{t('Sonderregeln oder Freitext: Der Originaltext bleibt erhalten. Bitte ändere nur die gewünschten Angaben.')}</p>
                <label>{t('Originalangabe bearbeiten')}<textarea rows={5} value={raw} onChange={e=>setRaw(e.target.value)}/></label>
            </>}
            {error && <p role="alert">{t('Bitte prüfe die Zeitfenster. Beginn und Ende müssen gültig und verschieden sein.')}</p>}
            <div className="editor-actions"><button type="button" onClick={()=>{try{onChange(week?serializeWeek(week):raw);close()}catch{setError(true)}}}>{t('Zeitangaben übernehmen')}</button>
            <button type="button" onClick={close}>{t('Bearbeitung abbrechen')}</button></div>
            <small>{t('Gespeichert wird erst mit dem gesamten Ort.')}</small>
        </>}
    </section>
}
