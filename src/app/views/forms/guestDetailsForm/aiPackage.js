/**
 * A PACKAGE FROM THE GUEST'S TRIP DETAILS — "Create package with AI" on a quote.
 *
 * The trip details (dates, guests, hotel category, vehicle, pickup and drop) are
 * the planner's form, so they win; the places the guest wants ("Shimla 2N,
 * Manali 3N", kept on the lead) are the route. The guest's notes, the enquiry and
 * anything the agent adds are the typed text the planner reads for wishes, and
 * for places when none are listed. A route is never guessed: places nobody
 * wrote are asked for (ungroundedPlaces). The planned days come back as the
 * plain days the server saves as a package (Helpers/plannedPackage.helper.js).
 */

import { extractFromText, planTrip } from '../packages/tripEngine/pipeline'
import { mergeRequirements, normalizeText } from '../packages/tripEngine/requirements'
import { DAY_TYPES } from '../packages/tripEngine/route'
import { entryTypeFor, guestDayTitles, renderDayDescription } from '../packages/tripEngine/render'
import { cleanPlaces, placesSentence } from '../leads/places'
import { canRunOvernight, isTicketWay, placeName, tripWithTicketsFixed } from './tripDetails'

const DAY_MS = 24 * 60 * 60 * 1000

const count = value => {
    const number = Number(value)
    return Number.isInteger(number) && number >= 0 ? number : null
}

/**
 * @description the nights between the start and end dates (YYYY-MM-DD), or null when either is missing or wrong
 */
export const nightsBetween = (start, end) => {
    if (!start || !end) return null
    const nights = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS)
    return Number.isInteger(nights) && nights > 0 && nights <= 30 ? nights : null
}

/**
 * @description the trip details as the planner's form: what the agent filled in, stated as constraints
 */
/**
 * @description the places as the planner's route, with nights for each: a place without nights shares what the trip's
 *              dates leave over (at least one night each). [] when some have no nights and the dates don't say how
 *              many — the planner then reads the nights from the places as written.
 */
export const routeFromPlaces = (places, totalNights = null) => {
    const stays = cleanPlaces(places)
    const open = stays.filter(place => !place.nights)
    if (!open.length) return stays.map(({ name, nights }) => ({ name, nights }))
    if (!totalNights) return []
    const left = totalNights - stays.reduce((sum, place) => sum + (place.nights || 0), 0)
    const base = Math.floor(Math.max(left, 0) / open.length)
    let extra = Math.max(left, 0) % open.length
    return stays.map(({ name, nights }) => {
        if (nights) return { name, nights }
        const share = base + (extra > 0 ? 1 : 0)
        extra -= 1
        return { name, nights: Math.max(1, share) }
    })
}

// ? the places the guest wants, first and last: where a ticket that names no place of its own ends, or starts
const endsOf = places => {
    const names = cleanPlaces(places).map(place => place.name)
    return { first: names[0] || '', last: names[names.length - 1] || '' }
}

const plusDays = (isoDate, days) => {
    if (!isoDate) return ''
    const date = new Date(`${isoDate}T00:00:00Z`)
    if (Number.isNaN(date.getTime())) return isoDate
    date.setUTCDate(date.getUTCDate() + days)
    return date.toISOString().slice(0, 10)
}

/**
 * @description where the cab's part of the trip starts and ends. A guest who comes by Volvo, train or flight meets the cab
 *              where the ticket ends — the first place when no other is given — and never where they boarded: that is their
 *              home city, often a day's drive away (a Delhi → Goa flight is not a 1,900 km drive). One who goes home that way
 *              is dropped where they board, the last place when no other is given. By cab, the pickup and drop are the ends.
 */
export const cabEnds = (values = {}, { first = '', last = '' } = {}) => ({
    origin: isTicketWay(values.arriveBy) ? placeName(values.arrivePoint) || first : placeName(values.pickupLocation),
    finalDestination: isTicketWay(values.leaveBy)
        ? placeName(values.leavePoint) || last
        : placeName(values.dropLocation)
})

export const requirementsFromTrip = (values = {}, places = []) => {
    // ? a night spent on the bus is not a hotel night: the first night in a hotel, and the first day of the plan, are a day later.
    //   A flight lands the same day, whatever an older trip's box says.
    const overnightIn = canRunOvernight(values.arriveBy) && values.arriveOvernight === 'yes'
    const nights = nightsBetween(values.pickupDate, values.dropDate)
    const hotelNights = overnightIn && nights ? nights - 1 || null : nights
    return {
        ...cabEnds(values, endsOf(places)),
        // ? the trip's name is not taken as the region: it is often a campaign name; the notes say what it is
        region: '',
        totalNights: hotelNights,
        destinations: routeFromPlaces(places, hotelNights),
        startDate: overnightIn ? plusDays(values.pickupDate, 1) : values.pickupDate || '',
        travellers: { adults: count(values.adults), children: count(values.children) || null },
        transport: values.taxiType ? { mode: 'Private cab', vehicle: values.taxiType } : {},
        hotelPreference: values.packageType || ''
    }
}

const WAY_WORDS = { Volvo: 'Volvo', Train: 'train', Flight: 'flight' }
const wayWord = mode => WAY_WORDS[mode] || String(mode || '').toLowerCase()
// ? where the cab waits when the ticket ends at the place itself
const STATION = { Flight: 'the airport', Train: 'the station', Volvo: 'the bus stand' }
const stationOf = mode => STATION[mode] || 'the station'
const capital = text => (text ? text[0].toUpperCase() + text.slice(1) : '')
// ? the day's own text already has the cab meeting the guest or taking them to their ticket — "meet your private cab driver",
//   "board your private cab", "a smooth transfer to your departure point", "a timely drop-off" — so our line about it would say
//   it twice. The model words it differently every time: any talk of the cab, its driver or the transfer counts.
const CAB_TALK =
    /\b(?:cabs?|cars?|taxis?|vehicles?|drivers?|chauffeurs?|representatives?|transfer(?:s|red|ring)?|pick(?:s|ed)? you up|picked up|pick-?ups?|drop(?:s|ped)?[- ]?offs?|drops? you|meets? you|greets? you)\b/i
export const talksOfTheCab = text => CAB_TALK.test(String(text || ''))

/**
 * @description how the guest comes and goes when that is a ticket (Volvo, train or flight): where they board, where the cab
 *              meets them, and whether the night is spent on the way (never on a flight). null for a guest who comes or goes by
 *              cab. A ticket home that names no place goes back to where the guest came from, as the quote's tickets do.
 */
export const journeyFromTrip = (values = {}) => ({
    arrive: isTicketWay(values.arriveBy)
        ? {
              mode: values.arriveBy,
              from: placeName(values.pickupLocation),
              to: placeName(values.arrivePoint),
              overnight: canRunOvernight(values.arriveBy) && values.arriveOvernight === 'yes'
          }
        : null,
    leave: isTicketWay(values.leaveBy)
        ? {
              mode: values.leaveBy,
              from: placeName(values.leavePoint),
              to:
                  placeName(values.dropLocation) ||
                  (isTicketWay(values.arriveBy) ? placeName(values.pickupLocation) : ''),
              overnight: canRunOvernight(values.leaveBy) && values.leaveOvernight === 'yes'
          }
        : null
})

/**
 * @description the plan's days with the Volvo, train or flight put in. A journey that runs through the night is a day of its
 *              own with no hotel (a 'Transit' day: the night is spent on the way); one by day is said on the first day (or the
 *              last). The planned days are the cab's: they start where the cab meets the guest and end where it leaves them.
 *              A day of its own is titled by what it is ("Overnight Volvo Journey"), as every day is.
 * @param {object[]} days the planned days ({ title, description, place, entryType })
 */
export const withJourneyDays = (days, { arrive = null, leave = null } = {}) => {
    if (!days?.length || (!arrive && !leave)) return days || []
    const result = days.map(day => ({ ...day }))
    const firstPlace = result.find(day => day.place)?.place || ''
    const lastPlace = [...result].reverse().find(day => day.place)?.place || ''
    // ? a ticket that ends (or starts) at the place itself is met at its airport, station or bus stand: "at the airport", not "at Goa"
    const at = (point, place, mode) =>
        point && normalizeText(point) !== normalizeText(place) ? point : stationOf(mode)

    if (arrive) {
        const way = wayWord(arrive.mode)
        const lands = arrive.to || firstPlace
        const meets = ` Our cab meets you at ${at(arrive.to, firstPlace, arrive.mode)}.`
        if (arrive.overnight) {
            result.unshift({
                title: `Overnight ${capital(way)} Journey`,
                description: `Board the overnight ${way}${arrive.from ? ` from ${arrive.from}` : ''} in the evening. The night is spent on board.${meets}`,
                place: '',
                entryType: 'Transit'
            })
        } else {
            const how = arrive.from
                ? `${capital(way)} from ${arrive.from} to ${lands}.`
                : `Arrive in ${lands} by ${way}.`
            const said = talksOfTheCab(days[0].description)
            result[0] = {
                ...result[0],
                description: `${how}${said ? '' : meets} ${result[0].description || ''}`.trim()
            }
        }
    }

    if (leave) {
        const way = wayWord(leave.mode)
        const where = at(leave.from, lastPlace, leave.mode)
        const onward = leave.to ? ` to ${leave.to}` : ''
        const last = result.length - 1
        const text = result[last].description || ''
        if (talksOfTheCab(days[days.length - 1].description)) {
            // ? the day's text already takes the guest to the airport: say only the ticket, up front as the first day does
            //   (after it on a one-day trip, whose text starts with the journey in)
            const ticket = leave.overnight
                ? `Your overnight ${way}${onward} leaves this evening.`
                : `Your ${way}${onward} leaves today.`
            const sameDay = last === 0 && arrive && !arrive.overnight
            result[last] = {
                ...result[last],
                description: (sameDay ? `${text} ${ticket}` : `${ticket} ${text}`).trim()
            }
        } else {
            const note = leave.overnight
                ? ` In the evening, our cab drops you at ${where} to board the overnight ${way}${onward}.`
                : ` Our cab drops you at ${where} for your ${way}${onward}.`
            result[last] = { ...result[last], description: `${text}${note}`.trim() }
        }
        if (leave.overnight) {
            result.push({
                title: 'Morning Arrival & Farewell',
                description: `Arrive${leave.to ? ` in ${leave.to}` : ''} early in the morning by ${way}. Our tour ends here with happy memories.`,
                place: '',
                entryType: 'Transit'
            })
        }
    }
    return result
}

/**
 * @description how the guest comes and goes, said so the planner cannot read the home city as a place to drive from:
 *              "Arrives by flight from Delhi, landing at Goa. The trip starts there: no drive from Delhi."
 */
export const journeyNotes = (values = {}, ends = {}) => {
    const { origin, finalDestination } = cabEnds(values, ends)
    const notes = []
    if (isTicketWay(values.arriveBy)) {
        const from = placeName(values.pickupLocation)
        const night =
            canRunOvernight(values.arriveBy) && values.arriveOvernight === 'yes' ? ' (an overnight journey)' : ''
        notes.push(
            `Arrives by ${wayWord(values.arriveBy)}${from ? ` from ${from}` : ''}${night}${origin ? `, landing at ${origin}` : ''}. The trip starts there${from ? `: no drive from ${from}` : ''}.`
        )
    } else if (values.arriveBy === 'Self') {
        notes.push('The guest reaches the first place on their own.')
    } else if (origin) {
        notes.push(`Our cab picks the guest up at ${origin}.`)
    }
    if (isTicketWay(values.leaveBy)) {
        const to = journeyFromTrip(values).leave?.to || ''
        const night =
            canRunOvernight(values.leaveBy) && values.leaveOvernight === 'yes' ? ' (an overnight journey)' : ''
        notes.push(
            `Leaves by ${wayWord(values.leaveBy)}${finalDestination ? ` from ${finalDestination}` : ''}${to ? ` to ${to}` : ''}${night}. The trip ends there${to ? `: no drive to ${to}` : ''}.`
        )
    } else if (values.leaveBy === 'Self') {
        notes.push('The guest leaves the last place on their own.')
    } else if (finalDestination) {
        notes.push(`Our cab drops the guest at ${finalDestination}.`)
    }
    return notes
}

/**
 * @description the text the planner reads for places and wishes: the trip, its length, how the guest travels, the
 *              guest's notes, the enquiry and what the agent adds here
 */
export const notesFromTrip = ({ values = {}, region = '', enquiry = '', extra = '', places = [] }) => {
    const nights = nightsBetween(values.pickupDate, values.dropDate)
    const wanted = placesSentence(places)
    return [
        wanted ? `Places the guest wants, in this order: ${wanted}.` : '',
        region
            ? `The agency's trip is named "${region}": a region only when those words name a real place or region (as "Kashmir Delight" does), not when it is a campaign name (as "Diwali Getaways 2026" is).`
            : '',
        nights ? `${nights} nights.` : '',
        values.tourType ? `Kind of trip: ${values.tourType}.` : '',
        ...journeyNotes(values, endsOf(places)),
        extra?.trim() ? `Agent's notes: ${extra.trim()}` : '',
        values.leadRemarks?.trim() ? `Guest's notes: ${values.leadRemarks.trim()}` : '',
        enquiry?.trim() ? `Enquiry: ${enquiry.trim().slice(0, 1500)}` : ''
    ]
        .filter(Boolean)
        .join('\n')
}

// ? what to ask for when nobody named the places: the AI is not trusted to guess a route for a quote
const placesQuestion = guessed => ({
    id: 'destinations',
    field: 'destinations',
    text: `${
        guessed.length
            ? `The AI suggested ${guessed.join(', ')}, but the guest’s notes and the enquiry don’t mention them`
            : 'The guest’s notes and the enquiry don’t name any places'
    }, so no route was guessed. Add the places the guest wants above, e.g. Jaipur 2 nights and Udaipur 2 nights, and try again.`
})

/**
 * @description whether the route rests on what people wrote. A place is used only when the guest's places, the
 *              agent's box, the guest's notes, the enquiry or the trip's own name ("Manali Volvo Special") name it;
 *              a region instead of places ("a Himachal trip") the same way. A trip named "Diwali Getaways 2026"
 *              names no place, so a route for it would be a guess.
 * @returns {object|null} the question to ask instead of planning, or null when the places are grounded
 */
export const ungroundedPlaces = ({ extracted, values = {}, region = '', enquiry = '', extra = '', places = [] }) => {
    const listed = cleanPlaces(places).map(place => place.name)
    const written = ` ${normalizeText([...listed, extra, values.leadRemarks, enquiry].join(' '))} `
    const tripName = ` ${normalizeText(region)} `
    const inText = (name, text) => Boolean(normalizeText(name)) && text.includes(` ${normalizeText(name)} `)
    const named = name => inText(name, written) || inText(name, tripName)
    const stays = extracted?.destinations || []
    if (stays.length) {
        const guessed = stays.map(item => item.name).filter(name => !named(name))
        return guessed.length ? placesQuestion(guessed) : null
    }
    if (named(extracted?.region) && (extracted?.suggestedDestinations || []).length) return null
    return placesQuestion((extracted?.suggestedDestinations || []).map(item => item.name).filter(Boolean))
}

/**
 * @description the merged requirements with the cab's ends set from the form for a guest who comes or goes by ticket:
 *              where the ticket ends (or starts), else the first (or last) place of the route as it now stands
 */
export const withTicketEnds = (requirements, values = {}) => {
    const stays = (requirements?.destinations || []).map(item => item.name).filter(Boolean)
    const ends = cabEnds(values, { first: stays[0] || '', last: stays[stays.length - 1] || '' })
    return {
        ...requirements,
        ...(isTicketWay(values.arriveBy) ? { origin: ends.origin } : {}),
        ...(isTicketWay(values.leaveBy) ? { finalDestination: ends.finalDestination } : {})
    }
}

/**
 * @description the trip details as the planner reads them: a ticket's two places put the right way round when they were typed
 *              backwards ("Flying from: goa airport, Lands at: delhi" for a Goa trip). Used for the plan and its journey days.
 */
export const ticketTrip = (values = {}, places = []) => tripWithTicketsFixed(values, endsOf(places))

/**
 * @description plans the trip from the guest's details
 * @param {{ name: string, nights: number|null }[]} [places] the places the guest wants, in order: the route
 * @param {function} [onPlaces] called with the stay places as soon as they are known, before the days are planned,
 *        so their hotels and photos can be looked up meanwhile
 * @returns {Promise<object>} the planner's Trip: status 'ready', 'needs-input' (questions) or 'conflict'
 */
export const planFromTrip = async ({ values: typed, region, enquiry, extra, ask, onPlaces, places = [] }) => {
    const values = ticketTrip(typed, places)
    const form = requirementsFromTrip(values, places)
    const text = notesFromTrip({ values, region, enquiry, extra, places })
    const extracted = await extractFromText({ text, form, ask })
    // ? the agent's own list of places is the route as it stands; anything else must be in what people wrote
    if (!form.destinations.length) {
        const question = ungroundedPlaces({ extracted, values, region, enquiry, extra, places })
        if (question) return { status: 'needs-input', questions: [question], days: [], assumptions: [] }
    }
    // ? the cab's ends come from the form alone when the guest comes or goes by ticket: the notes say "from Delhi", and the
    //   planner must not take that for a drive
    const requirements = withTicketEnds(mergeRequirements(extracted, form), values)
    onPlaces?.((requirements.destinations || []).map(item => item.name).filter(Boolean))
    return planTrip({ requirements, ask })
}

const placeKey = name =>
    String(name || '')
        .trim()
        .toLowerCase()

/** @description the places the days stay the night at, each once, in order, as first written */
export const stayPlaces = days => {
    const places = new Map()
    days.forEach(day => {
        if (day.place && !places.has(placeKey(day.place))) places.set(placeKey(day.place), day.place)
    })
    return [...places.values()]
}

// ? the four hotel lists a place keeps, as the day form fills them (Deluxe … Premium)
export const HOTEL_FIELDS = ['delux_hotel', 'super_delux_hotel', 'luxury_hotel', 'premium_hotel']

export const HOTELS_SYSTEM_PROMPT = `You suggest hotels for an Indian travel agency's packages.

For each place in "places", give 2 or 3 real, currently operating hotels in or right next to that place for each category:
- delux_hotel: good 3-star
- super_delux_hotel: 4-star
- luxury_hotel: 5-star
- premium_hotel: the best luxury or boutique stays there

Respond ONLY with JSON: {"places":[{"name":"<the place exactly as given>","delux_hotel":"Hotel A | Hotel B","super_delux_hotel":"…","luxury_hotel":"…","premium_hotel":"…"}]}
Hotel names only, separated by " | ", no descriptions. Leave a category "" when you are not sure of real hotels for it.`

/** @description one AI request for the hotels of every place */
export const buildHotelsRequest = ({ places, region = '' }) => ({
    system: HOTELS_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: JSON.stringify({ trip: region, places }) }]
})

/**
 * @description the AI's hotels, for the places asked about only
 * @returns {object} place name (as asked) → { delux_hotel, super_delux_hotel, luxury_hotel, premium_hotel }, with
 *          only the categories it filled
 */
export const readHotels = (raw, places) => {
    const asked = new Map(places.map(name => [placeKey(name), name]))
    const hotels = {}
    ;(Array.isArray(raw?.places) ? raw.places : []).forEach(item => {
        const name = asked.get(placeKey(item?.name))
        if (!name) return
        const lists = {}
        HOTEL_FIELDS.forEach(field => {
            const list = typeof item[field] === 'string' ? item[field].replace(/\s+/g, ' ').trim().slice(0, 500) : ''
            if (list) lists[field] = list
        })
        if (Object.keys(lists).length) hotels[name] = lists
    })
    return hotels
}

/**
 * @description the days with a photo each: a day shows a photo of its place (the place of the night before on a
 *              day that ends travelling), and days at one place take its photos in turn
 * @param {object} photos place name → photo URLs
 */
export const withPhotos = (days, photos) => {
    const byPlace = new Map(Object.entries(photos).map(([name, urls]) => [placeKey(name), urls]))
    const used = {}
    let lastPlace = ''
    return days.map(day => {
        const place = placeKey(day.place) || lastPlace
        lastPlace = place
        const urls = byPlace.get(place) || []
        if (!urls.length) return { ...day, image: '' }
        used[place] = (used[place] || 0) + 1
        return { ...day, image: urls[(used[place] - 1) % urls.length] }
    })
}

/**
 * @description a ready plan's days as the server saves them. Each is titled by what the day is about ("Forts, Cliffs & a
 *              Golden Sunset"), never its town or a number: the place is shown with the day already.
 */
export const daysFromPlan = trip => {
    const days = trip?.days || []
    const titles = guestDayTitles(days)
    return days.map((day, index) => ({
        title: titles[index],
        description: renderDayDescription(day),
        place: day.type === DAY_TYPES.DEPARTURE ? '' : day.stay || '',
        entryType: entryTypeFor(day)
    }))
}

/**
 * @description "Shimla - Manali 6D/5N"
 */
export const packageNameFor = (trip, extraDays = 0) => {
    const stays = trip?.requirements?.destinations || []
    const names = stays.map(item => item.name).filter(Boolean)
    if (!names.length) return ''
    const nights = stays.reduce((sum, item) => sum + (Number(item.nights) || 0), 0)
    // ? a night on the bus adds a day (and a night) that the planned stays do not count
    return `${names.join(' - ')} ${nights + 1 + extraDays}D/${nights + extraDays}N`
}

/**
 * @description the JSON in an AI reply ({ content: [{ text }] }): the whole text, or the outermost object in it
 */
export const parseAiReply = response => {
    const clean = (response?.content?.[0]?.text || '').replace(/```json|```/g, '').trim()
    const start = clean.indexOf('{')
    const end = clean.lastIndexOf('}')
    const candidates = [clean, start !== -1 && end > start ? clean.slice(start, end + 1) : '']
    // eslint-disable-next-line no-restricted-syntax
    for (const candidate of candidates.filter(Boolean)) {
        try {
            return JSON.parse(candidate)
        } catch (error) {
            // ? try the looser candidate
        }
    }
    return {}
}
