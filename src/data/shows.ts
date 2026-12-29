// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SHOWS.TS — upcoming and past dates.
//
// A show lists every band on the bill in `lineup`. That one entry then appears
// on the /shows page AND on each of those bands' EPK pages automatically — so a
// Hoster + Mary's White Lie double bill is written once, not twice.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import generated from './shows.generated.json'
import manual from './shows.manual.json'
import archived from './shows.past.json'

export type ShowStatus = 'onsale' | 'soldout' | 'free' | 'cancelled'

export interface Show {
  id: string
  /** ISO 8601 local time — '2026-10-15T20:00' */
  date: string
  venue: string
  city: string
  /** Band slugs on the bill (must match a slug in bands.ts) */
  lineup: string[]
  /** Other acts not in our roster, shown as plain text */
  alsoPlaying?: string[]
  ticketUrl?: string
  status?: ShowStatus
  note?: string
  /** Show poster image URL (e.g. the TicketWeb event art) */
  poster?: string
  /** Alternate flyers for the same event, not separate show entries. */
  additionalPosters?: string[]
  /** 'ticketweb' rows are overwritten by the importer — hand-edit 'manual' rows only */
  source?: 'manual' | 'ticketweb'
}

/** A link shown on a past show's flyer: a video of the set, photos, a write-up. */
export interface ShowLink {
  label: string
  url: string
}

/** A show that has happened, as kept in shows.past.json. */
export interface PastShow extends Show {
  links?: ShowLink[]
}

/**
 * Hand-written dates live in shows.manual.json (JSON, not here, so the
 * archiving Action can move them out once they've passed). The Bandsintown
 * importer never touches them.
 */
export const MANUAL_SHOWS: Show[] = (manual as { shows: Show[] }).shows

/**
 * Shows that have happened: shows.past.json, filled in every 2 days by the
 * 'Archive past shows' Action (scripts/archive-shows.mjs), which also saves
 * each flyer into public/photos/shows/.
 */
const ARCHIVED_SHOWS: PastShow[] = (archived as { shows: PastShow[] }).shows

/**
 * Imported from Bandsintown by `npm run shows`. Do not hand-edit — it gets
 * overwritten. Ticket links here point at whatever platform sells the show
 * (TicketWeb included), since that's what Bandsintown's offers[] carries.
 */
const GENERATED_SHOWS = generated as Show[]

/**
 * Everything, manual first. If the same show exists in both (matched on venue +
 * calendar day), the manual row wins — your hand-written detail beats the feed.
 */
export const SHOWS: Show[] = (() => {
  const dayKey = (s: Show) =>
    `${s.venue.toLowerCase().trim()}|${new Date(s.date).toDateString()}`
  const seen = new Set(MANUAL_SHOWS.map(dayKey))
  return [...MANUAL_SHOWS, ...GENERATED_SHOWS.filter(s => !seen.has(dayKey(s)))]
})()

/** Start of today — a show later tonight still counts as upcoming. */
function todayStart(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const byDateAsc = (a: Show, b: Show) => +new Date(a.date) - +new Date(b.date)

export function getUpcomingShows(): Show[] {
  const cutoff = todayStart()
  return SHOWS.filter(s => +new Date(s.date) >= cutoff && s.status !== 'cancelled').sort(byDateAsc)
}

/**
 * Newest first. The archive, plus anything that has passed since the Action
 * last ran (it runs every 2 days), so a show moves over the morning after.
 * Cancelled shows didn't happen, so they're left out.
 */
export function getPastShows(): PastShow[] {
  const cutoff = todayStart()
  const archivedIds = new Set(ARCHIVED_SHOWS.map(s => s.id))
  const recent = SHOWS.filter(s => +new Date(s.date) < cutoff && !archivedIds.has(s.id))
  return [...recent, ...ARCHIVED_SHOWS]
    .filter(s => s.status !== 'cancelled')
    .sort((a, b) => byDateAsc(b, a))
}

/** Upcoming shows this band is on the bill for. */
export function getShowsForBand(slug: string): Show[] {
  return getUpcomingShows().filter(s => s.lineup.includes(slug))
}

export function formatShowDate(iso: string): { day: string; month: string; weekday: string; time: string } {
  const d = new Date(iso)
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
    time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
  }
}
