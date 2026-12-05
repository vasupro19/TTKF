import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { useFormik } from 'formik'
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Collapse,
    FormControlLabel,
    Grid,
    MenuItem,
    Stack,
    TextField,
    Typography
} from '@mui/material'
import { ExpandLess, ExpandMore } from '@mui/icons-material'
import CustomButton from '@core/components/extended/CustomButton'
import { ChoicePills } from '../packages/tripUi/Choice'
import {
    CONTACT_STATUS,
    HOTEL_CATEGORIES,
    LEAD_QUALITY,
    MEAL_PLANS,
    TRAVEL_WAYS,
    TRIP_TYPES,
    arrivalLine,
    arriveWords,
    canRunOvernight,
    departureLine,
    hasMoreDetails,
    isTicketWay,
    leaveWords,
    suggestedRooms,
    swappedTicketPlaces,
    validateTripDetails
} from './tripDetails'
import useVehicles from '../../vehicles/useVehicles'
import PlacesField from '../leads/PlacesField'

const formikShape = PropTypes.shape({
    values: PropTypes.objectOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
    errors: PropTypes.objectOf(PropTypes.string),
    touched: PropTypes.objectOf(PropTypes.bool),
    submitCount: PropTypes.number,
    handleChange: PropTypes.func,
    handleBlur: PropTypes.func,
    setFieldValue: PropTypes.func
})

function SectionTitle({ children, optional = false }) {
    return (
        <Typography component='h3' sx={{ fontSize: '1rem', fontWeight: 600, mb: 1.5 }}>
            {children}
            {optional ? (
                <Typography
                    component='span'
                    color='text.secondary'
                    sx={{ fontWeight: 400, ml: 1, fontSize: '0.875rem' }}
                >
                    optional
                </Typography>
            ) : null}
        </Typography>
    )
}

SectionTitle.propTypes = { children: PropTypes.node.isRequired, optional: PropTypes.bool }

function Field({
    formik,
    name,
    label,
    type = 'text',
    required = false,
    helper = '',
    placeholder = '',
    multiline = false,
    onChange = null
}) {
    const message = formik.touched[name] || formik.submitCount > 0 ? formik.errors[name] : ''
    const isCount = type === 'number'
    return (
        <TextField
            fullWidth
            id={`trip-${name}`}
            name={name}
            label={label}
            type={type}
            required={required}
            value={formik.values[name] ?? ''}
            onChange={onChange || formik.handleChange}
            onBlur={formik.handleBlur}
            error={Boolean(message)}
            helperText={message || helper || undefined}
            placeholder={placeholder}
            multiline={multiline}
            minRows={multiline ? 2 : undefined}
            InputLabelProps={type === 'date' ? { shrink: true } : undefined}
            inputProps={isCount ? { min: 0, max: 99, inputMode: 'numeric' } : undefined}
        />
    )
}

Field.propTypes = {
    formik: formikShape.isRequired,
    name: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    type: PropTypes.string,
    required: PropTypes.bool,
    helper: PropTypes.string,
    placeholder: PropTypes.string,
    multiline: PropTypes.bool,
    onChange: PropTypes.func
}

function Choice({ formik, name, label, options, onChange = null }) {
    return (
        <Box>
            <Typography color='text.secondary' sx={{ fontSize: '0.875rem', mb: 1 }}>
                {label}
            </Typography>
            <ChoicePills
                name={label}
                options={options}
                value={String(formik.values[name] ?? '')}
                onChange={onChange || (value => formik.setFieldValue(name, value))}
            />
        </Box>
    )
}

Choice.propTypes = {
    formik: formikShape.isRequired,
    name: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    options: PropTypes.arrayOf(PropTypes.shape({ value: PropTypes.string, label: PropTypes.string })).isRequired,
    onChange: PropTypes.func
}

const filled = value => value !== null && value !== undefined && String(value).trim() !== ''

// ? what the itinerary will make of the answers, in one line under them
function JourneyLine({ children }) {
    if (!children) return null
    return (
        <Typography
            color='text.secondary'
            sx={{ fontSize: '0.8125rem', mt: 1, px: 1.5, py: 1, borderRadius: 1, bgcolor: 'action.hover' }}
        >
            {children}
        </Typography>
    )
}

JourneyLine.propTypes = { children: PropTypes.node }

/**
 * One way of the trip: how the guest travels, then its places side by side as the ticket reads them ("Flying from" →
 * "Lands at"), the night on board for a Volvo or train, and what the itinerary will make of it.
 */
function TravelWay({ formik, label, way, overnight, words, fields, line, toHelper, fromHelper }) {
    const ticket = isTicketWay(formik.values[way])
    // ? a flight has no night on board: choosing one clears the box
    const choose = value => {
        formik.setFieldValue(way, value)
        if (!canRunOvernight(value)) formik.setFieldValue(overnight, '')
    }
    const [fromField, toField] = fields
    return (
        <Box>
            <Choice formik={formik} name={way} label={label} options={TRAVEL_WAYS} onChange={choose} />
            <Grid container spacing={2} sx={{ mt: 0.25 }}>
                {words.from && fromField ? (
                    <Grid item xs={12} sm={words.to && toField ? 6 : 12}>
                        <Field
                            formik={formik}
                            name={fromField}
                            label={words.from}
                            placeholder={words.fromHint}
                            helper={ticket ? fromHelper : ''}
                        />
                    </Grid>
                ) : null}
                {words.to && toField ? (
                    <Grid item xs={12} sm={words.from && fromField ? 6 : 12}>
                        <Field
                            formik={formik}
                            name={toField}
                            label={words.to}
                            placeholder={words.toHint}
                            helper={ticket ? toHelper : ''}
                        />
                    </Grid>
                ) : null}
            </Grid>
            {canRunOvernight(formik.values[way]) ? (
                <FormControlLabel
                    sx={{ mt: 0.5 }}
                    control={
                        <Checkbox
                            checked={formik.values[overnight] === 'yes'}
                            onChange={event => formik.setFieldValue(overnight, event.target.checked ? 'yes' : '')}
                        />
                    }
                    label='Overnight journey: the night is spent on board'
                />
            ) : null}
            <JourneyLine>{line}</JourneyLine>
        </Box>
    )
}

TravelWay.propTypes = {
    formik: formikShape.isRequired,
    label: PropTypes.string.isRequired,
    way: PropTypes.string.isRequired,
    overnight: PropTypes.string.isRequired,
    words: PropTypes.shape({
        from: PropTypes.string,
        fromHint: PropTypes.string,
        to: PropTypes.string,
        toHint: PropTypes.string
    }).isRequired,
    fields: PropTypes.arrayOf(PropTypes.string).isRequired,
    line: PropTypes.string,
    toHelper: PropTypes.string,
    fromHelper: PropTypes.string
}

/**
 * How the guest gets there and back. Arriving: where they set off and where the ticket ends (the cab meets them there).
 * Leaving: where the cab drops them to board, and where the ticket goes. By cab, one place each way.
 */
function GettingThere({ formik, firstPlace, lastPlace }) {
    const { values } = formik
    const arriving = isTicketWay(values.arriveBy)
    const leaving = isTicketWay(values.leaveBy)
    // ? a guest does not fly from the trip's own first place, nor home to its last: those two were typed the wrong way round
    const swapped = swappedTicketPlaces(values, { first: firstPlace, last: lastPlace })
    const swap = (a, b) => {
        formik.setFieldValue(a, values[b] ?? '')
        formik.setFieldValue(b, values[a] ?? '')
    }
    const way = value => String(value || '').toLowerCase()
    return (
        <Stack spacing={3}>
            {swapped.arrive ? (
                <Alert
                    severity='warning'
                    action={
                        <Button color='inherit' size='small' onClick={() => swap('pickupLocation', 'arrivePoint')}>
                            Swap them
                        </Button>
                    }
                >
                    The {way(values.arriveBy)} seems to leave from {firstPlace}, the trip’s first place. Did you mean
                    from {String(values.arrivePoint).trim()} to {String(values.pickupLocation).trim()}?
                </Alert>
            ) : null}
            {swapped.goesNowhere ? (
                <Alert
                    severity='warning'
                    action={
                        <Button color='inherit' size='small' onClick={() => formik.setFieldValue('dropLocation', '')}>
                            Clear it
                        </Button>
                    }
                >
                    The {way(values.leaveBy)} home goes to {String(values.dropLocation).trim()}, where the trip ends.
                    Where does the guest go home to?
                    {filled(values.pickupLocation) && arriving
                        ? ` Left empty, it’s back to ${String(values.pickupLocation).trim()}.`
                        : ''}
                </Alert>
            ) : null}
            {swapped.leave ? (
                <Alert
                    severity='warning'
                    action={
                        <Button color='inherit' size='small' onClick={() => swap('leavePoint', 'dropLocation')}>
                            Swap them
                        </Button>
                    }
                >
                    The {way(values.leaveBy)} home seems to go to {lastPlace}, the trip’s last place. Did you mean from{' '}
                    {String(values.dropLocation).trim()} to {String(values.leavePoint).trim()}?
                </Alert>
            ) : null}
            <TravelWay
                formik={formik}
                label='Arrives by'
                way='arriveBy'
                overnight='arriveOvernight'
                words={arriveWords(values.arriveBy)}
                fields={['pickupLocation', arriving ? 'arrivePoint' : null]}
                fromHelper='Where the guest sets off'
                toHelper={
                    firstPlace ? `Our cab meets the guest here. Empty: ${firstPlace}` : 'Our cab meets the guest here'
                }
                line={arrivalLine(values, firstPlace)}
            />
            <TravelWay
                formik={formik}
                label='Goes home by'
                way='leaveBy'
                overnight='leaveOvernight'
                words={leaveWords(values.leaveBy)}
                fields={[leaving ? 'leavePoint' : null, 'dropLocation']}
                fromHelper={
                    lastPlace ? `Our cab drops the guest here. Empty: ${lastPlace}` : 'Our cab drops the guest here'
                }
                toHelper={
                    filled(values.pickupLocation) && arriving
                        ? `Empty: back to ${String(values.pickupLocation).trim()}`
                        : ''
                }
                line={departureLine(values, lastPlace)}
            />
        </Stack>
    )
}

GettingThere.propTypes = {
    formik: formikShape.isRequired,
    firstPlace: PropTypes.string,
    lastPlace: PropTypes.string
}

/**
 * The guest's vehicle, from the agency's list (the Vehicles screen). A vehicle saved before the list changed (e.g. "Hatchback") still
 * shows, so opening an older trip doesn't blank it.
 */
function VehicleSelect({ formik }) {
    // ? the agency's own vehicles (Vehicles screen); the built-in list until the server has it
    const { choices } = useVehicles()
    const value = String(formik.values.taxiType ?? '')
    const options =
        value && !choices.some(option => option.value === value) ? [{ value, label: value }, ...choices] : choices
    return (
        <TextField
            select
            label='Vehicle'
            name='taxiType'
            value={value}
            onChange={event => formik.setFieldValue('taxiType', event.target.value)}
            sx={{ maxWidth: 320 }}
            fullWidth
        >
            <MenuItem value=''>
                <em>Not decided</em>
            </MenuItem>
            {options.map(option => (
                <MenuItem key={option.value} value={option.value}>
                    {option.label}
                </MenuItem>
            ))}
        </TextField>
    )
}

VehicleSelect.propTypes = { formik: formikShape.isRequired }

/**
 * Step 1 after a lead is verified: the trip in a few answers. Adults and the start date are the only
 * required ones — enough to quote — and the rest waits behind "More details" until the guest says it.
 */
// ? one empty list for every render: a new [] each time would reset the places the agent is typing
const NO_PLACES = []

function TripDetailsStep({
    initialValues,
    isNew,
    onSave,
    saving = false,
    error = '',
    enquiry = '',
    places: savedPlaces = NO_PLACES,
    placeOptions = []
}) {
    // ? the places the guest wants, saved on the lead with the trip details
    const [places, setPlaces] = useState(savedPlaces)
    useEffect(() => setPlaces(savedPlaces), [savedPlaces])
    const [showMore, setShowMore] = useState(() => hasMoreDetails(initialValues))
    // ? rooms follow the party size (two adults to a room) until the agent sets them
    const [roomsSetByAgent, setRoomsSetByAgent] = useState(() => filled(initialValues.rooms))

    const formik = useFormik({
        initialValues,
        enableReinitialize: true,
        validate: validateTripDetails,
        validateOnChange: false,
        onSubmit: values => onSave(values, places)
    })

    useEffect(() => {
        setShowMore(open => open || hasMoreDetails(initialValues))
        setRoomsSetByAgent(filled(initialValues.rooms))
    }, [initialValues])

    const onAdultsChange = event => {
        formik.handleChange(event)
        if (!roomsSetByAgent) formik.setFieldValue('rooms', suggestedRooms(event.target.value))
    }

    const onRoomsChange = event => {
        setRoomsSetByAgent(true)
        formik.handleChange(event)
    }

    const roomsSuggested = !roomsSetByAgent && filled(formik.values.rooms)
    // ? where a ticket with no place of its own ends (the first place) or starts (the last)
    const named = (places || []).map(place => String(place?.name || '').trim()).filter(Boolean)
    const firstPlace = named[0] || ''
    const lastPlace = named[named.length - 1] || ''

    return (
        <Box component='form' noValidate onSubmit={formik.handleSubmit} sx={{ maxWidth: 760 }}>
            <Typography component='h2' sx={{ fontSize: { xs: '1.375rem', md: '1.625rem' }, fontWeight: 600 }}>
                Trip details
            </Typography>
            <Typography color='text.secondary' sx={{ fontSize: '1rem', mt: 0.75, mb: 4 }}>
                Only the number of adults and the start date are needed to build a quote. Add the rest whenever the
                guest tells you.
            </Typography>

            {String(enquiry || '').trim() ? (
                // ? what the guest wrote (Facebook form answers, the email) — so it is read here, not typed again
                <Box
                    component='section'
                    aria-label='The guest’s enquiry'
                    sx={{
                        mb: 4,
                        p: 2,
                        borderRadius: 2,
                        bgcolor: 'grey.50',
                        border: '1px solid',
                        borderColor: 'divider'
                    }}
                >
                    <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'text.secondary', mb: 0.5 }}>
                        The guest’s enquiry
                    </Typography>
                    <Typography
                        sx={{ fontSize: '0.9375rem', whiteSpace: 'pre-line', maxHeight: 180, overflowY: 'auto' }}
                    >
                        {String(enquiry).trim()}
                    </Typography>
                </Box>
            ) : null}

            <Stack spacing={4}>
                <Box>
                    <SectionTitle>Who’s travelling</SectionTitle>
                    <Grid container spacing={2}>
                        <Grid item xs={4} sm={3}>
                            <Field
                                formik={formik}
                                name='adults'
                                label='Adults'
                                type='number'
                                required
                                onChange={onAdultsChange}
                            />
                        </Grid>
                        <Grid item xs={4} sm={3}>
                            <Field formik={formik} name='children' label='Children' type='number' />
                        </Grid>
                        <Grid item xs={4} sm={3}>
                            <Field
                                formik={formik}
                                name='rooms'
                                label='Rooms'
                                type='number'
                                onChange={onRoomsChange}
                                helper={roomsSuggested ? 'Suggested' : ''}
                            />
                        </Grid>
                    </Grid>
                </Box>

                <Box>
                    <SectionTitle>When</SectionTitle>
                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                            <Field formik={formik} name='pickupDate' label='Start date' type='date' required />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Field formik={formik} name='dropDate' label='End date' type='date' />
                        </Grid>
                    </Grid>
                </Box>

                <Box>
                    <SectionTitle optional>Where to</SectionTitle>
                    <PlacesField
                        value={places}
                        onChange={setPlaces}
                        options={placeOptions}
                        helperText='The places the guest wants, in order. “Create package with AI” plans from these.'
                    />
                </Box>

                <Box>
                    <SectionTitle optional>Getting there and back</SectionTitle>
                    <GettingThere formik={formik} firstPlace={firstPlace} lastPlace={lastPlace} />
                </Box>

                <Box>
                    <SectionTitle optional>Stay</SectionTitle>
                    <Stack spacing={2.5}>
                        <Choice formik={formik} name='packageType' label='Hotel category' options={HOTEL_CATEGORIES} />
                        <Choice formik={formik} name='foodPlan' label='Meals' options={MEAL_PLANS} />
                    </Stack>
                </Box>

                <Box>
                    <Button
                        onClick={() => setShowMore(open => !open)}
                        endIcon={showMore ? <ExpandLess /> : <ExpandMore />}
                        aria-expanded={showMore}
                        aria-controls='trip-more-details'
                        sx={{ px: 0.5, color: 'text.secondary', textTransform: 'none', fontSize: '0.9375rem' }}
                    >
                        More details
                    </Button>
                    <Typography color='text.secondary' sx={{ fontSize: '0.8125rem', px: 0.5 }}>
                        Guest’s home state, vehicle, trip type, extra beds, lead quality, notes
                    </Typography>
                    <Collapse in={showMore}>
                        <Stack id='trip-more-details' spacing={2.5} sx={{ pt: 3 }}>
                            <Box sx={{ maxWidth: { sm: '50%' } }}>
                                <Field
                                    formik={formik}
                                    name='originState'
                                    label='Guest is from'
                                    placeholder='State or city'
                                />
                            </Box>
                            <Choice formik={formik} name='tourType' label='Trip type' options={TRIP_TYPES} />
                            <VehicleSelect formik={formik} />
                            <Box sx={{ maxWidth: 180 }}>
                                <Field formik={formik} name='extraBedding' label='Extra beds' type='number' />
                            </Box>
                            <Choice formik={formik} name='contactQuality' label='Lead quality' options={LEAD_QUALITY} />
                            <Choice
                                formik={formik}
                                name='contactStatus'
                                label='Contact status'
                                options={CONTACT_STATUS}
                            />
                            <Field formik={formik} name='leadRemarks' label='Notes' multiline />
                        </Stack>
                    </Collapse>
                </Box>

                <Box>
                    {error ? (
                        <Typography color='error' role='alert' sx={{ fontSize: '0.9375rem', mb: 2 }}>
                            {error}
                        </Typography>
                    ) : null}
                    <CustomButton type='submit' loading={saving} sx={{ px: 4, textTransform: 'none' }}>
                        {isNew ? 'Save and build the itinerary' : 'Save and go to the itinerary'}
                    </CustomButton>
                </Box>
            </Stack>
        </Box>
    )
}

TripDetailsStep.propTypes = {
    initialValues: PropTypes.objectOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])).isRequired,
    isNew: PropTypes.bool.isRequired,
    onSave: PropTypes.func.isRequired,
    saving: PropTypes.bool,
    error: PropTypes.string,
    enquiry: PropTypes.string,
    places: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string, nights: PropTypes.number })),
    placeOptions: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string, group: PropTypes.string }))
}

export default TripDetailsStep
