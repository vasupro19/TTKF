import { useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { useDispatch } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import {
    Alert,
    Box,
    Button,
    Card,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Grid,
    IconButton,
    MenuItem,
    Skeleton,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography
} from '@mui/material'
import { Add, DeleteOutline, Hotel, PauseCircleOutline, PlayCircleOutline, Search } from '@mui/icons-material'
import { openSnackbar } from '@app/store/slices/snackbar'
import {
    useAddYhmHotelMutation,
    useCancelYhmRequestMutation,
    useGetYhmHotelsQuery,
    useGetYhmRequestsQuery,
    useLazyGetYhmAvailabilityQuery,
    useRemoveYhmHotelMutation,
    useSendYhmRequestMutation,
    useUpdateYhmHotelMutation
} from '@/app/store/slices/api/yhmHotelsSlice'
import { ChannelHeader, EmptyChannel, HowItWorks, StatusPill } from './shared'
import { ago, errorMessage } from './format'

const BRAND = '#7A1F2B'
const STATUS = {
    REQUESTED: { tone: 'warning', label: 'Waiting for hotel' },
    CONFIRMED: { tone: 'success', label: 'Confirmed' },
    CHECKED_IN: { tone: 'info', label: 'Checked in' },
    CHECKED_OUT: { tone: 'neutral', label: 'Stayed' },
    CANCELLED: { tone: 'error', label: 'Cancelled' },
    NO_SHOW: { tone: 'error', label: 'No show' }
}
const inr = n => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
const day = ymd =>
    ymd
        ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
        : ''
const isoToday = () => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const plusDays = (ymd, n) => {
    const d = new Date(`${ymd}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
}

const stateOf = hotel => {
    if (!hotel.active) return { tone: 'neutral', label: 'Paused' }
    if (hotel.lastError) return { tone: 'error', label: 'Key not working' }
    return { tone: 'success', label: 'Connected' }
}

const hotelShape = PropTypes.shape({
    id: PropTypes.number,
    name: PropTypes.string,
    place: PropTypes.string,
    active: PropTypes.bool
})

function HotelCard({ hotel, canManage, notify, onRemove }) {
    const [updateHotel, { isLoading }] = useUpdateYhmHotelMutation()
    const state = stateOf(hotel)
    const toggle = async () => {
        try {
            await updateHotel({ id: hotel.id, active: !hotel.active }).unwrap()
            notify(hotel.active ? `${hotel.name} paused` : `${hotel.name} turned back on`)
        } catch (error) {
            notify(errorMessage(error, 'Couldn’t change the hotel.'), 'error')
        }
    }
    return (
        <Card variant='outlined' sx={{ borderRadius: 3, p: 2, opacity: hotel.active ? 1 : 0.75 }}>
            <Stack direction='row' spacing={1.5} alignItems='flex-start'>
                <Box
                    sx={{
                        width: 40,
                        height: 40,
                        borderRadius: 2,
                        bgcolor: BRAND,
                        color: '#fff',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0
                    }}
                >
                    <Hotel />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700 }} noWrap>
                        {hotel.name}
                    </Typography>
                    <Typography variant='body2' color='text.secondary' noWrap>
                        {[hotel.place, hotel.phone].filter(Boolean).join(' · ') || 'YHM hotel'}
                    </Typography>
                    <Stack direction='row' spacing={1} alignItems='center' sx={{ mt: 1 }}>
                        <StatusPill tone={state.tone} label={state.label} />
                        <Typography variant='caption' color='text.secondary'>
                            key {hotel.keyHint}
                        </Typography>
                    </Stack>
                    {hotel.lastError && (
                        <Typography variant='caption' color='error' sx={{ display: 'block', mt: 0.5 }}>
                            {hotel.lastError}
                        </Typography>
                    )}
                </Box>
                {canManage && (
                    <Stack direction='row'>
                        <Tooltip title={hotel.active ? 'Pause' : 'Turn on'}>
                            <span>
                                <IconButton size='small' onClick={toggle} disabled={isLoading}>
                                    {hotel.active ? (
                                        <PauseCircleOutline fontSize='small' />
                                    ) : (
                                        <PlayCircleOutline fontSize='small' />
                                    )}
                                </IconButton>
                            </span>
                        </Tooltip>
                        <Tooltip title='Remove'>
                            <IconButton size='small' onClick={() => onRemove(hotel)}>
                                <DeleteOutline fontSize='small' />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                )}
            </Stack>
        </Card>
    )
}

HotelCard.propTypes = {
    hotel: hotelShape.isRequired,
    canManage: PropTypes.bool,
    notify: PropTypes.func.isRequired,
    onRemove: PropTypes.func.isRequired
}

function AddHotelDialog({ open, onClose, notify }) {
    const [key, setKey] = useState('')
    const [place, setPlace] = useState('')
    const [error, setError] = useState('')
    const [addHotel, { isLoading }] = useAddYhmHotelMutation()
    const save = async () => {
        setError('')
        try {
            const reply = await addHotel({ key: key.trim(), place: place.trim() || undefined }).unwrap()
            notify(reply.message || 'Hotel connected')
            setKey('')
            setPlace('')
            onClose()
        } catch (e) {
            setError(errorMessage(e, 'Couldn’t connect the hotel.'))
        }
    }
    return (
        <Dialog open={open} onClose={onClose} maxWidth='sm' fullWidth>
            <DialogTitle sx={{ fontWeight: 700 }}>Add a partner hotel</DialogTitle>
            <DialogContent>
                <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                    Ask the hotel for a YHM key. In YHM they create it under Travel agents → Add agency and send it to
                    you.
                </Typography>
                {error && (
                    <Alert severity='error' sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}
                <TextField
                    label='Hotel key'
                    placeholder='yhm_c…'
                    value={key}
                    onChange={e => setKey(e.target.value)}
                    fullWidth
                    sx={{ mb: 2 }}
                    inputProps={{ style: { fontFamily: 'monospace' } }}
                />
                <TextField
                    label='Place (for your team)'
                    placeholder='e.g. Manali'
                    value={place}
                    onChange={e => setPlace(e.target.value)}
                    fullWidth
                />
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button color='inherit' onClick={onClose}>
                    Cancel
                </Button>
                <Button
                    variant='contained'
                    onClick={save}
                    disabled={isLoading || !key.trim()}
                    startIcon={isLoading ? <CircularProgress size={16} color='inherit' /> : null}
                >
                    Connect hotel
                </Button>
            </DialogActions>
        </Dialog>
    )
}

AddHotelDialog.propTypes = {
    open: PropTypes.bool,
    onClose: PropTypes.func.isRequired,
    notify: PropTypes.func.isRequired
}

function RequestDialog({ target, onClose, notify, defaults }) {
    const [form, setForm] = useState({
        rooms: 1,
        guestName: defaults.guest || '',
        guestPhone: defaults.phone || '',
        notes: ''
    })
    const [error, setError] = useState('')
    const [send, { isLoading }] = useSendYhmRequestMutation()
    const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
    if (!target) return null
    const { hotel, type, search } = target
    const submit = async () => {
        setError('')
        try {
            const reply = await send({
                id: hotel.id,
                roomTypeId: type.roomTypeId,
                roomTypeName: type.name,
                checkIn: search.checkIn,
                checkOut: search.checkOut,
                rooms: Number(form.rooms),
                adults: Number(search.adults),
                children: Number(search.children || 0),
                guest: { name: form.guestName.trim(), phone: form.guestPhone.trim() || undefined },
                leadId: defaults.leadId || undefined,
                notes: form.notes.trim() || undefined
            }).unwrap()
            notify(reply.message || 'Request sent')
            onClose(true)
        } catch (e) {
            setError(errorMessage(e, 'Couldn’t send the request.'))
        }
    }
    return (
        <Dialog open onClose={() => onClose(false)} maxWidth='sm' fullWidth>
            <DialogTitle sx={{ fontWeight: 700 }}>
                Request {type.name} at {hotel.name}
            </DialogTitle>
            <DialogContent>
                <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                    {day(search.checkIn)} to {day(search.checkOut)} · {search.adults} adult
                    {search.adults > 1 ? 's' : ''} · {inr(type.total)} per room with GST. The hotel gets it on hold and
                    confirms it.
                </Typography>
                {error && (
                    <Alert severity='error' sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}
                <Grid container spacing={2}>
                    <Grid item xs={12} sm={8}>
                        <TextField
                            label='Guest name'
                            value={form.guestName}
                            onChange={set('guestName')}
                            fullWidth
                            required
                        />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                        <TextField select label='Rooms' value={form.rooms} onChange={set('rooms')} fullWidth>
                            {Array.from({ length: Math.max(1, Math.min(10, type.available)) }, (_, i) => (
                                <MenuItem key={i + 1} value={i + 1}>
                                    {i + 1}
                                </MenuItem>
                            ))}
                        </TextField>
                    </Grid>
                    <Grid item xs={12}>
                        <TextField
                            label='Guest mobile (optional)'
                            value={form.guestPhone}
                            onChange={set('guestPhone')}
                            fullWidth
                        />
                    </Grid>
                    <Grid item xs={12}>
                        <TextField
                            label='Note for the hotel (optional)'
                            value={form.notes}
                            onChange={set('notes')}
                            fullWidth
                            multiline
                            minRows={2}
                            placeholder='Meal plan, arrival time, honeymoon decoration…'
                        />
                    </Grid>
                </Grid>
                {defaults.leadId && (
                    <Typography variant='caption' color='text.secondary' sx={{ display: 'block', mt: 1 }}>
                        Linked to lead #{defaults.leadId}
                    </Typography>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button color='inherit' onClick={() => onClose(false)}>
                    Cancel
                </Button>
                <Button variant='contained' onClick={submit} disabled={isLoading || !form.guestName.trim()}>
                    {isLoading ? 'Sending…' : `Send request · ${inr(type.total * form.rooms)}`}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

RequestDialog.propTypes = {
    target: PropTypes.shape({
        hotel: hotelShape,
        type: PropTypes.shape({ roomTypeId: PropTypes.number }),
        search: PropTypes.shape({ checkIn: PropTypes.string })
    }),
    onClose: PropTypes.func.isRequired,
    notify: PropTypes.func.isRequired,
    defaults: PropTypes.shape({ leadId: PropTypes.number, guest: PropTypes.string, phone: PropTypes.string })
}

function PartnerHotels() {
    const dispatch = useDispatch()
    const [params] = useSearchParams()
    const defaults = useMemo(
        () => ({
            leadId: params.get('leadId') ? Number(params.get('leadId')) : null,
            guest: params.get('guest') || '',
            phone: params.get('phone') || ''
        }),
        [params]
    )
    const { data, isLoading, isError, refetch } = useGetYhmHotelsQuery()
    const requests = useGetYhmRequestsQuery(defaults.leadId ? { leadId: defaults.leadId } : {})
    const [removeHotel] = useRemoveYhmHotelMutation()
    const [cancelRequest] = useCancelYhmRequestMutation()
    const [fetchAvailability, availability] = useLazyGetYhmAvailabilityQuery()
    const [adding, setAdding] = useState(false)
    const [removal, setRemoval] = useState(null)
    const [target, setTarget] = useState(null)
    const [search, setSearch] = useState({
        hotelId: '',
        checkIn: plusDays(isoToday(), 7),
        checkOut: plusDays(isoToday(), 9),
        adults: 2,
        children: 0
    })

    const info = data?.data || {}
    const hotels = info.hotels || []
    const activeHotels = hotels.filter(h => h.active)
    const chosen = hotels.find(h => h.id === Number(search.hotelId)) || activeHotels[0]

    const notify = (message, color = 'success') =>
        dispatch(
            openSnackbar({
                open: true,
                message,
                variant: 'alert',
                alert: { color },
                anchorOrigin: { vertical: 'top', horizontal: 'right' }
            })
        )

    const check = async () => {
        if (!chosen) return
        try {
            await fetchAvailability({ id: chosen.id, checkIn: search.checkIn, checkOut: search.checkOut }).unwrap()
        } catch (e) {
            notify(errorMessage(e, 'Couldn’t get rooms from the hotel.'), 'error')
        }
    }

    const confirmRemove = async () => {
        try {
            await removeHotel(removal.id).unwrap()
            notify(`${removal.name} removed`)
        } catch (e) {
            notify(errorMessage(e, 'Couldn’t remove the hotel.'), 'error')
        }
        setRemoval(null)
    }

    const cancel = async r => {
        try {
            await cancelRequest(r.id).unwrap()
            notify('Request cancelled at the hotel')
        } catch (e) {
            notify(errorMessage(e, 'Couldn’t cancel.'), 'error')
        }
    }

    const set = k => e => setSearch(s => ({ ...s, [k]: e.target.value }))
    const result = availability.data?.data
    const resultFor = availability.originalArgs

    return (
        <Stack spacing={3} sx={{ pb: 4 }}>
            <ChannelHeader
                icon={<Hotel sx={{ fontSize: 28 }} />}
                color={BRAND}
                title='Partner hotels'
                subtitle='Hotels that run YHM share their live rooms and rates with you. Check what is free, see the real price with GST, and send a booking request the hotel confirms in its own system.'
                action={
                    info.canManage && hotels.length ? (
                        <Button variant='contained' startIcon={<Add />} onClick={() => setAdding(true)}>
                            Add hotel
                        </Button>
                    ) : null
                }
            />

            {info.setUp === false && (
                <Alert severity='warning'>
                    Partner hotels are not set up on the server yet. Ask your administrator to run the update.
                </Alert>
            )}
            {info.encryptionReady === false && (
                <Alert severity='warning'>
                    The server can’t store hotel keys safely yet. Ask your administrator to set
                    CREDENTIAL_ENCRYPTION_KEY.
                </Alert>
            )}
            {isError && (
                <Alert severity='error' action={<Button onClick={refetch}>Retry</Button>}>
                    Couldn’t load your partner hotels.
                </Alert>
            )}
            {defaults.leadId && (
                <Alert severity='info'>Requests you send here are linked to lead #{defaults.leadId}.</Alert>
            )}

            {isLoading && <Skeleton variant='rounded' height={96} />}
            {!isLoading && hotels.length === 0 && (
                <EmptyChannel
                    icon={<Hotel sx={{ fontSize: 36 }} />}
                    title='No partner hotels yet'
                    text='When a hotel on YHM gives you a key, add it here to see its live rooms and send booking requests.'
                    action={
                        info.canManage ? (
                            <Button variant='contained' startIcon={<Add />} onClick={() => setAdding(true)}>
                                Add hotel
                            </Button>
                        ) : null
                    }
                />
            )}
            {hotels.length > 0 && (
                <Grid container spacing={2}>
                    {hotels.map(h => (
                        <Grid item xs={12} md={6} lg={4} key={h.id}>
                            <HotelCard hotel={h} canManage={info.canManage} notify={notify} onRemove={setRemoval} />
                        </Grid>
                    ))}
                </Grid>
            )}

            {activeHotels.length > 0 && (
                <Card variant='outlined' sx={{ borderRadius: 3, p: { xs: 2, sm: 2.5 } }}>
                    <Typography variant='h5' sx={{ fontWeight: 700, mb: 2 }}>
                        Check rooms
                    </Typography>
                    <Grid container spacing={2} alignItems='center'>
                        <Grid item xs={12} md={4}>
                            <TextField
                                select
                                label='Hotel'
                                value={chosen?.id || ''}
                                onChange={set('hotelId')}
                                fullWidth
                                size='small'
                            >
                                {activeHotels.map(h => (
                                    <MenuItem key={h.id} value={h.id}>
                                        {h.name}
                                        {h.place ? ` · ${h.place}` : ''}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                        <Grid item xs={6} md={2}>
                            <TextField
                                type='date'
                                label='Check-in'
                                value={search.checkIn}
                                onChange={set('checkIn')}
                                fullWidth
                                size='small'
                                InputLabelProps={{ shrink: true }}
                            />
                        </Grid>
                        <Grid item xs={6} md={2}>
                            <TextField
                                type='date'
                                label='Check-out'
                                value={search.checkOut}
                                onChange={set('checkOut')}
                                fullWidth
                                size='small'
                                InputLabelProps={{ shrink: true }}
                            />
                        </Grid>
                        <Grid item xs={6} md={1.5}>
                            <TextField
                                type='number'
                                label='Adults'
                                value={search.adults}
                                onChange={set('adults')}
                                fullWidth
                                size='small'
                                inputProps={{ min: 1 }}
                            />
                        </Grid>
                        <Grid item xs={6} md={2.5}>
                            <Button
                                fullWidth
                                variant='contained'
                                startIcon={
                                    availability.isFetching ? (
                                        <CircularProgress size={16} color='inherit' />
                                    ) : (
                                        <Search />
                                    )
                                }
                                onClick={check}
                                disabled={
                                    availability.isFetching || !search.checkIn || search.checkOut <= search.checkIn
                                }
                            >
                                Check rooms
                            </Button>
                        </Grid>
                    </Grid>

                    {result && resultFor && (
                        <Box sx={{ mt: 2.5, overflowX: 'auto' }}>
                            <Typography variant='body2' color='text.secondary' sx={{ mb: 1 }}>
                                {hotels.find(h => h.id === resultFor.id)?.name}: {day(result.checkIn)} to{' '}
                                {day(result.checkOut)}, {result.nights} night{result.nights > 1 ? 's' : ''}. Prices are
                                per room, live from the hotel.
                            </Typography>
                            <Table size='small'>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Room type</TableCell>
                                        <TableCell align='right'>Free rooms</TableCell>
                                        <TableCell align='right'>Room total</TableCell>
                                        <TableCell align='right'>GST</TableCell>
                                        <TableCell align='right'>Total per room</TableCell>
                                        <TableCell />
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {result.roomTypes.map(t => (
                                        <TableRow key={t.roomTypeId} hover>
                                            <TableCell>
                                                <Typography sx={{ fontWeight: 600 }}>{t.name}</Typography>
                                                <Typography variant='caption' color='text.secondary'>
                                                    up to {t.maxAdults} adults
                                                </Typography>
                                            </TableCell>
                                            <TableCell align='right'>
                                                {t.available ? t.available : <Chip size='small' label='Full' />}
                                            </TableCell>
                                            <TableCell align='right'>{inr(t.roomTotal)}</TableCell>
                                            <TableCell align='right'>{inr(t.gst)}</TableCell>
                                            <TableCell align='right' sx={{ fontWeight: 700 }}>
                                                {inr(t.total)}
                                            </TableCell>
                                            <TableCell align='right'>
                                                <Button
                                                    size='small'
                                                    variant='outlined'
                                                    disabled={!t.available}
                                                    onClick={() =>
                                                        setTarget({
                                                            hotel: hotels.find(h => h.id === resultFor.id),
                                                            type: t,
                                                            search: {
                                                                ...search,
                                                                checkIn: resultFor.checkIn,
                                                                checkOut: resultFor.checkOut
                                                            }
                                                        })
                                                    }
                                                >
                                                    Request
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                    )}
                </Card>
            )}

            {(requests.data?.data || []).length > 0 && (
                <Card variant='outlined' sx={{ borderRadius: 3, p: { xs: 2, sm: 2.5 } }}>
                    <Stack direction='row' justifyContent='space-between' alignItems='center' sx={{ mb: 1.5 }}>
                        <Typography variant='h5' sx={{ fontWeight: 700 }}>
                            Booking requests
                        </Typography>
                        <Button size='small' onClick={requests.refetch} disabled={requests.isFetching}>
                            {requests.isFetching ? 'Checking…' : 'Check status'}
                        </Button>
                    </Stack>
                    <Box sx={{ overflowX: 'auto' }}>
                        <Table size='small'>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Hotel</TableCell>
                                    <TableCell>Guest</TableCell>
                                    <TableCell>Stay</TableCell>
                                    <TableCell>Rooms</TableCell>
                                    <TableCell align='right'>Total</TableCell>
                                    <TableCell>Status</TableCell>
                                    <TableCell />
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {requests.data.data.map(r => {
                                    const st = STATUS[r.status] || { tone: 'neutral', label: r.status }
                                    return (
                                        <TableRow key={r.id} hover>
                                            <TableCell>
                                                <Typography sx={{ fontWeight: 600 }}>{r.hotelName}</Typography>
                                                <Typography variant='caption' color='text.secondary'>
                                                    {r.bookingNumbers.split(',').join(', ')}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                {r.guestName}
                                                {r.leadId ? (
                                                    <Typography
                                                        variant='caption'
                                                        color='text.secondary'
                                                        sx={{ display: 'block' }}
                                                    >
                                                        lead #{r.leadId}
                                                    </Typography>
                                                ) : null}
                                            </TableCell>
                                            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                                {day(r.checkIn)} – {day(r.checkOut)}
                                            </TableCell>
                                            <TableCell>
                                                {r.rooms} × {r.roomTypeName}
                                            </TableCell>
                                            <TableCell align='right'>{r.total ? inr(r.total) : '—'}</TableCell>
                                            <TableCell>
                                                <StatusPill tone={st.tone} label={st.label} />
                                                <Typography
                                                    variant='caption'
                                                    color='text.secondary'
                                                    sx={{ display: 'block' }}
                                                >
                                                    {r.createdByName ? `${r.createdByName}, ` : ''}
                                                    {ago(r.createdAt)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align='right'>
                                                {['REQUESTED', 'CONFIRMED'].includes(r.status) && (
                                                    <Button size='small' color='error' onClick={() => cancel(r)}>
                                                        Cancel
                                                    </Button>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </Box>
                </Card>
            )}

            <Box>
                <Typography variant='h5' sx={{ fontWeight: 700, mb: 1.5 }}>
                    How it works
                </Typography>
                <HowItWorks
                    steps={[
                        {
                            title: 'The hotel gives you a key',
                            text: 'Hotels on YHM create one for your agency under Travel agents and send it to you.'
                        },
                        {
                            title: 'Check live rooms and rates',
                            text: 'See what is free for the guest’s dates and the real price with GST, straight from the hotel.'
                        },
                        {
                            title: 'Send a booking request',
                            text: 'It lands in the hotel’s YHM on hold. When they confirm, the status here changes to Confirmed.'
                        }
                    ]}
                />
            </Box>

            <AddHotelDialog open={adding} onClose={() => setAdding(false)} notify={notify} />
            <RequestDialog
                key={target ? `${target.hotel.id}-${target.type.roomTypeId}` : 'none'}
                target={target}
                defaults={defaults}
                notify={notify}
                onClose={sent => {
                    setTarget(null)
                    if (sent) check()
                }}
            />

            <Dialog open={Boolean(removal)} onClose={() => setRemoval(null)} maxWidth='xs' fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Remove {removal?.name}?</DialogTitle>
                <DialogContent>
                    <Typography variant='body2' color='text.secondary'>
                        Your team will no longer see its rooms or send requests. Requests already sent stay with the
                        hotel. You can add it again with a key.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setRemoval(null)} color='inherit'>
                        Keep it
                    </Button>
                    <Button variant='contained' color='error' onClick={confirmRemove}>
                        Remove hotel
                    </Button>
                </DialogActions>
            </Dialog>
        </Stack>
    )
}

export default PartnerHotels
