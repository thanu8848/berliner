import type { Place } from '../types/place'

// Only confirmed options are stored. Missing options remain unknown.
export function paymentOptions(card: boolean, cash: boolean): Place['payment'] {
    if (!card && !cash) return undefined
    return { card: card || undefined, cash: cash || undefined }
}

export function paymentLabel(payment: Place['payment']) {
    if (payment?.card) return payment.cash ? 'Karte & Bar' : 'Kartenzahlung möglich'
    return payment?.cash ? 'Barzahlung möglich' : null
}
