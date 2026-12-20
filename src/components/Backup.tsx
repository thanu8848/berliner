import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppData } from '../services/localStore'
import { prepareImport } from '../services/backup'

export default function Backup({data,save}:{data:AppData;save:(batch:ReturnType<typeof prepareImport>)=>boolean}) {
    const {t}=useTranslation()
    const [batch,setBatch]=useState<ReturnType<typeof prepareImport>>()
    const [message,setMessage]=useState('')
    const [busy,setBusy]=useState(false)
    function download() {
        const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
        const link=document.createElement('a')
        link.href=url
        link.download='Berliner-'+new Date().toISOString().slice(0,10)+'.json'
        link.click()
        window.setTimeout(()=>URL.revokeObjectURL(url),60000)
    }
    async function read(file: File) {
        setBusy(true)
        setMessage('')
        setBatch(undefined)
        try {
            if (file.size>20*1024*1024) throw Error('size')
            setBatch(prepareImport(await file.text(),data))
        } catch { setMessage('Ungültige Berliner-Datei oder größer als 20 MB.') }
        finally { setBusy(false) }
    }
    return <section className="backup">
        <h3>{t('Sammlung sichern')}</h3>
        <p>{t('Deine Orte und Bewertungen liegen in diesem Browser. Die JSON-Datei enthält auch private Notizen und genaue Standorte. Bewahre sie sicher auf.')}</p>
        <button className="primary-button" onClick={download}>{t('Sicherung herunterladen')}</button>
        <h3>{t('Sicherung einlesen')}</h3>
        <p>{t('Nur neue Orte und ihre Bewertungen werden ergänzt. Bestehende Einträge bleiben unverändert.')}</p>
        <label>{t('JSON-Datei auswählen')}
            <input type="file" accept=".json,application/json" disabled={busy} onChange={event=>{
                const file=event.target.files?.[0]
                event.target.value=''
                if(file) void read(file)
            }}/>
        </label>
        {batch && <div>
            <p>{t('Neue Orte: {{newCount}} · Bewertungen: {{ratings}} · Übersprungen: {{skipped}}',
                {newCount:batch.places.length,ratings:batch.ratings.length,skipped:batch.skipped})}</p>
            {batch.fresh && batch.places.length>0 && <p>{t('Die Sicherung ersetzt den voreingestellten Beispielort.')}</p>}
            {batch.places.length>0 && <button className="primary-button" onClick={()=>{
                if(save(batch)){setBatch(undefined);setMessage('Import abgeschlossen.')}
                else setMessage('Speichern fehlgeschlagen. Bitte Speicherplatz prüfen und neu laden.')
            }}>{t('Neue Orte übernehmen')}</button>}
        </div>}
        <p role="status">{message && t(message)}</p>
    </section>
}
