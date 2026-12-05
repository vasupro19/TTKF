import { describe, expect, test } from 'vitest'
import {
    buildHotelsRequest,
    daysFromPlan,
    nightsBetween,
    notesFromTrip,
    packageNameFor,
    planFromTrip,
    readHotels,
    routeFromPlaces,
    ungroundedPlaces,
    journeyFromTrip,
    requirementsFromTrip,
    withJourneyDays,
    stayPlaces,
    talksOfTheCab,
    ticketTrip,
    withPhotos
} from './aiPackage'

const TRIP = {
    adults: '4',
    children: '1',
    rooms: '2',
    pickupDate: '2026-12-10',
    dropDate: '2026-12-15',
    pickupLocation: 'Delhi',
    dropLocation: 'Delhi',
    packageType: 'Deluxe',
    taxiType: 'Innova Crysta',
    leadRemarks: 'Manali, wants snow, no trekking'
}

// ? a scripted model: reads Manali out of the notes, knows the roads, and plans plain days
const fakeModel = () => {
    const asked = []
    const ask = async request => {
        const payload = JSON.parse(request.messages[0].content)
        asked.push(request.system.slice(0, 30))
        if (request.system.includes('structured requirements')) {
            return { destinations: [{ name: 'Manali', nights: 5 }], constraints: ['no trekking'] }
        }
        if (request.system.includes('route and destination-logistics')) {
            return {
                legs: payload.legs.map(leg => ({
                    id: leg.id,
                    durationHours: [11, 12],
                    distanceKm: [520, 540],
                    terrain: 'mountain'
                })),
                clusters: [],
                unplaceable: []
            }
        }
        if (request.system.includes('senior destination expert')) {
            return {
                days: payload.days.map(day => ({
                    day: day.day,
                    title: '',
                    activities: [{ name: `Spot ${day.day}`, minutes: 60, travelFromPreviousMinutes: 20 }]
                }))
            }
        }
        if (request.system.includes('day-by-day descriptions')) {
            return { days: payload.days.map(day => ({ day: day.day, description: `Day ${day.day} for the family.` })) }
        }
        throw new Error('unexpected request')
    }
    return { ask, asked }
}

describe('a package from the guest’s trip details', () => {
    test('the nights come from the dates', () => {
        expect(nightsBetween('2026-12-10', '2026-12-15')).toBe(5)
        expect(nightsBetween('2026-12-10', '')).toBeNull()
        expect(nightsBetween('2026-12-15', '2026-12-10')).toBeNull()
    })

    test('the filled-in details are the planner’s form', () => {
        const form = requirementsFromTrip(TRIP)
        expect(form).toMatchObject({
            origin: 'Delhi',
            finalDestination: 'Delhi',
            region: '',
            totalNights: 5,
            startDate: '2026-12-10',
            travellers: { adults: 4, children: 1 },
            transport: { mode: 'Private cab', vehicle: 'Innova Crysta' },
            hotelPreference: 'Deluxe'
        })
    })

    test('the notes carry the trip, its length, the guest’s wishes and the agent’s', () => {
        const text = notesFromTrip({
            values: TRIP,
            region: 'Himachal',
            enquiry: 'Need Manali trip',
            extra: 'Add Solang'
        })
        expect(text).toContain('The agency\'s trip is named "Himachal"')
        expect(text).toContain('5 nights.')
        expect(text).toContain('Our cab picks the guest up at Delhi.')
        expect(text).toContain('Our cab drops the guest at Delhi.')
        expect(text).toContain("Agent's notes: Add Solang")
        expect(text).toContain("Guest's notes: Manali, wants snow, no trekking")
        expect(text).toContain('Enquiry: Need Manali trip')
    })

    test('plans the trip and returns days the server can save, in order, with a name', async () => {
        const { ask } = fakeModel()
        const trip = await planFromTrip({ values: TRIP, region: 'Himachal', enquiry: '', extra: '', ask })
        expect(trip.status).toBe('ready')
        expect(trip.requirements.origin).toBe('Delhi')
        const days = daysFromPlan(trip)
        // ? 5 nights: 6 days, the first a drive to Manali, the last the drive home
        expect(days).toHaveLength(6)
        expect(days[0]).toMatchObject({ entryType: 'TransitStay', place: 'Manali' })
        expect(days[5]).toMatchObject({ entryType: 'Transit', place: '' })
        expect(days.every(day => day.title && day.description)).toBe(true)
        // ? titles say what the day is about: never the town, a route, "Local Sightseeing" or a number, and no two alike
        expect(days.filter(day => /Manali|Delhi|Local Sightseeing|\d/.test(day.title))).toEqual([])
        expect(new Set(days.map(day => day.title)).size).toBe(days.length)
        expect(days[0].title).toBe('Scenic Drive & Check-in')
        expect(packageNameFor(trip)).toBe('Manali 6D/5N')
    })
})

describe('hotels and photos for the package’s places', () => {
    const DAYS = [
        { title: 'Delhi to Shimla', place: 'Shimla' },
        { title: 'Shimla Local Sightseeing', place: 'shimla' },
        { title: 'Shimla to Manali', place: 'Manali' },
        { title: 'Manali Local Sightseeing', place: 'Manali' },
        { title: 'Manali Local Sightseeing 2', place: 'Manali' },
        { title: 'Manali to Delhi Return', place: '' }
    ]

    test('the places of the nights, each once, in order', () => {
        expect(stayPlaces(DAYS)).toEqual(['Shimla', 'Manali'])
    })

    test('one request asks for every place’s hotels', () => {
        const request = buildHotelsRequest({ places: ['Shimla', 'Manali'], region: 'Himachal' })
        expect(JSON.parse(request.messages[0].content)).toEqual({ trip: 'Himachal', places: ['Shimla', 'Manali'] })
        expect(request.system).toContain('delux_hotel')
    })

    test('keeps hotels for the places asked about only, and only the categories filled', () => {
        const raw = {
            places: [
                { name: 'shimla ', delux_hotel: 'Hotel A |  Hotel B', luxury_hotel: '', premium_hotel: 42 },
                { name: 'Goa', delux_hotel: 'Beach Inn' },
                { name: 'Manali', delux_hotel: '' }
            ]
        }
        expect(readHotels(raw, ['Shimla', 'Manali'])).toEqual({ Shimla: { delux_hotel: 'Hotel A | Hotel B' } })
        expect(readHotels({}, ['Shimla'])).toEqual({})
    })

    test('each day shows its place, days at one place take its photos in turn, the drive home the last place', () => {
        const photos = { Shimla: ['s1'], Manali: ['m1', 'm2'] }
        expect(withPhotos(DAYS, photos).map(day => day.image)).toEqual(['s1', 's1', 'm1', 'm2', 'm1', 'm2'])
        expect(withPhotos(DAYS, {}).every(day => day.image === '')).toBe(true)
    })
})

describe('the route rests on places someone wrote, never on a guess', () => {
    const values = { leadRemarks: 'Wants snow' }
    const stay = name => ({ name, nights: 2 })

    test('places named in the notes, the enquiry, the agent’s box or the trip’s name are planned', () => {
        expect(
            ungroundedPlaces({
                extracted: { destinations: [stay('Shimla'), stay('Manali')] },
                values: { leadRemarks: 'shimla and MANALI please' }
            })
        ).toBeNull()
        expect(
            ungroundedPlaces({ extracted: { destinations: [stay('Udaipur')] }, values, enquiry: 'Udaipur 3N' })
        ).toBeNull()
        expect(ungroundedPlaces({ extracted: { destinations: [stay('Goa')] }, values, extra: 'goa' })).toBeNull()
        expect(
            ungroundedPlaces({ extracted: { destinations: [stay('Manali')] }, values, region: 'Manali Volvo Special' })
        ).toBeNull()
    })

    test('a place nobody wrote is asked for, not planned (“Diwali Getaways 2026” names no place)', () => {
        const question = ungroundedPlaces({
            extracted: { destinations: [stay('Jaipur'), stay('Udaipur')] },
            values,
            region: 'Diwali Getaways 2026'
        })
        expect(question.id).toBe('destinations')
        expect(question.text).toContain('The AI suggested Jaipur, Udaipur')
        expect(question.text).toContain('Add the places the guest wants above')
    })

    test('a region the guest or the trip names gets the AI’s route; one nobody named does not', () => {
        const suggested = [stay('Shimla'), stay('Manali')]
        expect(
            ungroundedPlaces({
                extracted: { destinations: [], region: 'Himachal', suggestedDestinations: suggested },
                values,
                region: 'Himachal'
            })
        ).toBeNull()
        expect(
            ungroundedPlaces({
                extracted: { destinations: [], region: 'Himachal', suggestedDestinations: suggested },
                values: { leadRemarks: 'a himachal trip' },
                region: 'Diwali Getaways 2026'
            })
        ).toBeNull()
        const question = ungroundedPlaces({
            extracted: { destinations: [], region: 'Rajasthan', suggestedDestinations: [stay('Jaipur')] },
            values,
            region: 'Winter Himalaya Early Bird'
        })
        expect(question.text).toContain('The AI suggested Jaipur')
        expect(ungroundedPlaces({ extracted: { destinations: [] }, values }).text).toContain('don’t name any places')
    })

    test('when nobody named the places, it asks before any day is planned', async () => {
        const asked = []
        const ask = async request => {
            asked.push(request.system)
            return {
                destinations: [
                    { name: 'Jaipur', nights: 2 },
                    { name: 'Udaipur', nights: 2 }
                ]
            }
        }
        const trip = await planFromTrip({
            values: { pickupDate: '2027-01-13', dropDate: '2027-01-17', pickupLocation: 'Delhi' },
            region: 'Diwali Getaways 2026',
            enquiry: '',
            extra: '',
            ask
        })
        expect(trip.status).toBe('needs-input')
        expect(trip.questions[0].text).toContain('Jaipur, Udaipur')
        // ? only the reading step ran: no route, days or text were asked for
        expect(asked).toHaveLength(1)
    })
})

describe('the guest’s own places are the route', () => {
    test('nights as given; a place without nights shares what the dates leave, at least one night', () => {
        expect(
            routeFromPlaces([
                { name: 'Shimla', nights: 2 },
                { name: 'Manali', nights: 3 }
            ])
        ).toEqual([
            { name: 'Shimla', nights: 2 },
            { name: 'Manali', nights: 3 }
        ])
        expect(routeFromPlaces([{ name: 'Shimla', nights: 2 }, { name: 'Manali' }, { name: 'Kasol' }], 7)).toEqual([
            { name: 'Shimla', nights: 2 },
            { name: 'Manali', nights: 3 },
            { name: 'Kasol', nights: 2 }
        ])
        expect(routeFromPlaces([{ name: 'Shimla', nights: 5 }, { name: 'Manali' }], 4)).toEqual([
            { name: 'Shimla', nights: 5 },
            { name: 'Manali', nights: 1 }
        ])
        // ? nights unknown and no dates: the planner reads them from the places as written
        expect(routeFromPlaces([{ name: 'Shimla' }])).toEqual([])
        expect(routeFromPlaces([])).toEqual([])
    })

    test('with places on the lead, a trip named "Diwali Getaways 2026" is planned along them, without asking', async () => {
        const { ask } = fakeModel()
        const trip = await planFromTrip({
            values: { ...TRIP, leadRemarks: '' },
            region: 'Diwali Getaways 2026',
            enquiry: '',
            extra: '',
            places: [{ name: 'Manali', nights: 5 }],
            ask
        })
        expect(trip.status).toBe('ready')
        expect(trip.requirements.destinations).toEqual([expect.objectContaining({ name: 'Manali', nights: 5 })])
    })

    test('the notes name the places first, in order', () => {
        const text = notesFromTrip({ values: {}, places: [{ name: 'Shimla', nights: 2 }, { name: 'Manali' }] })
        expect(text.split('\n')[0]).toBe('Places the guest wants, in this order: Shimla 2 nights, Manali.')
    })
})

describe('a Volvo to a meeting point, then the cab', () => {
    const trip = {
        adults: '4',
        pickupDate: '2026-11-28',
        dropDate: '2026-12-03',
        pickupLocation: 'Delhi',
        dropLocation: 'Delhi',
        arriveBy: 'Volvo',
        arrivePoint: 'Palampur',
        arriveOvernight: 'yes',
        leaveBy: 'Volvo',
        leavePoint: 'Palampur',
        leaveOvernight: 'yes'
    }
    const cabDays = [
        { title: 'Palampur to Bir Billing', description: 'Drive to Bir.', place: 'Bir Billing', entryType: 'Stay' },
        {
            title: 'Bir Billing Local Sightseeing',
            description: 'Paragliding.',
            place: 'Bir Billing',
            entryType: 'Stay'
        },
        { title: 'Bir Billing to Palampur', description: 'Drive to Palampur.', place: '', entryType: 'Transit' }
    ]

    test('the cab starts where the Volvo ends and ends where it is boarded', () => {
        const form = requirementsFromTrip(trip, [{ name: 'Bir Billing', nights: 2 }])
        expect(form.origin).toBe('Palampur')
        expect(form.finalDestination).toBe('Palampur')
    })

    test('with no meeting point the cab starts at the first place and ends at the last, never at the home city', () => {
        const form = requirementsFromTrip({ ...trip, arrivePoint: '', leavePoint: '' }, [
            { name: 'Bir Billing', nights: 2 }
        ])
        expect(form.origin).toBe('Bir Billing')
        expect(form.finalDestination).toBe('Bir Billing')
    })

    test('a guest who comes and goes by cab ignores a stale meeting point', () => {
        const form = requirementsFromTrip({ ...trip, arriveBy: '', leaveBy: '' }, [{ name: 'Bir Billing', nights: 2 }])
        expect(form.origin).toBe('Delhi')
        expect(form.finalDestination).toBe('Delhi')
    })

    test('a night on the bus moves the plan, and the hotel nights, a day on', () => {
        const form = requirementsFromTrip(trip, [{ name: 'Bir Billing', nights: null }])
        expect(form.startDate).toBe('2026-11-29')
        // 5 nights between the dates, one of them on the Volvo
        expect(form.totalNights).toBe(4)
        const byDay = requirementsFromTrip({ ...trip, arriveOvernight: '' }, [{ name: 'Bir Billing', nights: null }])
        expect(byDay.startDate).toBe('2026-11-28')
        expect(byDay.totalNights).toBe(5)
    })

    test('the planner is told how the guest travels, overnight and where the cab meets them', () => {
        const notes = notesFromTrip({ values: trip })
        expect(notes).toContain(
            'Arrives by Volvo from Delhi (an overnight journey), landing at Palampur. The trip starts there: no drive from Delhi.'
        )
        expect(notes).toContain(
            'Leaves by Volvo from Palampur to Delhi (an overnight journey). The trip ends there: no drive to Delhi.'
        )
    })

    test('an overnight arrival is a day of its own with no hotel, and the cab days follow', () => {
        const days = withJourneyDays(cabDays, journeyFromTrip(trip))
        expect(days[0]).toMatchObject({ title: 'Overnight Volvo Journey', place: '', entryType: 'Transit' })
        expect(days[0].description).toContain('from Delhi')
        expect(days[0].description).toContain('The night is spent on board.')
        expect(days[0].description).toContain('Our cab meets you at Palampur.')
        expect(days[1].title).toBe('Palampur to Bir Billing')
    })

    test('an overnight departure adds the boarding to the last day and a day to arrive', () => {
        const days = withJourneyDays(cabDays, journeyFromTrip(trip))
        const last = days[days.length - 2]
        expect(last.description).toContain(
            'In the evening, our cab drops you at Palampur to board the overnight Volvo to Delhi.'
        )
        expect(days[days.length - 1]).toMatchObject({
            title: 'Morning Arrival & Farewell',
            place: '',
            entryType: 'Transit'
        })
        expect(days[days.length - 1].description).toContain('Arrive in Delhi early in the morning')
        expect(days).toHaveLength(cabDays.length + 2)
    })

    test('a Volvo by day is said on the first and last day, with no extra day', () => {
        const days = withJourneyDays(cabDays, journeyFromTrip({ ...trip, arriveOvernight: '', leaveOvernight: '' }))
        expect(days).toHaveLength(cabDays.length)
        expect(days[0].description).toMatch(/^Volvo from Delhi to Palampur\. Our cab meets you at Palampur\./)
        expect(days[days.length - 1].description).toContain('Our cab drops you at Palampur for your Volvo to Delhi.')
    })

    test('a guest who comes and goes by cab keeps the days as they were', () => {
        expect(withJourneyDays(cabDays, journeyFromTrip({ ...trip, arriveBy: '', leaveBy: '' }))).toEqual(cabDays)
    })

    test('the package name counts the day on the bus', () => {
        const planned = {
            requirements: {
                destinations: [
                    { name: 'Bir Billing', nights: 3 },
                    { name: 'Shoja', nights: 2 }
                ]
            }
        }
        expect(packageNameFor(planned)).toBe('Bir Billing - Shoja 6D/5N')
        expect(packageNameFor(planned, 2)).toBe('Bir Billing - Shoja 8D/7N')
    })
})

describe('a guest who flies in and out', () => {
    // ? Delhi → Goa by flight, 6 nights in Goa, flight home to Delhi
    const flying = {
        adults: '4',
        pickupDate: '2026-12-12',
        dropDate: '2026-12-18',
        pickupLocation: 'Delhi',
        arriveBy: 'Flight',
        leaveBy: 'Flight',
        taxiType: 'Sedan'
    }
    const GOA = [{ name: 'Goa', nights: 6 }]

    test('the cab meets the guest where the flight lands, never in the city they flew from', () => {
        expect(requirementsFromTrip(flying, GOA)).toMatchObject({ origin: 'Goa', finalDestination: 'Goa' })
        expect(requirementsFromTrip({ ...flying, arrivePoint: 'Goa airport' }, GOA).origin).toBe('Goa airport')
        // ? a ticket home with nowhere to go returns where the guest came from
        expect(journeyFromTrip(flying).leave).toMatchObject({ mode: 'Flight', from: '', to: 'Delhi', overnight: false })
    })

    test('a flight is never overnight, whatever an older trip’s box says', () => {
        const stale = { ...flying, arriveOvernight: 'yes', leaveOvernight: 'yes' }
        expect(requirementsFromTrip(stale, GOA)).toMatchObject({ startDate: '2026-12-12', totalNights: 6 })
        const journey = journeyFromTrip(stale)
        expect([journey.arrive.overnight, journey.leave.overnight]).toEqual([false, false])
        const days = withJourneyDays(
            [
                {
                    title: 'Arrival & a Relaxed Beach Evening',
                    description: 'Check in.',
                    place: 'Goa',
                    entryType: 'Stay'
                },
                { title: 'Last Breakfast & Fond Farewell', description: 'Check out.', place: '', entryType: 'Transit' }
            ],
            journey
        )
        expect(days).toHaveLength(2)
        expect(days[0].description).toBe('Flight from Delhi to Goa. Our cab meets you at the airport. Check in.')
        expect(days[1].description).toBe('Check out. Our cab drops you at the airport for your flight to Delhi.')
    })

    test('the cab is said once, when the day’s own text already has it', () => {
        // ? lead 111: the model's day 1 and day 7 both had the cab already
        const days = withJourneyDays(
            [
                {
                    title: 'Arrival & a Relaxed Sunset Evening',
                    description:
                        'Welcome to Goa! Upon your arrival at Goa Airport, meet your private cab driver and drive to your hotel.',
                    place: 'Goa',
                    entryType: 'Stay'
                },
                {
                    title: 'Leisurely Breakfast & Fond Farewell',
                    description:
                        'Enjoy a leisurely morning. At the designated time, your private cab will pick you up for your transfer to Goa Airport. Safe travels!',
                    place: 'Goa',
                    entryType: 'Stay'
                }
            ],
            journeyFromTrip({ ...flying, arrivePoint: 'Goa Airport' })
        )
        expect(days[0].description).toBe(
            'Flight from Delhi to Goa Airport. Welcome to Goa! Upon your arrival at Goa Airport, meet your private cab driver and drive to your hotel.'
        )
        expect(days[1].description).toBe(
            'Your flight to Delhi leaves today. Enjoy a leisurely morning. At the designated time, your private cab will pick you up for your transfer to Goa Airport. Safe travels!'
        )
        expect(days.map(day => day.description).join(' ')).not.toMatch(/Our cab/)
    })

    test('what counts as the day already having the cab', () => {
        ;[
            'Meet your driver at arrivals.',
            'Our representative greets you at the airport.',
            'You will be picked up from the station.',
            'Later, transfer to Dabolim airport for your flight.',
            'Our cab drops you at the bus stand.',
            'Afterwards, we will arrange a timely drop-off for you.',
            'Your airport transfer leaves at noon.',
            // ? lead 111's later runs
            'Upon arrival at Goa Airport, board your private cab for a comfortable drive.',
            'Afterward, enjoy a smooth transfer to your departure point for your onward journey.',
            'Transfer to your hotel and check in.'
        ].forEach(text => expect(talksOfTheCab(text)).toBe(true))
        ;[
            'Check in and relax.',
            'Drive along the coast to the old fort.',
            'Meet the locals at the market.',
            'Pick up some Goan cashew nuts at the market before leaving.',
            'Upon arrival at Goa Airport, check in at your hotel.'
        ].forEach(text => expect(talksOfTheCab(text)).toBe(false))
    })

    test('the planner is told the trip starts where the flight lands', () => {
        const notes = notesFromTrip({ values: flying, places: GOA })
        expect(notes).toContain(
            'Arrives by flight from Delhi, landing at Goa. The trip starts there: no drive from Delhi.'
        )
        expect(notes).toContain('Leaves by flight from Goa to Delhi. The trip ends there: no drive to Delhi.')
    })

    test('places typed the wrong way round are put right (Flying from "goa airport", Lands at "delhi")', () => {
        const typed = {
            ...flying,
            pickupLocation: 'goa airport',
            arrivePoint: 'delhi',
            arriveOvernight: 'yes',
            leavePoint: 'goa',
            dropLocation: 'goa airport'
        }
        const fixed = ticketTrip(typed, GOA)
        expect(fixed).toMatchObject({ pickupLocation: 'delhi', arrivePoint: 'goa airport', dropLocation: '' })
        expect(requirementsFromTrip(fixed, GOA)).toMatchObject({ origin: 'Goa Airport', finalDestination: 'Goa' })
        expect(journeyFromTrip(fixed)).toMatchObject({
            arrive: { from: 'Delhi', to: 'Goa Airport', overnight: false },
            leave: { from: 'Goa', to: 'Delhi', overnight: false }
        })
    })

    test('the plan has no drive from Delhi and no trip back to it: a Goa arrival, Goa days and a Goa departure', async () => {
        const legs = []
        const ask = async request => {
            const payload = JSON.parse(request.messages[0].content)
            if (request.system.includes('structured requirements')) return { origin: 'Delhi', destinations: [] }
            if (request.system.includes('route and destination-logistics')) {
                legs.push(...payload.legs)
                return { legs: payload.legs.map(leg => ({ id: leg.id, durationHours: [1, 1.5] })), clusters: [] }
            }
            if (request.system.includes('senior destination expert')) return { days: [] }
            if (request.system.includes('day-by-day descriptions')) return { days: [] }
            throw new Error('unexpected request')
        }
        const trip = await planFromTrip({ values: flying, region: '', enquiry: '', extra: '', ask, places: GOA })
        expect(trip.status).toBe('ready')
        expect(trip.requirements.origin).toBe('Goa')
        expect(legs.filter(leg => /Delhi/.test(`${leg.from} ${leg.to}`))).toEqual([])
        const days = withJourneyDays(daysFromPlan(trip), journeyFromTrip(ticketTrip(flying, GOA)))
        expect(days).toHaveLength(7)
        expect(days[0]).toMatchObject({ entryType: 'Stay', place: 'Goa' })
        expect(days[6]).toMatchObject({ entryType: 'Transit', place: '' })
        expect(days.filter(day => /Goa|Delhi|Local Sightseeing|\d/.test(day.title))).toEqual([])
        expect(new Set(days.map(day => day.title)).size).toBe(7)
    })
})
