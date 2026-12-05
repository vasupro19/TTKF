import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import {
    Autocomplete,
    Box,
    Button,
    Checkbox,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Grid,
    IconButton,
    InputAdornment,
    Stack,
    TextField,
    Typography,
    useMediaQuery
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { Close } from '@mui/icons-material'
import { ChoicePills } from '../../packages/tripUi/Choice'
import {
    CARRIER_LABEL,
    CLASSES,
    FARE_TYPES,
    MODES,
    NUMBER_LABEL,
    defaultFareType,
    ticketErrors,
    toForm,
    toPayload
} from './tickets'

// ? what a field usually holds, by mode
const CARRIER_HINT = { Flight: 'IndiGo', Train: 'Rajdhani Express' }
const NUMBER_HINT = { Flight: '6E 2134', Train: '12425' }

/**
 * Add or change one flight, train, Volvo, bus or ferry on a quote: where and when, the flight or train, and how the quote treats
 * its fare. `onSave` gets the ticket as the server takes it, and resolves to true once saved.
 */
export default function TicketEditor({
    open,
    ticket = null,
    isEditing = false,
    childCount = 0,
    saving = false,
    onClose,
    onSave
}) {
    const theme = useTheme()
    const phone = useMediaQuery(theme.breakpoints.down('sm'))
    const [form, setForm] = useState(() => toForm(ticket || {}))
    const [tried, setTried] = useState(false)

    useEffect(() => {
        if (!open) return
        setForm(toForm(ticket || {}))
        setTried(false)
    }, [open, ticket])

    const set = (field, value) => setForm(current => ({ ...current, [field]: value }))
    // ? changing the mode on a new ticket moves its fare to that mode's usual treatment, until the agent picks one
    const [fareTouched, setFareTouched] = useState(false)
    useEffect(() => setFareTouched(Boolean(isEditing)), [open, isEditing])
    const setMode = mode => {
        if (!mode) return
        setForm(current => ({ ...current, mode, fareType: fareTouched ? current.fareType : defaultFareType(mode) }))
    }

    const errors = ticketErrors(form)
    const shown = field => (tried ? errors[field] : '')
    const priced = form.fareType !== 'own'
    const fareHint = FARE_TYPES.find(type => type.value === form.fareType)?.hint || ''

    const save = async () => {
        setTried(true)
        if (Object.keys(errors).length) return
        await onSave(toPayload(form))
    }

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullScreen={phone}
            maxWidth='sm'
            fullWidth
            sx={{ '& .MuiButton-root': { textTransform: 'none' }, '& .MuiInputBase-input': { fontSize: '1rem' } }}
        >
            <DialogTitle sx={{ pr: 7 }}>
                {isEditing ? `Edit ${form.mode.toLowerCase()}` : 'Add a flight or train'}
                <IconButton aria-label='Close' onClick={onClose} sx={{ position: 'absolute', right: 12, top: 12 }}>
                    <Close />
                </IconButton>
            </DialogTitle>
            <DialogContent dividers>
                <Stack spacing={3}>
                    <Box>
                        <Typography color='text.secondary' sx={{ fontSize: '0.875rem', mb: 1 }}>
                            Travel by
                        </Typography>
                        <ChoicePills name='Travel by' options={MODES} value={form.mode} onChange={setMode} />
                    </Box>

                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                label='From'
                                value={form.fromPlace}
                                onChange={event => set('fromPlace', event.target.value)}
                                placeholder='Delhi'
                                error={Boolean(shown('fromPlace'))}
                                helperText={shown('fromPlace')}
                                fullWidth
                                inputProps={{ maxLength: 120 }}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                label='To'
                                value={form.toPlace}
                                onChange={event => set('toPlace', event.target.value)}
                                placeholder={form.mode === 'Flight' ? 'Srinagar' : 'Jammu'}
                                error={Boolean(shown('toPlace'))}
                                helperText={shown('toPlace')}
                                fullWidth
                                inputProps={{ maxLength: 120 }}
                            />
                        </Grid>
                        <Grid item xs={12} sm={4}>
                            <TextField
                                label='Date'
                                type='date'
                                value={form.travelDate}
                                onChange={event => set('travelDate', event.target.value)}
                                InputLabelProps={{ shrink: true }}
                                fullWidth
                            />
                        </Grid>
                        <Grid item xs={6} sm={4}>
                            <TextField
                                label='Departs'
                                type='time'
                                value={form.departTime}
                                onChange={event => set('departTime', event.target.value)}
                                InputLabelProps={{ shrink: true }}
                                fullWidth
                            />
                        </Grid>
                        <Grid item xs={6} sm={4}>
                            <TextField
                                label='Arrives'
                                type='time'
                                value={form.arriveTime}
                                onChange={event => set('arriveTime', event.target.value)}
                                InputLabelProps={{ shrink: true }}
                                error={Boolean(shown('arriveTime'))}
                                helperText={shown('arriveTime')}
                                fullWidth
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={Number(form.arriveDays) > 0}
                                        onChange={event => set('arriveDays', event.target.checked ? 1 : 0)}
                                    />
                                }
                                label='Arrives the next day (a night journey)'
                            />
                        </Grid>
                        <Grid item xs={12} sm={5}>
                            <TextField
                                label={CARRIER_LABEL[form.mode] || 'Operator'}
                                value={form.carrier}
                                onChange={event => set('carrier', event.target.value)}
                                placeholder={CARRIER_HINT[form.mode] || ''}
                                fullWidth
                                inputProps={{ maxLength: 80 }}
                            />
                        </Grid>
                        <Grid item xs={6} sm={3}>
                            <TextField
                                label={NUMBER_LABEL[form.mode] || 'Number'}
                                value={form.number}
                                onChange={event => set('number', event.target.value)}
                                placeholder={NUMBER_HINT[form.mode] || ''}
                                fullWidth
                                inputProps={{ maxLength: 20 }}
                            />
                        </Grid>
                        <Grid item xs={6} sm={4}>
                            <Autocomplete
                                freeSolo
                                options={CLASSES[form.mode] || []}
                                inputValue={form.travelClass}
                                onInputChange={(event, value) => set('travelClass', value)}
                                renderInput={params => (
                                    <TextField
                                        // eslint-disable-next-line react/jsx-props-no-spreading
                                        {...params}
                                        label='Class'
                                        inputProps={{ ...params.inputProps, maxLength: 40 }}
                                    />
                                )}
                            />
                        </Grid>
                    </Grid>

                    <Box>
                        <Typography color='text.secondary' sx={{ fontSize: '0.875rem', mb: 1 }}>
                            On the quote
                        </Typography>
                        <ChoicePills
                            name='How the quote shows the fare'
                            options={FARE_TYPES}
                            value={form.fareType}
                            onChange={value => {
                                if (!value) return
                                setFareTouched(true)
                                set('fareType', value)
                            }}
                        />
                        <Typography color='text.secondary' sx={{ fontSize: '0.8125rem', mt: 1 }}>
                            {fareHint}
                        </Typography>
                    </Box>

                    {priced ? (
                        <Grid container spacing={2}>
                            <Grid item xs={6}>
                                <TextField
                                    label='Fare per adult'
                                    value={form.adultFare}
                                    onChange={event => set('adultFare', event.target.value)}
                                    InputProps={{
                                        startAdornment: <InputAdornment position='start'>₹</InputAdornment>,
                                        inputProps: { inputMode: 'decimal' }
                                    }}
                                    error={Boolean(shown('adultFare'))}
                                    helperText={
                                        shown('adultFare') ||
                                        (form.fareType === 'included'
                                            ? 'Leave empty to use the rate card’s fare in the price check'
                                            : 'Leave empty if the fare will follow')
                                    }
                                    fullWidth
                                />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField
                                    label='Fare per child'
                                    value={form.childFare}
                                    onChange={event => set('childFare', event.target.value)}
                                    InputProps={{
                                        startAdornment: <InputAdornment position='start'>₹</InputAdornment>,
                                        inputProps: { inputMode: 'decimal' }
                                    }}
                                    error={Boolean(shown('childFare'))}
                                    helperText={
                                        shown('childFare') ||
                                        (childCount > 0
                                            ? 'Leave empty if a child pays the adult fare'
                                            : 'Only if children travel')
                                    }
                                    fullWidth
                                />
                            </Grid>
                        </Grid>
                    ) : null}

                    <TextField
                        label='Note for the guest (optional)'
                        value={form.note}
                        onChange={event => set('note', event.target.value)}
                        placeholder='15 kg check-in bag · seats not yet confirmed'
                        fullWidth
                        inputProps={{ maxLength: 200 }}
                    />
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={onClose}>Cancel</Button>
                <Button
                    variant='contained'
                    onClick={save}
                    disabled={saving}
                    startIcon={saving ? <CircularProgress size={16} color='inherit' /> : null}
                >
                    {isEditing ? 'Save' : 'Add to quote'}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

TicketEditor.propTypes = {
    open: PropTypes.bool.isRequired,
    ticket: PropTypes.shape({ mode: PropTypes.string }),
    isEditing: PropTypes.bool,
    childCount: PropTypes.number,
    saving: PropTypes.bool,
    onClose: PropTypes.func.isRequired,
    onSave: PropTypes.func.isRequired
}
