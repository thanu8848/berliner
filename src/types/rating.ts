export const ratingKeys = ['foodDrink', 'value', 'atmosphere'] as const
export type RatingKey = typeof ratingKeys[number]
export type Scores = Partial<Record<RatingKey, number>>
export interface Rating {
    id: string
    placeId: string
    userId: string
    scores: Scores
    recommendation: 'empfohlen' | 'nicht_empfohlen' | null
    createdAt: string
    updatedAt: string
}
