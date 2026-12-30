import React from 'react';
import {
    Box,
    Button,
    Checkbox,
    FormControlLabel,
    IconButton,
    Popover,
    Stack,
    Tab,
    Tabs,
    TextField,
    Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AccessTime from '@mui/icons-material/AccessTime';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import { I18n } from '@iobroker/gui-components';

export type TimeRange =
    | { mode: 'recent'; hours: number }
    | { mode: 'relative'; hours: number; endHours: number }
    | { mode: 'fixed'; fromMs: number; toMs: number };

const HOUR = 3_600_000;

function localDate(ms: number): string {
    const date = new Date(ms);
    return new Date(ms - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function formatInterval(start: number, end: number): string {
    const format = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });
    return format.formatRange(start, end);
}

function rangeLabel(range: TimeRange): string {
    switch (range.mode) {
        case 'recent':
            return I18n.t('Last %s h', range.hours);
        case 'relative':
            return I18n.t('%s h to %s h ago', range.hours, range.endHours);
        case 'fixed':
            return formatInterval(range.fromMs, range.toMs);
    }
}

interface FilterProps {
    label: string;
    summary: string;
    disabled?: boolean;
    onRemove?: () => void;
    icon?: React.ReactNode;
    children: (close: () => void) => React.ReactNode;
}

function Filter({ label, summary, children, disabled, onRemove, icon }: FilterProps): React.JSX.Element {
    const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
    const close = (): void => setAnchor(null);
    return (
        <Box sx={{ position: 'relative', minWidth: 0 }}>
            <Button
                fullWidth
                startIcon={icon}
                variant="outlined"
                aria-label={`${label}: ${summary}`}
                aria-expanded={!!anchor}
                aria-haspopup="dialog"
                disabled={disabled}
                title={summary}
                onClick={event => setAnchor(event.currentTarget)}
                endIcon={<ArrowDropDown />}
                sx={{
                    height: 40,
                    minWidth: 0,
                    textTransform: 'none',
                    justifyContent: 'space-between',
                    color: 'text.primary',
                    fontWeight: 400,
                    fontSize: '1rem',
                    borderColor: anchor ? 'primary.main' : 'divider',
                    backgroundColor: 'background.paper',
                    px: 1,
                    '& .MuiButton-startIcon': { ml: 0, mr: 0.75 },
                    '& .MuiButton-endIcon': { ml: 'auto', mr: 0 },
                }}
            >
                <Box
                    component="span"
                    sx={{
                        position: 'absolute',
                        left: 10,
                        top: -10,
                        px: 0.5,
                        maxWidth: '90%',
                        bgcolor: 'background.paper',
                        color: anchor ? 'primary.main' : 'text.secondary',
                        fontSize: 12,
                        lineHeight: '18px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    }}
                >
                    {label}
                </Box>
                <Typography
                    component="span"
                    sx={
                        onRemove
                            ? {
                                  borderRadius: 4,
                                  bgcolor: 'action.selected',
                                  pl: 1,
                                  pr: 3,
                                  textAlign: 'left',
                                  width: 'calc(100% - 24px)',
                              }
                            : {}
                    }
                    noWrap
                >
                    {summary}
                </Typography>
            </Button>
            {onRemove && (
                <IconButton
                    size="small"
                    aria-label={I18n.t('Clear selection')}
                    onClick={onRemove}
                    sx={{ position: 'absolute', right: 32, top: 8, width: 24, height: 24 }}
                >
                    <CloseIcon sx={{ fontSize: 16 }} />
                </IconButton>
            )}
            <Popover
                open={!!anchor}
                anchorEl={anchor}
                onClose={close}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                transformOrigin={{ vertical: 'top', horizontal: 'center' }}
            >
                {anchor && (
                    <Box
                        role="dialog"
                        aria-label={label}
                    >
                        {children(close)}
                    </Box>
                )}
            </Popover>
        </Box>
    );
}

interface RangeProps {
    value: TimeRange;
    defaultHours: number;
    onlyNew: boolean;
    onChange: (range: TimeRange) => void;
}

export function TimeFilter(props: RangeProps): React.JSX.Element {
    return (
        <Filter
            label={I18n.t('Time range')}
            icon={<AccessTime />}
            disabled={props.onlyNew}
            summary={props.onlyNew ? I18n.t('From now') : rangeLabel(props.value)}
        >
            {close => (
                <RangeEditor
                    {...props}
                    close={close}
                />
            )}
        </Filter>
    );
}

function RangeEditor({ value, defaultHours, onChange, close }: RangeProps & { close: () => void }): React.JSX.Element {
    const [mode, setMode] = React.useState(value.mode);
    const [hours, setHours] = React.useState(String(value.mode === 'fixed' ? defaultHours : value.hours));
    const [end, setEnd] = React.useState(String(value.mode === 'relative' ? value.endHours : 0));
    const [now] = React.useState(() => Date.now());
    const [from, setFrom] = React.useState(() =>
        localDate(value.mode === 'fixed' ? value.fromMs : now - Number(hours) * HOUR),
    );
    const [to, setTo] = React.useState(() => localDate(value.mode === 'fixed' ? value.toMs : now - Number(end) * HOUR));
    const fixed = mode === 'fixed';
    const relative = mode === 'relative';
    const start = fixed ? new Date(from).getTime() : now - Number(hours) * HOUR;
    // The entire selected end minute belongs to the interval.
    const finish = fixed ? new Date(to).getTime() + 59_999 : now - (relative ? Number(end) : 0) * HOUR;
    const valid =
        start < finish &&
        (fixed
            ? localDate(start) === from && localDate(finish) === to
            : Number.isSafeInteger(Number(hours)) &&
              start >= 0 &&
              (!relative || (end !== '' && Number.isSafeInteger(Number(end)) && Number(end) >= 0)));
    const apply = (): void => {
        if (!valid) {
            return;
        }
        if (mode === 'fixed') {
            onChange({ mode, fromMs: start, toMs: finish });
        } else if (mode === 'relative') {
            onChange({ mode, hours: Number(hours), endHours: Number(end) });
        } else {
            onChange({ mode, hours: Number(hours) });
        }
        close();
    };
    return (
        <Stack
            spacing={2}
            sx={{ p: 2, width: 470, maxWidth: 'calc(100vw - 32px)', boxSizing: 'border-box' }}
        >
            <Tabs
                variant="scrollable"
                value={mode}
                onChange={(_, next: TimeRange['mode']) => setMode(next)}
            >
                <Tab
                    value="recent"
                    label={I18n.t('Last X hours')}
                />
                <Tab
                    value="relative"
                    label={I18n.t('Relative')}
                />
                <Tab
                    value="fixed"
                    label={I18n.t('Date & time')}
                />
            </Tabs>
            <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
            >
                {fixed ? (
                    <>
                        <TextField
                            fullWidth
                            size="small"
                            type="datetime-local"
                            label={I18n.t('From')}
                            value={from}
                            onChange={event => setFrom(event.target.value)}
                            slotProps={{ inputLabel: { shrink: true } }}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            type="datetime-local"
                            label={I18n.t('To')}
                            value={to}
                            onChange={event => setTo(event.target.value)}
                            slotProps={{ inputLabel: { shrink: true } }}
                        />
                    </>
                ) : (
                    <>
                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            label={relative ? I18n.t('From (hours ago)') : I18n.t('Hours')}
                            value={hours}
                            onChange={event => setHours(event.target.value)}
                            slotProps={{ htmlInput: { min: 1 } }}
                        />
                        {relative && (
                            <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label={I18n.t('To (hours ago)')}
                                value={end}
                                onChange={event => setEnd(event.target.value)}
                                slotProps={{ htmlInput: { min: 0 } }}
                            />
                        )}
                    </>
                )}
            </Stack>
            <Typography
                variant="body2"
                color={valid ? 'text.secondary' : 'error'}
                aria-live="polite"
            >
                {valid ? formatInterval(start, finish) : I18n.t('Invalid time range')}
            </Typography>
            <Stack
                direction="row"
                spacing={1}
                sx={{ justifyContent: 'flex-end' }}
            >
                <Button onClick={close}>{I18n.t('Cancel')}</Button>
                <Button
                    disabled={!valid}
                    variant="contained"
                    onClick={apply}
                >
                    {I18n.t('Apply')}
                </Button>
            </Stack>
        </Stack>
    );
}

interface SourceProps {
    selected: string[];
    load: () => Promise<string[]>;
    onChange: (sources: string[]) => void;
}

export function InstanceFilter(props: SourceProps): React.JSX.Element {
    const { selected } = props;
    const summary = selected.length > 1 ? `${selected[0]} +${selected.length - 1}` : selected[0] || I18n.t('All');
    return (
        <Filter
            label={I18n.t('Instances')}
            summary={summary}
            onRemove={selected.length === 1 ? () => props.onChange([]) : undefined}
        >
            {() => <InstanceList {...props} />}
        </Filter>
    );
}

function InstanceList({ selected, load, onChange }: SourceProps): React.JSX.Element {
    const [instances, setInstances] = React.useState<string[]>([]);
    const [query, setQuery] = React.useState('');
    React.useEffect(() => {
        let active = true;
        void load()
            .then(names => {
                if (active) {
                    setInstances(names);
                }
            })
            .catch(() => {
                // Exact manual entry remains available without object permissions.
            });
        return () => {
            active = false;
        };
    }, [load]);
    const term = query.trim();
    const options = [...new Set([...selected, ...instances])].filter(name =>
        name.toLowerCase().includes(term.toLowerCase()),
    );
    if (term && !options.includes(term) && /\.\d+$/.test(term)) {
        options.push(term);
    }
    return (
        <Stack
            sx={{ width: 300, maxWidth: 'calc(100vw - 32px)', p: 1.5, boxSizing: 'border-box' }}
            spacing={1}
        >
            <TextField
                autoFocus
                size="small"
                label={I18n.t('Find instance')}
                value={query}
                onChange={event => setQuery(event.target.value)}
            />
            <Box sx={{ maxHeight: '40vh', overflow: 'auto' }}>
                {options.map(name => {
                    const checked = selected.includes(name);
                    return (
                        <FormControlLabel
                            key={name}
                            sx={{ m: 0, display: 'flex', minWidth: 0 }}
                            control={
                                <Checkbox
                                    checked={checked}
                                    size="small"
                                    onChange={() =>
                                        onChange(checked ? selected.filter(item => item !== name) : [...selected, name])
                                    }
                                />
                            }
                            label={
                                <Typography
                                    component="span"
                                    noWrap
                                    title={name}
                                >
                                    {name}
                                </Typography>
                            }
                            disableTypography
                        />
                    );
                })}
            </Box>
            <Button
                disabled={!selected.length}
                onClick={() => onChange([])}
            >
                {I18n.t('Clear selection')}
            </Button>
        </Stack>
    );
}
