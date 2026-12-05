import { describe, expect, test } from 'vitest'
import {
    arrivalLine,
    arriveWords,
    canRunOvernight,
    departureLine,
    leaveWords,
    swappedTicketPlaces,
    tripWithTicketsFixed,
    emptyTripDetails,
    fromGuestDetail,
    hasMoreDetails,
    isTicketWay,
    suggestedRooms,
    toGuestPayload,
    tripSummary,
    validateTripDetails
} from './tripDetails'

const withValues = values => ({ ...emptyTripDetails(), ...values })

describe('trip details', () => {
    test('only adults and the start date are required', () => {
        expect(validateTripDetails(emptyTripDetails())).toEqual({
            adults: 'How many adults?',
            pickupDate: 'When does the trip start?'
        })
        expect(validateTripDetails(withValues({ adults: '2', pickupDate: '2026-10-05' }))).toEqual({})
        // ? formik gives type="number" inputs numbers
        expect(validateTripDetails(withValues({ adults: 2, pickupDate: '2026-10-05' }))).toEqual({})
    })

    test('optional numbers only have to make sense', () => {
        const errors = validateTripDetails(
            withValues({ adults: '0', children: '-1', rooms: '0', extraBedding: '1.5', pickupDate: '2026-10-05' })
        )
        expect(errors).toEqual({
            adults: 'At least 1 adult',
            children: 'Children can’t be negative',
            rooms: 'At least 1 room',
            extraBedding: 'Extra beds must be a whole number'
        })
    })

    test('the trip cannot end before it starts', () => {
        expect(
            validateTripDetails(withValues({ adults: '2', pickupDate: '2026-10-05', dropDate: '2026-10-01' })).dropDate
        ).toBe('The trip can’t end before it starts')
    })

    test('rooms follow the party size, two adults to a room', () => {
        expect(suggestedRooms('1')).toBe('1')
        expect(suggestedRooms(2)).toBe('1')
        expect(suggestedRooms('5')).toBe('3')
        expect(suggestedRooms('')).toBe('')
    })

    test('the payload sends numbers, midnight-UTC dates, and null for anything left empty', () => {
        const payload = toGuestPayload(
            withValues({ adults: '2', children: 1, pickupDate: '2026-10-05', foodPlan: 'CP', leadRemarks: '  ' }),
            7
        )
        expect(payload).toMatchObject({
            leadId: 7,
            adults: 2,
            children: 1,
            rooms: null,
            extraBedding: null,
            pickupDate: '2026-10-05T00:00:00.000Z',
            dropDate: null,
            foodPlan: 'CP',
            leadRemarks: null,
            tourType: null
        })
    })

    test('a saved record comes back as form values, dates as YYYY-MM-DD', () => {
        const values = fromGuestDetail({
            id: 'g1',
            adults: 2,
            children: 0,
            rooms: null,
            pickupDate: '2026-10-05T00:00:00.000Z',
            dropDate: null,
            packageType: 'Deluxe'
        })
        expect(values).toMatchObject({ adults: '2', children: '0', rooms: '', pickupDate: '2026-10-05', dropDate: '' })
        expect(values.packageType).toBe('Deluxe')
        expect(values.id).toBeUndefined()
    })

    test('how the guest arrives and leaves is kept, and left empty means the cab', () => {
        const payload = toGuestPayload(withValues({ adults: '2', arriveBy: 'Volvo', leaveBy: '' }), 7)
        expect(payload).toMatchObject({ arriveBy: 'Volvo', leaveBy: null })
        expect(fromGuestDetail({ arriveBy: 'Train', leaveBy: null })).toMatchObject({ arriveBy: 'Train', leaveBy: '' })
        // ? how the guest gets there and back has its own section: it does not open "More details"
        expect(hasMoreDetails(withValues({ leaveBy: 'Flight' }))).toBe(false)
    })

    test('where the cab meets a Volvo guest, and an overnight journey, are kept and cleared', () => {
        const payload = toGuestPayload(
            withValues({
                adults: '2',
                arriveBy: 'Volvo',
                arrivePoint: ' Palampur ',
                arriveOvernight: 'yes',
                leavePoint: ''
            }),
            7
        )
        expect(payload).toMatchObject({
            arrivePoint: 'Palampur',
            arriveOvernight: true,
            leavePoint: null,
            leaveOvernight: null
        })
        expect(
            fromGuestDetail({ arrivePoint: 'Palampur', arriveOvernight: true, leaveOvernight: false })
        ).toMatchObject({
            arrivePoint: 'Palampur',
            arriveOvernight: 'yes',
            leaveOvernight: '',
            leavePoint: ''
        })
        expect(hasMoreDetails(withValues({ arrivePoint: 'Palampur' }))).toBe(false)
        expect(['Volvo', 'Train', 'Flight', 'Cab', '', 'Self'].map(isTicketWay)).toEqual([
            true,
            true,
            true,
            false,
            false,
            false
        ])
    })

    test('"More details" opens by itself only when one of its fields has a value', () => {
        expect(hasMoreDetails(withValues({ adults: '2', foodPlan: 'CP' }))).toBe(false)
        expect(hasMoreDetails(withValues({ leadRemarks: 'Wants a river view' }))).toBe(true)
    })

    test('one summary line for the itinerary step', () => {
        expect(
            tripSummary(
                withValues({
                    adults: '2',
                    children: '1',
                    pickupDate: '2026-10-05',
                    dropDate: '2026-10-10',
                    packageType: 'Deluxe',
                    foodPlan: 'CP'
                })
            )
        ).toBe('2 adults, 1 child · 5 Oct – 10 Oct · Deluxe (3 star) · Breakfast')
        expect(tripSummary(withValues({ adults: '1', pickupDate: '2026-10-05' }))).toBe('1 adult · from 5 Oct')
    })
})

describe('getting there and back', () => {
    const goa = { first: 'Goa', last: 'Goa' }

    test('each way of travel names its two places as the ticket reads them', () => {
        expect(arriveWords('Flight')).toMatchObject({ from: 'Flying from', to: 'Lands at' })
        expect(arriveWords('')).toEqual(expect.objectContaining({ from: 'Cab picks up at' }))
        expect(arriveWords('').to).toBeUndefined()
        expect(leaveWords('Flight')).toMatchObject({ from: 'Flies out from', to: 'Flying to' })
        expect(leaveWords('Train')).toMatchObject({ from: 'Train from', to: 'Going to' })
        expect(leaveWords('').from).toBeUndefined()
    })

    test('only a Volvo or a train has a night on board', () => {
        expect(['Volvo', 'Train', 'Flight', '', 'Self'].map(canRunOvernight)).toEqual([true, true, false, false, false])
    })

    test('one line says what the itinerary will make of it', () => {
        const values = { arriveBy: 'Flight', pickupLocation: 'Delhi', leaveBy: 'Flight' }
        expect(arrivalLine(values, 'Goa')).toBe('Flight Delhi → Goa. Our cab meets the guest at Goa.')
        expect(arrivalLine({ ...values, arrivePoint: 'Goa airport' }, 'Goa')).toBe(
            'Flight Delhi → Goa airport. Our cab meets the guest at Goa airport.'
        )
        expect(departureLine(values, 'Goa')).toBe('Our cab drops the guest at Goa. Flight Goa → Delhi.')
        expect(
            arrivalLine({ arriveBy: 'Volvo', pickupLocation: 'Delhi', arrivePoint: 'Palampur', arriveOvernight: 'yes' })
        ).toBe('Volvo Delhi → Palampur, overnight. Our cab meets the guest at Palampur.')
        // ? a flight is never overnight, even with an old box ticked
        expect(arrivalLine({ ...values, arriveOvernight: 'yes' }, 'Goa')).not.toContain('overnight')
        expect(arrivalLine({ arriveBy: '' }, 'Goa')).toBe('')
    })

    test('a ticket from the trip’s own first place, or home to its last, was typed the wrong way round', () => {
        const typed = {
            arriveBy: 'Flight',
            pickupLocation: 'goa airport',
            arrivePoint: 'delhi',
            leaveBy: 'Flight',
            leavePoint: 'Delhi',
            dropLocation: 'Goa airport'
        }
        expect(swappedTicketPlaces(typed, goa)).toEqual({ arrive: true, leave: true, goesNowhere: false })
        expect(tripWithTicketsFixed(typed, goa)).toMatchObject({
            pickupLocation: 'delhi',
            arrivePoint: 'goa airport',
            leavePoint: 'Goa airport',
            dropLocation: 'Delhi'
        })
        const right = {
            ...typed,
            pickupLocation: 'Delhi',
            arrivePoint: 'Goa airport',
            leavePoint: 'Goa',
            dropLocation: 'Delhi'
        }
        expect(swappedTicketPlaces(right, goa)).toEqual({ arrive: false, leave: false, goesNowhere: false })
        expect(tripWithTicketsFixed(right, goa)).toEqual(right)
        // ? "Goanese" is not Goa, and a cab guest has no ticket to swap
        expect(swappedTicketPlaces({ ...right, pickupLocation: 'Goanese Colony' }, goa).arrive).toBe(false)
        expect(swappedTicketPlaces({ ...typed, arriveBy: '', leaveBy: '' }, goa)).toEqual({
            arrive: false,
            leave: false,
            goesNowhere: false
        })
        expect(swappedTicketPlaces({ ...right, leavePoint: 'goa', dropLocation: 'goa airport' }, goa).goesNowhere).toBe(
            true
        )
    })

    test('places are saved as names, and a flight keeps no night on board', () => {
        const payload = toGuestPayload(
            withValues({
                adults: '2',
                arriveBy: 'Flight',
                pickupLocation: ' delhi ',
                arrivePoint: 'goa airport',
                arriveOvernight: 'yes',
                leaveBy: 'Volvo',
                leavePoint: 'McLeod Ganj',
                leaveOvernight: 'yes'
            }),
            7
        )
        expect(payload).toMatchObject({
            pickupLocation: 'Delhi',
            arrivePoint: 'Goa Airport',
            arriveOvernight: null,
            leavePoint: 'McLeod Ganj',
            leaveOvernight: true
        })
    })

    test('a ticket home that “goes to” the last place itself goes back where the guest came from', () => {
        const fixed = tripWithTicketsFixed(
            {
                arriveBy: 'Flight',
                pickupLocation: 'Delhi',
                leaveBy: 'Flight',
                leavePoint: 'goa',
                dropLocation: 'goa airport'
            },
            goa
        )
        expect(fixed.dropLocation).toBe('')
    })
})
