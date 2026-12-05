import { useState } from 'react'
import PropTypes from 'prop-types'
import {
    Box,
    Button,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    Stack,
    Tooltip,
    Typography
} from '@mui/material'
import { Add, DeleteOutline, DirectionsBoat, DirectionsBus, EditOutlined, Flight, Train } from '@mui/icons-material'
import { useDispatch } from 'react-redux'
import { openSnackbar } from '@app/store/slices/snackbar'
import { useGetQuoteTicketsQuery, useSaveQuoteTicketsMutation } from '@/app/store/slices/api/guestQuote'
import TicketEditor from './TicketEditor'
import { fareLabel, separateTotal, suggestionLabel, ticketDetail, toPayload, toForm } from './tickets'

const ICONS = { Flight, Train, Volvo: DirectionsBus, Bus: DirectionsBus, Ferry: DirectionsBoat }
const rupees = value => `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/**
 * The flights, trains, Volvos and ferries on one quote. Each is included in the package price, priced separately (the guest
 * sees its fare and a "with flights" price under each category) or the guest's own ticket (shown so the cab meets them). The
 * journeys the trip details imply ("Arrives by Flight") are offered to start from.
 */
export default function QuoteTickets({ leadId, quoteNo, adults = 0, childCount = 0, active = true }) {
    const dispatch = useDispatch()
    const { data, isFetching, isError } = useGetQuoteTicketsQuery(
        { leadId, quoteNo },
        { skip: !active || !leadId || !quoteNo }
    )
    const [saveTickets, { isLoading: saving }] = useSaveQuoteTicketsMutation()
    // ? `index` null: a new ticket; `ticket`: what the editor opens with
    const [editor, setEditor] = useState({ open: false, index: null, ticket: null })
    const [removing, setRemoving] = useState(null)

    const ready = data?.data?.ready !== false
    const tickets = data?.data?.tickets || []
    const suggested = data?.data?.suggested || []
    const extra = separateTotal(tickets, { adults, children: childCount })

    const tell = (message, color = 'success') =>
        dispatch(openSnackbar({ open: true, message, variant: 'alert', alert: { color }, close: false }))

    const save = async (list, message) => {
        try {
            await saveTickets({ leadId, quoteNo, tickets: list }).unwrap()
            tell(message)
            return true
        } catch (error) {
            tell(error?.data?.message || 'Couldn’t save the flights and trains.', 'error')
            return false
        }
    }

    const current = () => tickets.map(ticket => toPayload(toForm(ticket)))

    const onSave = async ticket => {
        const list = current()
        const adding = editor.index === null
        if (adding) list.push(ticket)
        else list[editor.index] = ticket
        const word = ticket.mode.toLowerCase()
        if (await save(list, adding ? `${ticket.mode} added to Quote ${quoteNo}` : `The ${word} is updated`)) {
            setEditor({ open: false, index: null, ticket: null })
        }
    }

    const onRemove = async () => {
        const index = removing
        setRemoving(null)
        const list = current().filter((ticket, at) => at !== index)
        await save(list, `Removed from Quote ${quoteNo}`)
    }

    if (isFetching && !data) {
        return (
            <Box sx={{ py: 2, display: 'flex', justifyContent: 'center' }}>
                <CircularProgress size={22} />
            </Box>
        )
    }

    return (
        <Box>
            <Typography color='text.secondary' sx={{ fontSize: '0.9375rem', mt: -1, mb: 2 }}>
                {tickets.length
                    ? 'The guest sees these on the quote. Each one is included in the package, priced separately, or their own ticket.'
                    : `Is the guest coming by flight or train? Add it here: it goes on Quote ${quoteNo} with its timings and fare, or as their own ticket so the cab meets them.`}
            </Typography>

            {isError ? (
                <Typography color='error' sx={{ fontSize: '0.875rem', mb: 2 }}>
                    Couldn’t load the flights and trains of this quote.
                </Typography>
            ) : null}
            {!ready ? (
                <Typography color='warning.dark' sx={{ fontSize: '0.875rem', mb: 2 }}>
                    This workspace needs its update before flights and trains can be added. Ask your administrator to
                    run the upgrade.
                </Typography>
            ) : null}

            {tickets.length ? (
                <Box component='ul' aria-label='Flights and trains' sx={{ m: 0, p: 0, listStyle: 'none', mb: 2 }}>
                    {tickets.map((ticket, index) => {
                        const Icon = ICONS[ticket.mode] || Flight
                        const detail = ticketDetail(ticket)
                        return (
                            <Box
                                component='li'
                                key={ticket.id || index}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: 1.5,
                                    py: 1.5,
                                    borderTop: index ? '1px solid' : 'none',
                                    borderColor: 'divider'
                                }}
                            >
                                <Icon sx={{ color: 'text.secondary', mt: 0.25 }} aria-hidden />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography sx={{ fontWeight: 600 }}>
                                        {ticket.fromPlace} → {ticket.toPlace}
                                    </Typography>
                                    <Typography color='text.secondary' sx={{ fontSize: '0.875rem' }}>
                                        {detail || `${ticket.mode} · add the date and times`}
                                    </Typography>
                                    <Typography
                                        sx={{
                                            fontSize: '0.875rem',
                                            mt: 0.25,
                                            color:
                                                ticket.fareType === 'separate' && ticket.adultFare === null
                                                    ? 'warning.dark'
                                                    : 'text.primary'
                                        }}
                                    >
                                        {fareLabel(ticket, { children: childCount })}
                                    </Typography>
                                    {ticket.note ? (
                                        <Typography color='text.secondary' sx={{ fontSize: '0.8125rem' }}>
                                            {ticket.note}
                                        </Typography>
                                    ) : null}
                                </Box>
                                <Stack direction='row' spacing={0.5}>
                                    <Tooltip title='Edit'>
                                        <IconButton
                                            aria-label={`Edit ${ticket.fromPlace} to ${ticket.toPlace}`}
                                            onClick={() => setEditor({ open: true, index, ticket })}
                                            disabled={saving}
                                        >
                                            <EditOutlined fontSize='small' />
                                        </IconButton>
                                    </Tooltip>
                                    <Tooltip title='Remove'>
                                        <IconButton
                                            aria-label={`Remove ${ticket.fromPlace} to ${ticket.toPlace}`}
                                            onClick={() => setRemoving(index)}
                                            disabled={saving}
                                        >
                                            <DeleteOutline fontSize='small' />
                                        </IconButton>
                                    </Tooltip>
                                </Stack>
                            </Box>
                        )
                    })}
                </Box>
            ) : null}

            {extra.count ? (
                <Box sx={{ bgcolor: 'action.hover', borderRadius: 1.5, px: 2, py: 1.25, mb: 2 }}>
                    <Typography sx={{ fontSize: '0.875rem' }}>
                        {extra.priced
                            ? `Priced separately: ${rupees(extra.perAdult)} per ${extra.childDiffers ? 'adult' : 'person'}${
                                  adults + childCount > 1 ? ` · ${rupees(extra.group)} for the group` : ''
                              }. The guest sees a “with ${extra.word}” price under each category.`
                            : `Add the fare of every ticket priced separately to show the guest a “with ${extra.word}” price. Until then the quote says the fare will follow.`}
                    </Typography>
                </Box>
            ) : null}
            {tickets.some(ticket => ticket.fareType === 'included') ? (
                <Typography color='text.secondary' sx={{ fontSize: '0.8125rem', mb: 2 }}>
                    Tickets included in the package are added by “Calculate from rates” (at the fare here, else the rate
                    card’s). If you type the prices yourself, include them.
                </Typography>
            ) : null}

            {ready && suggested.length ? (
                <Box sx={{ mb: 2 }}>
                    <Typography color='text.secondary' sx={{ fontSize: '0.875rem', mb: 1 }}>
                        From the trip details:
                    </Typography>
                    <Stack direction='row' spacing={1} flexWrap='wrap' useFlexGap>
                        {suggested.map(ticket => (
                            <Button
                                key={`${ticket.leg}-${ticket.mode}-${ticket.fromPlace}`}
                                size='small'
                                variant='outlined'
                                startIcon={<Add />}
                                onClick={() => setEditor({ open: true, index: null, ticket })}
                                disabled={saving}
                            >
                                {suggestionLabel(ticket)}
                            </Button>
                        ))}
                    </Stack>
                </Box>
            ) : null}

            <Button
                variant={tickets.length || suggested.length ? 'text' : 'outlined'}
                startIcon={<Add />}
                onClick={() => setEditor({ open: true, index: null, ticket: null })}
                disabled={!ready || saving}
            >
                Add a flight or train
            </Button>

            <TicketEditor
                open={editor.open}
                ticket={editor.ticket}
                isEditing={editor.index !== null}
                childCount={childCount}
                saving={saving}
                onClose={() => setEditor({ open: false, index: null, ticket: null })}
                onSave={onSave}
            />

            <Dialog open={removing !== null} onClose={() => setRemoving(null)} maxWidth='xs' fullWidth>
                <DialogTitle>Remove this ticket?</DialogTitle>
                <DialogContent>
                    <Typography sx={{ fontSize: '0.9375rem' }}>
                        {removing !== null && tickets[removing]
                            ? `${tickets[removing].mode} ${tickets[removing].fromPlace} → ${tickets[removing].toPlace} comes off Quote ${quoteNo}.`
                            : ''}
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ '& .MuiButton-root': { textTransform: 'none' } }}>
                    <Button onClick={() => setRemoving(null)}>Cancel</Button>
                    <Button variant='contained' color='error' onClick={onRemove}>
                        Remove
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    )
}

QuoteTickets.propTypes = {
    leadId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    quoteNo: PropTypes.number.isRequired,
    adults: PropTypes.number,
    childCount: PropTypes.number,
    active: PropTypes.bool
}
