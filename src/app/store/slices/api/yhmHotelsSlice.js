import { customResponseHandler } from '@store/helpers'
import { apiSliceConfig } from './configSlice'

const handle = async result => customResponseHandler({ result })

/**
 * Partner hotels that run YHM (Your Hotel Manager): the hotel gives the agency a key; the agency sees live
 * rooms and rates and sends booking requests, which arrive in the hotel's YHM on hold for it to confirm.
 * The API never returns a hotel's key.
 */
export const yhmHotelsSlice = apiSliceConfig.injectEndpoints({
    endpoints: build => ({
        // `{ setUp, canManage, encryptionReady, hotels }`
        getYhmHotels: build.query({
            query: () => ({ url: '/yhm-hotels', responseHandler: handle }),
            providesTags: ['YhmHotel']
        }),
        addYhmHotel: build.mutation({
            query: body => ({ url: '/yhm-hotels', method: 'POST', body, responseHandler: handle }),
            invalidatesTags: ['YhmHotel']
        }),
        updateYhmHotel: build.mutation({
            query: ({ id, ...body }) => ({ url: `/yhm-hotels/${id}`, method: 'PUT', body, responseHandler: handle }),
            invalidatesTags: ['YhmHotel']
        }),
        removeYhmHotel: build.mutation({
            query: id => ({ url: `/yhm-hotels/${id}`, method: 'DELETE', responseHandler: handle }),
            invalidatesTags: ['YhmHotel']
        }),
        // `{ checkIn, checkOut, nights, roomTypes: [{ roomTypeId, name, available, roomTotal, gst, total, maxAdults }] }`
        getYhmAvailability: build.query({
            query: ({ id, checkIn, checkOut }) => ({
                url: `/yhm-hotels/${id}/availability`,
                params: { checkIn, checkOut },
                responseHandler: handle
            }),
            keepUnusedDataFor: 0
        }),
        sendYhmRequest: build.mutation({
            query: ({ id, ...body }) => ({
                url: `/yhm-hotels/${id}/requests`,
                method: 'POST',
                body,
                responseHandler: handle
            }),
            invalidatesTags: ['YhmRequest']
        }),
        // statuses are refreshed from the hotels on every load
        getYhmRequests: build.query({
            query: (params = {}) => ({ url: '/yhm-hotels/requests', params, responseHandler: handle }),
            providesTags: ['YhmRequest']
        }),
        cancelYhmRequest: build.mutation({
            query: id => ({ url: `/yhm-hotels/requests/${id}/cancel`, method: 'POST', responseHandler: handle }),
            invalidatesTags: ['YhmRequest']
        })
    })
})

export const {
    useGetYhmHotelsQuery,
    useAddYhmHotelMutation,
    useUpdateYhmHotelMutation,
    useRemoveYhmHotelMutation,
    useLazyGetYhmAvailabilityQuery,
    useSendYhmRequestMutation,
    useGetYhmRequestsQuery,
    useCancelYhmRequestMutation
} = yhmHotelsSlice
