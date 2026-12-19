import { useTranslation } from 'react-i18next'
import { weeklyHours } from '../services/openingHours'
export default function OpeningHours({ value, fullWeek = false }: { value: string; fullWeek?: boolean }) {
    const { t } = useTranslation()
    const rows = weeklyHours(value)
    if (!rows) return null
    const labels: Record<string, string> = { Mo: 'Montag', Tu: 'Dienstag', We: 'Mittwoch', Th: 'Donnerstag', Fr: 'Freitag', Sa: 'Samstag', Su: 'Sonntag' }
    const days = fullWeek ? Object.keys(labels) : rows.map(row => row.day)
    return <dl className="opening-hours-week" aria-label={t('Wochenübersicht')}>
        {days.map(day => {
            const hours = rows.find(row => row.day === day)?.hours
            return <div key={day}><dt>{t(labels[day])}</dt><dd>{hours === 'off' ? t('Geschlossen') : hours ?? t('Keine Angabe')}</dd></div>
        })}
    </dl>
}
