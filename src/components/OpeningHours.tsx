import { useTranslation } from 'react-i18next'
import { weeklyHours } from '../services/openingHours'
export default function OpeningHours({ value }: { value: string }) {
    const { t } = useTranslation()
    const rows = weeklyHours(value)
    if (!rows) return null
    const labels: Record<string, string> = { Mo: 'Montag', Tu: 'Dienstag', We: 'Mittwoch', Th: 'Donnerstag', Fr: 'Freitag', Sa: 'Samstag', Su: 'Sonntag' }
    return <dl className="opening-hours-week" aria-label={t('Wochenübersicht')}>
        {rows.map(row => <div key={row.day}><dt>{t(labels[row.day])}</dt><dd>{row.hours === 'off' ? t('Geschlossen') : row.hours}</dd></div>)}
    </dl>
}
