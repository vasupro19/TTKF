/**
 * FLIGHTS & TRAINS ON A QUOTE — small, pure helpers for the quote's tickets card and its editor.
 *
 * Each ticket is included in the package price, priced separately (the guest sees its fare and a "with flights" price), or the
 * guest's own ticket (shown so the cab meets them, never priced). The server checks and stores them
 * (TTKB Helpers/quoteTickets.helper.js); these only shape what the agent types and reads.
 */

export const MODES = [
    { value: 'Flight', label: 'Flight' },
    { value: 'Train', label: 'Train' },
    { value: 'Volvo', label: 'Volvo' },
    { value: 'Bus', label: 'Bus' },
    { value: 'Ferry', label: 'Ferry' }
]

export const FARE_TYPES = [
    {
        value: 'separate',
        label: 'Priced separately',
        hint: 'The guest sees the fare and a “with flights” price under each category.'
    },
    {
        value: 'included',
        label: 'Included in package',
        hint: 'Already in the package price. The guest sees it marked “Included”.'
    },
    {
        value: 'own',
        label: 'Guest’s own ticket',
        hint: 'The guest books it. Shown so the cab meets them; never priced.'
    }
]

export const fareTypeLabel = value => FARE_TYPES.find(type => type.value === value)?.label || ''

// ? the usual classes, offered as suggestions; anything else can be typed
export const CLASSES = {
    Flight: ['Economy', 'Premium Economy', 'Business'],
    Train: ['SL', '3E', '3AC', '2AC', '1AC', 'CC', 'EC'],
    Volvo: ['Semi-sleeper', 'Sleeper', 'Seater'],
    Bus: ['Semi-sleeper', 'Sleeper', 'Seater'],
    Ferry: ['Premium', 'Deluxe', 'Royal']
}

export const CARRIER_LABEL = {
    Flight: 'Airline',
    Train: 'Train name',
    Volvo: 'Operator',
    Bus: 'Operator',
    Ferry: 'Operator'
}
export const NUMBER_LABEL = {
    Flight: 'Flight no.',
    Train: 'Train no.',
    Volvo: 'Bus no.',
    Bus: 'Bus no.',
    Ferry: 'Vessel'
}

// ? a flight's fare changes by the day, so it is priced on its own; a train, Volvo, bus or ferry usually goes in the package
export const defaultFareType = mode => (mode === 'Flight' ? 'separate' : 'included')

const text = value => (value === null || value === undefined ? '' : String(value))

/** @description a ticket as the editor's fields hold it: every value a string, ready for inputs */
export const toForm = (ticket = {}) => {
    const mode = ticket.mode || 'Flight'
    return {
        mode,
        fareType: ticket.fareType || defaultFareType(mode),
        fromPlace: text(ticket.fromPlace),
        toPlace: text(ticket.toPlace),
        travelDate: text(ticket.travelDate).slice(0, 10),
        departTime: text(ticket.departTime),
        arriveTime: text(ticket.arriveTime),
        arriveDays: Number(ticket.arriveDays) || 0,
        carrier: text(ticket.carrier),
        number: text(ticket.number),
        travelClass: text(ticket.travelClass),
        adultFare: ticket.adultFare === null || ticket.adultFare === undefined ? '' : String(Number(ticket.adultFare)),
        childFare: ticket.childFare === null || ticket.childFare === undefined ? '' : String(Number(ticket.childFare)),
        note: text(ticket.note)
    }
}

/** @description what is sent to the server for one ticket: empty fields as null, the guest's own ticket with no fare */
export const toPayload = form => {
    const blankToNull = value => (String(value ?? '').trim() === '' ? null : String(value).trim())
    const own = form.fareType === 'own'
    return {
        mode: form.mode,
        fareType: form.fareType,
        fromPlace: String(form.fromPlace || '').trim(),
        toPlace: String(form.toPlace || '').trim(),
        travelDate: blankToNull(form.travelDate),
        departTime: blankToNull(form.departTime),
        arriveTime: blankToNull(form.arriveTime),
        arriveDays: Number(form.arriveDays) || 0,
        carrier: blankToNull(form.carrier),
        number: blankToNull(form.number),
        travelClass: blankToNull(form.travelClass),
        adultFare: own ? null : blankToNull(String(form.adultFare ?? '').replace(/[\s,₹]/g, '')),
        childFare: own ? null : blankToNull(String(form.childFare ?? '').replace(/[\s,₹]/g, '')),
        note: blankToNull(form.note)
    }
}

const AMOUNT = /^\d{1,8}(\.\d{1,2})?$/

/**
 * @description what stops the editor saving, by field (the server checks again)
 * @returns {Record<string, string>} empty when the ticket can be saved
 */
export const ticketErrors = form => {
    const errors = {}
    const from = String(form.fromPlace || '').trim()
    const to = String(form.toPlace || '').trim()
    if (!from) errors.fromPlace = 'Where it leaves from'
    if (!to) errors.toPlace = 'Where it goes to'
    if (from && to && from.toLowerCase() === to.toLowerCase()) errors.toPlace = 'A different place from where it leaves'
    if (form.departTime && form.arriveTime && !(Number(form.arriveDays) > 0) && form.arriveTime < form.departTime)
        errors.arriveTime = 'Before it leaves: choose “next day”'
    if (form.fareType !== 'own') {
        const adult = String(form.adultFare ?? '').replace(/[\s,₹]/g, '')
        const child = String(form.childFare ?? '').replace(/[\s,₹]/g, '')
        if (adult && !AMOUNT.test(adult)) errors.adultFare = 'An amount like 8450'
        if (child && !AMOUNT.test(child)) errors.childFare = 'An amount like 7900'
    }
    return errors
}

const rupees = value => `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

// ? "Sat 12 Dec" for a 'YYYY-MM-DD' day, read as that day wherever the browser is
export const dayLabel = day => {
    if (!day) return ''
    const date = new Date(`${String(day).slice(0, 10)}T00:00:00Z`)
    if (Number.isNaN(date.getTime())) return ''
    const part = options => date.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
    return `${part({ weekday: 'short' })} ${part({ day: 'numeric' })} ${part({ month: 'short' })}`
}

/** @description "06:10 – 07:40 (next day)"; a time on its own says which end it is */
export const timingLabel = ticket => {
    const days = Number(ticket?.arriveDays) || 0
    const later = days ? ` (${days === 1 ? 'next day' : `${days} days later`})` : ''
    if (ticket?.departTime && ticket?.arriveTime) return `${ticket.departTime} – ${ticket.arriveTime}${later}`
    if (ticket?.departTime) return `Departs ${ticket.departTime}`
    if (ticket?.arriveTime) return `Arrives ${ticket.arriveTime}${later}`
    return ''
}

/** @description the second line of a ticket on the card: date, times, the flight or train, its class */
export const ticketDetail = ticket =>
    [
        dayLabel(ticket?.travelDate),
        timingLabel(ticket),
        [ticket?.carrier, ticket?.number].filter(Boolean).join(' '),
        ticket?.travelClass
    ]
        .filter(Boolean)
        .join(' · ')

/** @description what the ticket costs the guest, as the card shows it */
export const fareLabel = (ticket, { children = 0 } = {}) => {
    if (ticket?.fareType === 'own') return 'Guest’s own ticket'
    const has = value => value !== null && value !== undefined && value !== ''
    if (!has(ticket?.adultFare))
        return ticket?.fareType === 'included' ? 'Included · fare from the rate card' : 'Fare to be added'
    const child = has(ticket.childFare) ? ticket.childFare : ticket.adultFare
    const fare =
        children > 0 && Number(child) !== Number(ticket.adultFare)
            ? `${rupees(ticket.adultFare)} adult · ${rupees(child)} child`
            : `${rupees(ticket.adultFare)} per person`
    return ticket.fareType === 'included' ? `Included · ${fare}` : fare
}

// ? as the guest's quote words it (TTKB quoteTickets.helper travelWord): "with flights", "with flights & trains"
const TRAVEL_WORDS = { Flight: 'flights', Train: 'trains', Volvo: 'Volvo', Bus: 'bus', Ferry: 'ferry' }

/** @description "flights", "trains", "flights & trains", or "tickets" for three kinds or more */
export const travelWord = (tickets = []) => {
    const words = [...new Set(tickets.map(ticket => TRAVEL_WORDS[ticket.mode] || 'tickets'))]
    if (!words.length) return 'tickets'
    if (words.length === 1) return words[0]
    return words.length === 2 ? `${words[0]} & ${words[1]}` : 'tickets'
}

/**
 * @description what the tickets priced separately add for the group, for the card's summary line. `childDiffers`: a child's
 *              fare is not an adult's, so the fare is "per adult" (else "per person"), as on the guest's quote.
 * @returns {{ count: number, priced: boolean, perAdult: number, group: number, word: string, childDiffers: boolean }}
 */
export const separateTotal = (tickets = [], { adults = 0, children = 0 } = {}) => {
    const separate = tickets.filter(ticket => ticket.fareType === 'separate')
    const has = value => value !== null && value !== undefined && value !== ''
    const priced = separate.length > 0 && separate.every(ticket => has(ticket.adultFare))
    let perAdult = 0
    let perChild = 0
    let group = 0
    separate
        .filter(ticket => has(ticket.adultFare))
        .forEach(ticket => {
            const adult = Number(ticket.adultFare)
            const child = has(ticket.childFare) ? Number(ticket.childFare) : adult
            perAdult += adult
            perChild += child
            group += adult * (Number(adults) || 0) + child * (Number(children) || 0)
        })
    const round = value => Math.round(value * 100) / 100
    return {
        count: separate.length,
        priced,
        perAdult: round(perAdult),
        group: round(group),
        word: travelWord(separate),
        childDiffers: Number(children) > 0 && round(perAdult) !== round(perChild)
    }
}

/** @description "Flight Delhi → Srinagar", for a suggestion's button */
export const suggestionLabel = ticket => `${ticket.mode} ${ticket.fromPlace} → ${ticket.toPlace}`
