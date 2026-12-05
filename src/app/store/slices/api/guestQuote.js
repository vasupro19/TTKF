import { customResponseHandler } from '@store/helpers'
import { apiSliceConfig } from './configSlice'

/**
 * The trip (campaign) each quote of a lead is for — Himachal for Quote 1, Spiti for Quote 2. Its inclusions,
 * notes and bank details go on that quote's email, PDF and voucher.
 */
export const guestQuoteSlice = apiSliceConfig.injectEndpoints({
    endpoints: build => ({
        // `[{ quoteNo, campaignId }]` for the quotes whose trip was picked
        getGuestQuotes: build.query({
            query: leadId => ({
                url: `/guest-quote/lead/${leadId}`,
                responseHandler: async result => customResponseHandler({ result })
            })
        }),

        setGuestQuoteCampaign: build.mutation({
            query: payload => ({
                url: '/guest-quote/',
                method: 'PUT',
                body: payload,
                responseHandler: async result => customResponseHandler({ result })
            })
        }),

        // ? the flights, trains, Volvos and ferries on one quote: `{ ready, tickets, suggested }` — `suggested` are the
        //   journeys the trip details imply that the quote does not have yet
        getQuoteTickets: build.query({
            query: ({ leadId, quoteNo }) => ({
                url: `/guest-quote/tickets/${leadId}/${quoteNo}`,
                responseHandler: async result => customResponseHandler({ result })
            }),
            providesTags: (result, error, { leadId, quoteNo }) => [{ type: 'quoteTickets', id: `${leadId}-${quoteNo}` }]
        }),

        // ? replaces the quote's tickets: `{ leadId, quoteNo, tickets }`
        saveQuoteTickets: build.mutation({
            query: payload => ({
                url: '/guest-quote/tickets',
                method: 'PUT',
                body: payload,
                responseHandler: async result => customResponseHandler({ result })
            }),
            invalidatesTags: (result, error, { leadId, quoteNo }) => [
                { type: 'quoteTickets', id: `${leadId}-${quoteNo}` }
            ]
        })
    })
})

export const {
    useGetGuestQuotesQuery,
    useSetGuestQuoteCampaignMutation,
    useGetQuoteTicketsQuery,
    useSaveQuoteTicketsMutation
} = guestQuoteSlice
