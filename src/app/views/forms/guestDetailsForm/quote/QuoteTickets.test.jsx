import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import QuoteTickets from './QuoteTickets'

const api = vi.hoisted(() => ({ response: undefined, save: null, dispatch: null }))

vi.mock('react-redux', () => ({ useDispatch: () => api.dispatch }))
vi.mock('@app/store/slices/snackbar', () => ({ openSnackbar: payload => ({ type: 'snackbar', payload }) }))
vi.mock('@/app/store/slices/api/guestQuote', () => ({
    useGetQuoteTicketsQuery: () => ({ data: api.response, isFetching: false, isError: false }),
    useSaveQuoteTicketsMutation: () => [(...args) => ({ unwrap: () => api.save(...args) }), { isLoading: false }]
}))

const flight = (extra = {}) => ({
    id: 1,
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

beforeEach(() => {
    api.response = { data: { ready: true, tickets: [], suggested: [] } }
    api.save = vi.fn(async () => ({}))
    api.dispatch = vi.fn()
})

const show = ({ ready = true } = {}) => {
    if (!ready) api.response = { data: { ready: false, tickets: [], suggested: [] } }
    return render(<QuoteTickets leadId={9} quoteNo={2} adults={2} childCount={1} />)
}

describe('the quote’s flights and trains', () => {
    test('lists each ticket with its timings and fare, and what the separate fares add for the group', () => {
        api.response.data.tickets = [
            flight({ childFare: 7900 }),
            flight({
                id: 2,
                mode: 'Train',
                fareType: 'included',
                fromPlace: 'Jammu',
                toPlace: 'Delhi',
                adultFare: null,
                travelDate: null
            })
        ]
        show()
        expect(screen.getByText('Delhi → Srinagar')).toBeInTheDocument()
        expect(screen.getByText('Sat 12 Dec · 06:10 – 07:40 · IndiGo 6E 2134 · Economy')).toBeInTheDocument()
        expect(screen.getByText('₹8,450 adult · ₹7,900 child')).toBeInTheDocument()
        expect(screen.getByText('Included · fare from the rate card')).toBeInTheDocument()
        expect(screen.getByText(/Priced separately: ₹8,450 per adult · ₹24,800 for the group/)).toBeInTheDocument()
        expect(screen.getByText(/sees a “with flights” price/)).toBeInTheDocument()
        expect(screen.getByText(/added by “Calculate from rates”/)).toBeInTheDocument()
    })

    test('a fare the same for everyone reads per person, and a train alone reads “with trains”, as on the guest’s quote', () => {
        api.response.data.tickets = [flight({ mode: 'Train', adultFare: 2100 })]
        show()
        expect(screen.getByText(/Priced separately: ₹2,100 per person · ₹6,300 for the group/)).toBeInTheDocument()
        expect(screen.getByText(/sees a “with trains” price/)).toBeInTheDocument()
    })

    test('starts from a journey the trip details imply, and saves it with the tickets already there', async () => {
        api.response.data.tickets = [flight()]
        api.response.data.suggested = [
            {
                leg: 'leave',
                mode: 'Train',
                fareType: 'included',
                fromPlace: 'Jammu',
                toPlace: 'Delhi',
                travelDate: '2026-12-16',
                arriveDays: 1,
                adultFare: 2100
            }
        ]
        show()
        fireEvent.click(screen.getByRole('button', { name: 'Train Jammu → Delhi' }))
        const dialog = screen.getByRole('dialog')
        expect(within(dialog).getByLabelText('From')).toHaveValue('Jammu')
        expect(within(dialog).getByLabelText('Fare per adult')).toHaveValue('2100')
        fireEvent.change(within(dialog).getByLabelText('Train no.'), { target: { value: '12425' } })
        fireEvent.click(within(dialog).getByRole('button', { name: 'Add to quote' }))
        await waitFor(() => expect(api.save).toHaveBeenCalled())
        const { leadId, quoteNo, tickets } = api.save.mock.calls[0][0]
        expect([leadId, quoteNo]).toEqual([9, 2])
        expect(tickets).toHaveLength(2)
        expect(tickets[0]).toMatchObject({ mode: 'Flight', fromPlace: 'Delhi', adultFare: '8450' })
        expect(tickets[1]).toMatchObject({
            mode: 'Train',
            fromPlace: 'Jammu',
            number: '12425',
            arriveDays: 1,
            fareType: 'included'
        })
    })

    test('a new flight is priced separately; the guest’s own ticket asks for no fare', async () => {
        show()
        fireEvent.click(screen.getByRole('button', { name: 'Add a flight or train' }))
        const dialog = screen.getByRole('dialog')
        expect(within(dialog).getByText(/sees the fare and a “with flights” price/)).toBeInTheDocument()
        fireEvent.click(within(dialog).getByRole('button', { name: 'Guest’s own ticket' }))
        expect(within(dialog).queryByLabelText('Fare per adult')).not.toBeInTheDocument()
        // ? nothing is saved until the places are there
        fireEvent.click(within(dialog).getByRole('button', { name: 'Add to quote' }))
        expect(within(dialog).getByText('Where it leaves from')).toBeInTheDocument()
        expect(api.save).not.toHaveBeenCalled()
        fireEvent.change(within(dialog).getByLabelText('From'), { target: { value: 'Mumbai' } })
        fireEvent.change(within(dialog).getByLabelText('To'), { target: { value: 'Delhi' } })
        fireEvent.click(within(dialog).getByRole('button', { name: 'Add to quote' }))
        await waitFor(() => expect(api.save).toHaveBeenCalled())
        expect(api.save.mock.calls[0][0].tickets).toEqual([
            expect.objectContaining({
                mode: 'Flight',
                fareType: 'own',
                fromPlace: 'Mumbai',
                toPlace: 'Delhi',
                adultFare: null
            })
        ])
    })

    test('removes a ticket once confirmed', async () => {
        api.response.data.tickets = [flight(), flight({ id: 2, fromPlace: 'Srinagar', toPlace: 'Delhi' })]
        show()
        fireEvent.click(screen.getByRole('button', { name: 'Remove Delhi to Srinagar' }))
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }))
        await waitFor(() => expect(api.save).toHaveBeenCalled())
        expect(api.save.mock.calls[0][0].tickets.map(ticket => ticket.fromPlace)).toEqual(['Srinagar'])
    })

    test('says what to do when the workspace is not updated yet', () => {
        api.response = { data: { ready: false, tickets: [], suggested: [] } }
        show()
        expect(screen.getByText(/needs its update/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Add a flight or train' })).toBeDisabled()
    })

    test('shows the server’s reason when saving fails, and keeps the editor open', async () => {
        api.save = vi.fn(async () => {
            throw Object.assign(new Error('bad'), { data: { message: 'Ticket 1: the date is not a valid date' } })
        })
        show()
        fireEvent.click(screen.getByRole('button', { name: 'Add a flight or train' }))
        const dialog = screen.getByRole('dialog')
        fireEvent.change(within(dialog).getByLabelText('From'), { target: { value: 'Delhi' } })
        fireEvent.change(within(dialog).getByLabelText('To'), { target: { value: 'Leh' } })
        fireEvent.click(within(dialog).getByRole('button', { name: 'Add to quote' }))
        await waitFor(() => expect(api.dispatch).toHaveBeenCalled())
        expect(api.dispatch.mock.calls[0][0].payload).toMatchObject({
            message: 'Ticket 1: the date is not a valid date',
            alert: { color: 'error' }
        })
        expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
})
