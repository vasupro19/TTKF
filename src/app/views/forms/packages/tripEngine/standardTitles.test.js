import { describe, expect, test } from 'vitest'
import {
    guestDayTitle,
    guestDayTitles,
    namesItsPlace,
    renderDayTitle,
    standardDayTitle,
    withoutRepeats
} from './render'
import { DAY_TYPES } from './route'

const day = (type, extra = {}) => ({ type, location: 'Manali', activities: [], ...extra })

describe('the fixed title of a day', () => {
    test('a full day at a place is "<place> Local Sightseeing", numbered from the second', () => {
        expect(standardDayTitle(day(DAY_TYPES.FULL_DAY), 1)).toBe('Manali Local Sightseeing')
        expect(standardDayTitle(day(DAY_TYPES.FULL_DAY), 2)).toBe('Manali Local Sightseeing 2')
        expect(standardDayTitle(day(DAY_TYPES.FULL_DAY, { location: 'Shimla' }), 1)).toBe('Shimla Local Sightseeing')
    })

    test('an arrival is "Arrival in <place>" with no first stop added', () => {
        expect(standardDayTitle(day(DAY_TYPES.ARRIVAL))).toBe('Arrival in Manali')
        expect(renderDayTitle(day(DAY_TYPES.ARRIVAL, { activities: [{ name: 'Evening Rest' }] }))).toBe(
            'Arrival in Manali'
        )
    })

    test('a day of travel is the route alone', () => {
        const transfer = day(DAY_TYPES.TRANSFER, { leg: { from: 'Dharamshala', to: 'Manali' } })
        expect(standardDayTitle(transfer)).toBe('Dharamshala to Manali')
        expect(
            renderDayTitle({
                ...transfer,
                activities: [{ name: 'Kullu Shawl Factory' }],
                title: 'Dharamshala to Manali & Kullu'
            })
        ).toBe('Dharamshala to Manali')
        expect(standardDayTitle(day(DAY_TYPES.ARRIVAL, { leg: { from: 'Delhi', to: 'Manali' } }))).toBe(
            'Delhi to Manali'
        )
    })

    test('a departure is "<place> Departure", or the route back when it is a journey', () => {
        expect(standardDayTitle(day(DAY_TYPES.DEPARTURE))).toBe('Manali Departure')
        expect(standardDayTitle(day(DAY_TYPES.DEPARTURE, { leg: { from: 'Manali', to: 'Delhi' } }))).toBe(
            'Manali to Delhi Return'
        )
    })

    test('an excursion has no fixed title: it names its own destination', () => {
        const excursion = day(DAY_TYPES.EXCURSION, { title: 'Solang Valley & Atal Tunnel' })
        expect(standardDayTitle(excursion)).toBeNull()
        expect(renderDayTitle(excursion)).toBe('Solang Valley & Atal Tunnel')
    })

    test('the same Manali days planned from two cities, with the model wording them differently, get the same titles', () => {
        const fromDelhi = [
            day(DAY_TYPES.ARRIVAL, {
                title: 'Arrival in Manali & Evening Rest',
                activities: [{ name: 'Evening Rest' }]
            }),
            day(DAY_TYPES.FULL_DAY, {
                title: 'Old Manali & Vashisht',
                activities: [{ name: 'Old Manali' }, { name: 'Vashisht' }]
            })
        ]
        const fromChandigarh = [
            day(DAY_TYPES.ARRIVAL, { title: 'Arrival in Manali', activities: [] }),
            day(DAY_TYPES.FULL_DAY, {
                title: 'Hadimba Temple, Vashisht Village & Mall Road',
                activities: [{ name: 'Hadimba Temple' }]
            })
        ]
        expect(fromDelhi.map(item => renderDayTitle(item))).toEqual(fromChandigarh.map(item => renderDayTitle(item)))
        expect(fromDelhi.map(item => renderDayTitle(item))).toEqual(['Arrival in Manali', 'Manali Local Sightseeing'])
    })
})

describe('the title the guest reads', () => {
    const goa = (type, extra = {}) => ({ type, location: 'Goa', stay: 'Goa', activities: [], ...extra })

    test('the model’s title when it says what the day is about', () => {
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'Forts, Cliffs & a Golden Sunset' }))).toBe(
            'Forts, Cliffs & a Golden Sunset'
        )
    })

    test('never the town, the route, "Local Sightseeing" or a number', () => {
        const temples = [
            { name: 'Basilica', category: 'temple' },
            { name: 'Panjim Market', category: 'market' }
        ]
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'Goa Local Sightseeing 2', activities: temples }))).toBe(
            'Temples & Markets'
        )
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'Best of goa' }))).toBe('A Day at Leisure')
        // ? the rest of the model's title is kept when the place comes out cleanly
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'North Goa Beaches & Forts' }))).toBe('Beaches & Forts')
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'Sunset Cruise in Goa' }))).toBe('Sunset Cruise')
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: "Goa's Heritage Churches" }))).toBe('Heritage Churches')
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'Old Goa Churches, Spice Farm & River' }))).toBe(
            'Churches, Spice Farm & River'
        )
        // ? "Goan" is not "Goa": a title may say what the food is
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'Goan Spice & Sunset Cruise' }))).toBe(
            'Goan Spice & Sunset Cruise'
        )
        const drive = goa(DAY_TYPES.TRANSFER, { title: 'Delhi to Goa', leg: { from: 'Delhi', to: 'Goa' } })
        expect(namesItsPlace(drive.title, drive)).toBe(true)
        expect(guestDayTitle(drive)).toBe('Scenic Drive & Check-in')
    })

    test('never the same word twice in one title', () => {
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'Vibrant Markets & Vibrant Coastal Vibes' }))).toBe(
            'Vibrant Markets & Coastal Vibes'
        )
        expect(withoutRepeats('Forts, Vibrant Beaches, vibrant Cafés')).toBe('Forts, Vibrant Beaches, Cafés')
        expect(withoutRepeats('Beaches & Sunset Beaches')).toBe('Beaches & Sunset')
        // ? small words may come back: "a", "of", "&"
        expect(withoutRepeats('A Day of Forts & a Sunset of Gold')).toBe('A Day of Forts & a Sunset of Gold')
        // ? too little left: the day's own kind of title
        expect(withoutRepeats('Beaches Beaches')).toBe('')
        expect(guestDayTitle(goa(DAY_TYPES.FULL_DAY, { title: 'Beaches Beaches' }))).toBe('A Day at Leisure')
    })

    test('without a usable title, one from the kind of day', () => {
        expect(guestDayTitle(goa(DAY_TYPES.ARRIVAL))).toBe('Arrival & a Relaxed Evening')
        expect(guestDayTitle(goa(DAY_TYPES.DEPARTURE))).toBe('Departure with Happy Memories')
        expect(guestDayTitle(goa(DAY_TYPES.EXCURSION, { activities: [{ name: 'Falls', category: 'nature' }] }))).toBe(
            'Day Trip: Nature Trails'
        )
    })

    test('no two days of a trip read the same', () => {
        const titles = guestDayTitles([goa(DAY_TYPES.FULL_DAY), goa(DAY_TYPES.FULL_DAY), goa(DAY_TYPES.FULL_DAY)])
        expect(titles).toEqual(['A Day at Leisure', 'Another Day to Explore', 'A Fresh Day of Discoveries'])
    })
})
