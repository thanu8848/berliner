import { weeklyHours } from './openingHours'
export const weekDays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const
export const dayLabels = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
export type DayHours = { mode: 'unknown' | 'closed' | 'open' | 'allDay'; slots: { start: string; end: string }[] }
export type WeekHours = DayHours[]
export const emptyWeek = (): WeekHours => weekDays.map(() => ({mode:'unknown',slots:[]}))
export function parseWeek(value: string): WeekHours | null {
    if (!value.trim()) return emptyWeek()
    const rows = weeklyHours(value)
    if (!rows) return null
    return weekDays.map(day => {
        const hours = rows.find(row => row.day === day)?.hours
        if (!hours) return {mode:'unknown',slots:[]}
        if (hours === 'off') return {mode:'closed',slots:[]}
        if (hours === '00:00–24:00') return {mode:'allDay',slots:[]}
        return {mode:'open',slots:hours.split(', ').map(range => {const [start,end]=range.split('–');return {start,end:end==='00:00' && start!=='00:00'?'24:00':end}})}
    })
}
const minutes = (s:string) => { if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) && s !== '24:00') throw new Error('invalid_time'); const [h,m]=s.split(':').map(Number);return h*60+m }
const time = (n:number) => `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`
export function serializeWeek(week:WeekHours):string {
    if (week.length !== 7) throw new Error('invalid_week')
    const intervals: number[][][] = week.map(()=>[])
    week.forEach((day,i)=>{
        if (day.mode === 'allDay') intervals[i].push([0,1440])
        if (day.mode !== 'open') return
        if (!day.slots.length) throw new Error('invalid_time')
        day.slots.forEach(slot=>{
            const start=minutes(slot.start),end=minutes(slot.end)
            if(start===1440 || start===end) throw new Error('invalid_time')
            if(end>start) intervals[i].push([start,end])
            else {intervals[i].push([start,1440]); if(end>0) intervals[(i+1)%7].push([0,end])}
        })
    })
    const normalized=intervals.map(list=>{
        const merged:number[][]=[]
        for(const item of list.sort((a,b)=>a[0]-b[0])) {
            const last=merged.at(-1)
            if(last && item[0]<=last[1]) last[1]=Math.max(last[1],item[1]); else merged.push([...item])
        }
        return merged
    })
    if(normalized.every(day=>day.length===1 && day[0][0]===0 && day[0][1]===1440)) return '24/7'
    return normalized.flatMap((day,i)=>day.length ? [`${weekDays[i]} ${day.map(([a,b])=>`${time(a)}-${time(b)}`).join(',')}`] : week[i].mode==='closed' ? [`${weekDays[i]} off`] : []).join('; ')
}
