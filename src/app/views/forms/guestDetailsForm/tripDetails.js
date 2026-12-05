/**
 * TRIP DETAILS — what the agent records about the guest's trip once a lead is verified.
 *
 * Only two things are needed to build a quote: how many adults, and when the trip starts. Everything else
 * sharpens it and can be added whenever the guest says it, so none of it blocks the agent.
 */

import { normalizeText } from '../packages/tripEngine/requirements'

// ? the value is what is saved and priced; the label says the star level a guest asks for ("3 star" is Deluxe —
// ? the enquiry reader reads it the same way, leads/enquiryReader.js)
export const HOTEL_CATEGORIES = [
    { value: 'Deluxe', label: 'Deluxe (3 star)' },
    { value: 'Super Deluxe', label: 'Super Deluxe (4 star)' },
    { value: 'Luxury', label: 'Luxury (5 star)' },
    { value: 'Premium', label: 'Premium' }
]

export const MEAL_PLANS = [
    { value: 'EP', label: 'Room only' },
    { value: 'CP', label: 'Breakfast' },
    { value: 'MAP', label: 'Breakfast & dinner' },
    { value: 'AP', label: 'All meals' }
]

export const TRIP_TYPES = [
    { value: 'Honeymoon', label: 'Honeymoon' },
    { value: 'Family', label: 'Family' },
    { value: 'Friends', label: 'Friends' },
    { value: 'Corporate', label: 'Corporate' },
    { value: 'Solo', label: 'Solo' }
]

// ? the agency's vehicles, in the order it books them; 'None' when the guest needs no vehicle
export const VEHICLE_NAMES = [
    'Alto',
    'Sedan',
    'SUV (6 seater)',
    'SUV (7 seater)',
    'Innova Crysta',
    'Ertiga',
    'Tempo Traveller',
    'Tempo Traveller 12 seater',
    'Tempo Traveller 17 seater',
    'Tempo Traveller 22 seater',
    'Tempo Traveller 26 seater',
    'Tempo Traveller 32 seater',
    'Volvo',
    'Volvo + Alto',
    'Volvo + SUV',
    'Volvo + Sedan'
]

export const VEHICLES = [
    ...VEHICLE_NAMES.map(name => ({ value: name, label: name })),
    { value: 'None', label: 'No vehicle' }
]

// ? how the guest reaches the first place and leaves the last. Nothing chosen is the cab; a Volvo, train or flight is priced as
// ? a ticket for each person and the cab starts at the first place; "Self" means the guest arranges it and no ticket is priced
export const TRAVEL_WAYS = [
    { value: '', label: 'Cab' },
    { value: 'Volvo', label: 'Volvo' },
    { value: 'Train', label: 'Train' },
    { value: 'Flight', label: 'Flight' },
    { value: 'Self', label: 'Guest arranges' }
]

export const LEAD_QUALITY = [
    { value: 'Hot', label: 'Hot' },
    { value: 'Warm', label: 'Warm' },
    { value: 'Cold', label: 'Cold' }
]

export const CONTACT_STATUS = [
    { value: 'New', label: 'New' },
    { value: 'InProgress', label: 'In progress' },
    { value: 'Closed', label: 'Closed' }
]

const COUNT_FIELDS = ['adults', 'children', 'rooms', 'extraBedding']
const DATE_FIELDS = ['pickupDate', 'dropDate']
const TEXT_FIELDS = [
    'packageType',
    'foodPlan',
    'pickupLocation',
    'arriveBy',
    'arrivePoint',
    'leaveBy',
    'leavePoint',
    'dropLocation',
    'tourType',
    'taxiType',
    'originState',
    'contactQuality',
    'contactStatus',
    'leadRemarks'
]
// ? yes or nothing: held in the form as 'yes' or '', sent as true or null
const FLAG_FIELDS = ['arriveOvernight', 'leaveOvernight']

// ? a Volvo, train or flight is a ticket: the guest meets the cab where it ends and leaves the cab where it starts
export const TICKET_WAYS = ['Volvo', 'Train', 'Flight']
export const isTicketWay = value => TICKET_WAYS.includes(String(value || ''))

const PLACE_FIELDS = ['pickupLocation', 'arrivePoint', 'leavePoint', 'dropLocation']

// ? a place typed all in small letters ("goa airport") is written as a name ("Goa Airport"); one with capitals is left alone
export const placeName = value => {
    const text = String(value ?? '')
        .trim()
        .replace(/\s+/g, ' ')
    return text && text === text.toLowerCase()
        ? text.replace(/(^|[\s(/-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase())
        : text
}

// ? a flight lands the same day: only a Volvo or a train has a night on board
export const canRunOvernight = value => isTicketWay(value) && String(value) !== 'Flight'

/**
 * HOW THE GUEST GETS THERE AND BACK, as the form asks it: each way of travel names its two places the way the ticket reads
 * ("Flying from Delhi", "Lands at Goa airport"), so nobody has to work out which field is which. What is stored is unchanged:
 *   arriving — `pickupLocation` where the guest sets off (or the cab picks them up), `arrivePoint` where the ticket ends
 *   leaving  — `leavePoint` where the ticket starts (the cab drops them there), `dropLocation` where it ends (or the cab drops them)
 */
const ARRIVE_WORDS = {
    '': { from: 'Cab picks up at', fromHint: 'e.g. Chandigarh airport, or the guest’s hotel in Delhi' },
    Flight: { from: 'Flying from', fromHint: 'e.g. Delhi', to: 'Lands at', toHint: 'e.g. Goa airport' },
    Train: { from: 'Train from', fromHint: 'e.g. Delhi', to: 'Gets off at', toHint: 'e.g. Jammu Tawi' },
    Volvo: { from: 'Volvo from', fromHint: 'e.g. Delhi', to: 'Gets off at', toHint: 'e.g. Palampur' },
    Self: { from: 'Cab meets the guest at', fromHint: 'Empty: at the first place' }
}
const LEAVE_WORDS = {
    '': { to: 'Cab drops at', toHint: 'e.g. Delhi airport' },
    Flight: { from: 'Flies out from', fromHint: 'e.g. Goa airport', to: 'Flying to', toHint: 'e.g. Delhi' },
    Train: { from: 'Train from', fromHint: 'e.g. Jammu Tawi', to: 'Going to', toHint: 'e.g. Delhi' },
    Volvo: { from: 'Volvo from', fromHint: 'e.g. Palampur', to: 'Going to', toHint: 'e.g. Delhi' },
    Self: { to: 'Cab leaves the guest at', toHint: 'Empty: at the last place' }
}

/** @description the labels of the arriving fields for a way of travel: `to` only for a ticket */
export const arriveWords = way => ARRIVE_WORDS[String(way || '')] || ARRIVE_WORDS['']
/** @description the labels of the leaving fields for a way of travel: `from` only for a ticket */
export const leaveWords = way => LEAVE_WORDS[String(way || '')] || LEAVE_WORDS['']

const said = value => String(value ?? '').trim()

/**
 * @description the arrival in one line, to check at a glance: "Flight Delhi → Goa airport. Our cab meets the guest at Goa
 *              airport." '' when there is nothing to say yet
 * @param {string} firstPlace the trip's first place, where a ticket with no landing place ends
 */
export const arrivalLine = (values = {}, firstPlace = '') => {
    if (!isTicketWay(values.arriveBy)) return ''
    const lands = said(values.arrivePoint) || said(firstPlace)
    if (!lands) return ''
    const from = said(values.pickupLocation)
    const night = canRunOvernight(values.arriveBy) && values.arriveOvernight === 'yes' ? ', overnight' : ''
    return `${values.arriveBy} ${from ? `${from} → ` : 'to '}${lands}${night}. Our cab meets the guest at ${lands}.`
}

/**
 * @description the way home in one line: "Our cab drops the guest at Goa airport. Flight Goa airport → Delhi." A ticket with
 *              no place to go to returns to where the guest came from.
 * @param {string} lastPlace the trip's last place, where a ticket with no boarding place starts
 */
export const departureLine = (values = {}, lastPlace = '') => {
    if (!isTicketWay(values.leaveBy)) return ''
    const boards = said(values.leavePoint) || said(lastPlace)
    if (!boards) return ''
    const to = said(values.dropLocation) || said(values.pickupLocation)
    const night = canRunOvernight(values.leaveBy) && values.leaveOvernight === 'yes' ? ', overnight' : ''
    return `Our cab drops the guest at ${boards}. ${values.leaveBy} ${boards}${to ? ` → ${to}` : ''}${night}.`
}

const filled = value => value !== null && value !== undefined && String(value).trim() !== ''

// ? "goa airport" names Goa: the place, as a whole word, inside what was typed
const namesPlace = (typed, place) => {
    const key = normalizeText(place)
    return Boolean(key) && ` ${normalizeText(typed)} `.includes(` ${key} `)
}

/**
 * @description the two places of a ticket typed the wrong way round. A guest does not fly FROM the trip's own first place to
 *              somewhere else ("Flying from: goa airport, Lands at: delhi" for a Goa trip), nor home TO its last place. Returns
 *              which way looks swapped, { arrive, leave }, and `goesNowhere`: a ticket home that both starts and ends at the last
 *              place ("Flies out from: goa, Flying to: goa airport").
 */
export const swappedTicketPlaces = (values = {}, { first = '', last = '' } = {}) => {
    const leaving = isTicketWay(values.leaveBy) && namesPlace(values.dropLocation, last)
    const leave = leaving && filled(values.leavePoint) && !namesPlace(values.leavePoint, last)
    return {
        arrive:
            isTicketWay(values.arriveBy) &&
            filled(values.arrivePoint) &&
            namesPlace(values.pickupLocation, first) &&
            !namesPlace(values.arrivePoint, first),
        leave,
        goesNowhere: leaving && !leave
    }
}

/**
 * @description the trip with the ticket places put the right way round (see swappedTicketPlaces), and a ticket home that
 *              "goes to" the last place itself treated as going back where the guest came from: what the planner reads
 */
export const tripWithTicketsFixed = (values = {}, ends = {}) => {
    const swapped = swappedTicketPlaces(values, ends)
    const fixed = { ...values }
    if (swapped.arrive) Object.assign(fixed, { pickupLocation: values.arrivePoint, arrivePoint: values.pickupLocation })
    if (swapped.leave) Object.assign(fixed, { leavePoint: values.dropLocation, dropLocation: values.leavePoint })
    if (swapped.goesNowhere) fixed.dropLocation = ''
    return fixed
}

// ? behind "More details": useful for operations, rarely known on the first call. How the guest gets there and back is a
//   section of its own, always shown.
export const MORE_DETAIL_FIELDS = [
    'tourType',
    'taxiType',
    'extraBedding',
    'originState',
    'contactQuality',
    'contactStatus',
    'leadRemarks'
]

export const emptyTripDetails = () =>
    Object.fromEntries([...COUNT_FIELDS, ...DATE_FIELDS, ...TEXT_FIELDS, ...FLAG_FIELDS].map(field => [field, '']))

export const hasMoreDetails = values => MORE_DETAIL_FIELDS.some(field => filled(values[field]))

/**
 * @description the usual room count for a party: two adults to a room
 */
export const suggestedRooms = adults => {
    const count = Number(adults)
    return Number.isInteger(count) && count >= 1 ? String(Math.ceil(count / 2)) : ''
}

const toDateInput = value => {
    if (!filled(value)) return ''
    const text = String(value).trim()
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
    const parsed = new Date(text)
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10)
}

/**
 * @description a saved guest-detail record as form values (every value a string, dates as YYYY-MM-DD)
 */
export const fromGuestDetail = (row = {}) => {
    const values = emptyTripDetails()
    COUNT_FIELDS.forEach(field => {
        values[field] = filled(row[field]) ? String(row[field]) : ''
    })
    DATE_FIELDS.forEach(field => {
        values[field] = toDateInput(row[field])
    })
    TEXT_FIELDS.forEach(field => {
        values[field] = filled(row[field]) ? String(row[field]) : ''
    })
    FLAG_FIELDS.forEach(field => {
        values[field] = row[field] === true || row[field] === 'true' || row[field] === 1 ? 'yes' : ''
    })
    return values
}

const countError = (value, { min = 0, label, one = '' }) => {
    if (!filled(value)) return ''
    const count = Number(value)
    if (!Number.isInteger(count)) return `${label} must be a whole number`
    if (count < min) return min === 1 ? `At least 1 ${one}` : `${label} can’t be negative`
    if (count > 99) return `${label} looks too high`
    return ''
}

/**
 * @description formik errors: adults and the start date are required; everything else only has to make sense
 */
export const validateTripDetails = values => {
    const errors = {}
    if (!filled(values.adults)) errors.adults = 'How many adults?'
    const checks = [
        ['adults', { min: 1, label: 'Adults', one: 'adult' }],
        ['children', { label: 'Children' }],
        ['rooms', { min: 1, label: 'Rooms', one: 'room' }],
        ['extraBedding', { label: 'Extra beds' }]
    ]
    checks.forEach(([field, rule]) => {
        const message = errors[field] || countError(values[field], rule)
        if (message) errors[field] = message
    })
    if (!filled(values.pickupDate)) errors.pickupDate = 'When does the trip start?'
    if (filled(values.pickupDate) && filled(values.dropDate) && values.dropDate < values.pickupDate) {
        errors.dropDate = 'The trip can’t end before it starts'
    }
    return errors
}

/**
 * @description form values as the guest-detail API takes them: numbers, midnight-UTC dates, and null for
 *              anything left empty
 */
export const toGuestPayload = (values, leadId) => {
    const payload = { leadId }
    COUNT_FIELDS.forEach(field => {
        payload[field] = filled(values[field]) ? Number(values[field]) : null
    })
    DATE_FIELDS.forEach(field => {
        payload[field] = filled(values[field]) ? `${String(values[field]).slice(0, 10)}T00:00:00.000Z` : null
    })
    TEXT_FIELDS.forEach(field => {
        payload[field] = filled(values[field]) ? String(values[field]).trim() : null
    })
    // ? places are saved as names ("delhi" → "Delhi"): the prices, tickets and the guest's quote show them as typed
    PLACE_FIELDS.forEach(field => {
        payload[field] = filled(values[field]) ? placeName(values[field]) : null
    })
    // ? a night on board only on a Volvo or a train: a flight keeps no stale box
    payload.arriveOvernight = values.arriveOvernight === 'yes' && canRunOvernight(values.arriveBy) ? true : null
    payload.leaveOvernight = values.leaveOvernight === 'yes' && canRunOvernight(values.leaveBy) ? true : null
    return payload
}

const shortDate = value =>
    new Date(`${value}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/**
 * @description one line for the top of the itinerary step, e.g. "2 adults, 1 child · 5 Oct – 10 Oct · Breakfast"
 */
export const tripSummary = values => {
    const people = [
        filled(values.adults) ? `${values.adults} adult${Number(values.adults) === 1 ? '' : 's'}` : '',
        Number(values.children) > 0 ? `${values.children} child${Number(values.children) === 1 ? '' : 'ren'}` : ''
    ]
        .filter(Boolean)
        .join(', ')
    let dates = ''
    if (filled(values.pickupDate)) {
        dates = filled(values.dropDate)
            ? `${shortDate(values.pickupDate)} – ${shortDate(values.dropDate)}`
            : `from ${shortDate(values.pickupDate)}`
    }
    const meals = MEAL_PLANS.find(plan => plan.value === values.foodPlan)?.label || ''
    const hotels = HOTEL_CATEGORIES.find(item => item.value === values.packageType)?.label || values.packageType
    return [people, dates, hotels, meals].filter(Boolean).join(' · ')
}
