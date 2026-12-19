import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export default function EditorPanel({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
    const ref = useRef<HTMLDialogElement>(null)
    const { t } = useTranslation()
    useEffect(() => {
        const dialog = ref.current
        if (!dialog) return
        if (open && !dialog.open) dialog.showModal()
        if (!open && dialog.open) dialog.close()
    }, [open])
    // iOS keyboard shrinks the visual viewport, not always CSS viewport units.
    useEffect(() => {
        const dialog = ref.current
        const scroll = dialog?.querySelector('.editor-scroll')
        if (!open || !dialog || !scroll) return
        const viewport = window.visualViewport
        let frame = 0
        let correction = 0
        const cancelCorrection = () => window.clearTimeout(correction)
        const revealField = () => {
            // Move only the inner form, never the page or the map.
            const field = document.activeElement
            if (!field || !scroll.contains(field) || !field.matches('textarea, input, select')) return
            const bounds = scroll.getBoundingClientRect()
            const rect = field.getBoundingClientRect()
            const top = rect.top - bounds.top - 12
            const bottom = rect.bottom - bounds.bottom + 12
            if (top < 0 || rect.height + 24 > bounds.height) scroll.scrollTop += top
            else if (bottom > 0) scroll.scrollTop += bottom
        }
        const update = () => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(() => {
                if (viewport && viewport.scale !== 1) return
                dialog.style.setProperty('--keyboard-height', `${viewport?.height ?? window.innerHeight}px`)
                dialog.style.setProperty('--keyboard-top', `${viewport?.offsetTop ?? 0}px`)

                revealField()
                // Mobile browsers may finish their own focus scroll after resize.
                cancelCorrection()
                correction = window.setTimeout(revealField, 300)
            })
        }
        update()
        dialog.addEventListener('focusin', update)
        scroll.addEventListener('touchmove', cancelCorrection)
        scroll.addEventListener('wheel', cancelCorrection)
        viewport?.addEventListener('resize', update)
        viewport?.addEventListener('scroll', update)
        return () => {
            cancelAnimationFrame(frame)
            cancelCorrection()
            scroll.removeEventListener('touchmove', cancelCorrection)
            scroll.removeEventListener('wheel', cancelCorrection)
            dialog.removeEventListener('focusin', update)
            viewport?.removeEventListener('resize', update)
            viewport?.removeEventListener('scroll', update)
        }
    }, [open])
    return <dialog ref={ref} className="editor-panel" aria-labelledby="editor-title" onCancel={event => { event.preventDefault(); onClose() }}>
        <header className="editor-header"><h2 id="editor-title">{title}</h2><button type="button" onClick={onClose} aria-label={t('Zur Karte, Eingaben behalten')}>✕</button></header>
        <div className="editor-scroll">{children}</div>
    </dialog>
}
