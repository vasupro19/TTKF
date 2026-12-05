import { describe, expect, test } from 'vitest'
import {
    dayLabel,
    defaultFareType,
    fareLabel,
    separateTotal,
    ticketDetail,
    ticketErrors,
    timingLabel,
    toForm,
    toPayload,
    travelWord
} from './tickets'

const flight = (extra = {}) => ({
    mode: 'Flight',
    fareType: 'separate',
    fromPlace: 'Delhi',
    toPlace: 'Srinagar',
    travelDate: '2026-12-12',
    departTime: '06:10',
    arriveTime: '07:40',
    arriveDays: 0,
    carrier: 'IndiGo',
    number: '6E 2134',
    travelClass: 'Economy',
    adultFare: 8450,
    childFare: null,
    note: null,
    ...extra
})

describe('quote tickets', () => {
    test('a flight is priced separately and a train, Volvo, bus or ferry goes in the package', () => {
        expect(defaultFareType('Flight')).toBe('separate')
        expect(['Train', 'Volvo', 'Bus', 'Ferry'].map(defaultFareType)).toEqual([
            'included',
            'included',
            'included',
            'included'
        ])
        expect(toForm({ mode: 'Train' }).fareType).toBe('included')
        expect(toForm().mode).toBe('Flight')
    })

    test('the editor holds strings, and sends empty fields as null', () => {
        const form = toForm(flight({ childFare: 7900.5 }))
        expect(form).toMatchObject({ adultFare: '8450', childFare: '7900.5', note: '', travelDate: '2026-12-12' })
        expect(toPayload({ ...form, adultFare: '8,450', note: '  ', carrier: ' IndiGo ' })).toMatchObject({
            adultFare: '8450',
            note: null,
            carrier: 'IndiGo'
        })
    })

    test('the guest’s own ticket is sent with no fare', () => {
        expect(toPayload({ ...toForm(flight()), fareType: 'own' })).toMatchObject({ adultFare: null, childFare: null })
    })

    test('says what stops a ticket being saved', () => {
        expect(ticketErrors(toForm(flight()))).toEqual({})
        expect(ticketErrors(toForm({ mode: 'Train' }))).toEqual({
            fromPlace: 'Where it leaves from',
            toPlace: 'Where it goes to'
        })
        expect(ticketErrors(toForm(flight({ toPlace: 'delhi' }))).toPlace).toMatch(/different place/)
        expect(ticketErrors(toForm(flight({ departTime: '22:00', arriveTime: '06:00' }))).arriveTime).toMatch(
            /next day/
        )
        expect(ticketErrors(toForm(flight({ departTime: '22:00', arriveTime: '06:00', arriveDays: 1 })))).toEqual({})
        expect(ticketErrors({ ...toForm(flight()), adultFare: 'lots' }).adultFare).toMatch(/amount/)
        // ? a fare on the guest's own ticket is never sent, so never checked
        expect(ticketErrors({ ...toForm(flight()), fareType: 'own', adultFare: 'lots' })).toEqual({})
    })

    test('reads a ticket in one line', () => {
        expect(dayLabel('2026-12-12')).toBe('Sat 12 Dec')
        expect(ticketDetail(flight())).toBe('Sat 12 Dec · 06:10 – 07:40 · IndiGo 6E 2134 · Economy')
        expect(timingLabel({ departTime: '19:40', arriveTime: '05:05', arriveDays: 1 })).toBe(
            '19:40 – 05:05 (next day)'
        )
        expect(timingLabel({ arriveTime: '05:20' })).toBe('Arrives 05:20')
        expect(ticketDetail({})).toBe('')
    })

    test('shows the fare the way the guest pays it', () => {
        expect(fareLabel(flight())).toBe('₹8,450 per person')
        expect(fareLabel(flight({ childFare: 7900 }), { children: 1 })).toBe('₹8,450 adult · ₹7,900 child')
        expect(fareLabel(flight({ childFare: 7900 }), { children: 0 })).toBe('₹8,450 per person')
        expect(fareLabel(flight({ fareType: 'included', adultFare: 2100 }))).toBe('Included · ₹2,100 per person')
        expect(fareLabel(flight({ fareType: 'included', adultFare: null }))).toBe('Included · fare from the rate card')
        expect(fareLabel(flight({ adultFare: null }))).toBe('Fare to be added')
        expect(fareLabel(flight({ fareType: 'own' }))).toBe('Guest’s own ticket')
    })

    test('adds up what the fares priced separately come to for the group', () => {
        const tickets = [
            flight({ childFare: 7900 }),
            flight({ adultFare: 6000 }),
            flight({ fareType: 'included', adultFare: 900 })
        ]
        expect(separateTotal(tickets, { adults: 2, children: 1 })).toEqual({
            count: 2,
            priced: true,
            perAdult: 14450,
            group: 2 * 14450 + 7900 + 6000,
            word: separateTotal(tickets).word,
            childDiffers: true
        })
        expect(separateTotal([flight({ adultFare: null })], { adults: 2 }).priced).toBe(false)
        expect(separateTotal([], { adults: 2 })).toMatchObject({ count: 0, priced: false })
    })

    test('words the fare as the guest’s quote does: per person unless a child’s differs, and by what the tickets are', () => {
        expect(separateTotal([flight({ adultFare: 6450 })], { adults: 4 })).toMatchObject({
            word: 'flights',
            childDiffers: false
        })
        expect(separateTotal([flight({ adultFare: 6450 })], { adults: 2, children: 1 }).childDiffers).toBe(false)
        expect(
            separateTotal([flight({ adultFare: 6450, childFare: 5000 })], { adults: 2, children: 1 }).childDiffers
        ).toBe(true)
        // ? a cheaper child fare means nothing when no child travels
        expect(separateTotal([flight({ adultFare: 6450, childFare: 5000 })], { adults: 2 }).childDiffers).toBe(false)
        expect(travelWord([flight(), flight({ mode: 'Train' })])).toBe('flights & trains')
        expect(travelWord([flight({ mode: 'Train' })])).toBe('trains')
        expect(travelWord([flight(), flight({ mode: 'Train' }), flight({ mode: 'Bus' })])).toBe('tickets')
        // ? only the tickets priced separately name the price: an included Volvo does not
        expect(separateTotal([flight({ adultFare: 6450 }), flight({ mode: 'Volvo', fareType: 'included' })]).word).toBe(
            'flights'
        )
    })
})
