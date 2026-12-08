// Event log and cause graph. Every significant event records what caused it.

export type EventId = number;

export interface SimEvent {
  id: EventId;
  type: string;
  simYear: number;
  cellId: number;
  title: string;
  description: string;
  causes: EventId[];
  /** Relative weight of each cause (same order as causes), 0..1. */
  causeWeights: number[];
  effects: EventId[];
  speciesIds?: number[];
  /** Importance 0..3. 2+ slows time, 3 is a milestone pop-up. */
  importance: number;
  data?: Record<string, number | string>;
  /** Not known when it happened (system E39): left out of the public record, and shown only by the Truth switch or once it has come out. */
  hidden?: boolean;
}

export interface NewEvent {
  type: string;
  cellId?: number;
  title: string;
  description: string;
  causes?: EventId[];
  causeWeights?: number[];
  speciesIds?: number[];
  importance?: number;
  data?: Record<string, number | string>;
  /** The year it happened, when that is not the simulation's current year. */
  year?: number;
  /** Not known when it happened (system E39). */
  hidden?: boolean;
}

/**
 * A title or a text as it is written down: beginning with a capital. Many are built from a name that begins with
 * "the" ("the Well Sickness reaches ...", "the Free Towns: an idea takes hold in ..."), and several hundred titles
 * in every history began small until this was done in the one place every event passes through.
 */
export function upperFirst(text: string): string {
  if (!text) return text;
  const c = text.charCodeAt(0);
  return c >= 97 && c <= 122 ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/**
 * A text as it is written down: beginning with a capital, every sentence in it beginning with one, and one of a
 * thing counted as one ("1 year", never "1 years": a pact broken a year after it was made used to read "1 years ago").
 * For what is put together from parts that may each begin small or count one.
 */
export function written(text: string): string {
  if (!text) return text;
  return one(upperFirst(text).replace(/([.!?] )([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase()));
}

/** One of a thing counted as one: "1 years" becomes "1 year" (but "4.1 years" and "1,201 years" are left alone). */
export function one(text: string): string {
  if (!text || !text.includes('1 ')) return text;
  return text
    .replace(/(?<![0-9.,])1 (year|day|town|settlement|ship|generation|reign)s\b/g, '1 $1')
    .replace(/(?<![0-9.,])1 centuries\b/g, '1 century')
    .replace(/(?<![0-9.,])1 countries\b/g, '1 country');
}

/** The words a title begins with that are not names (the literal first words of the titles the engine writes). */
const SMALL_FIRST = new Set(['The', 'A', 'An', 'Another', 'Something', 'Life', 'No', 'Lights', 'First', 'Every', 'Wreckage', 'War', 'Two', 'Those', 'They', 'Sunlight', 'Sickness', 'Plague', 'Peace', 'Paintings', 'One', 'Music', 'Lost', 'Lightning', 'Impact', 'Flowers', 'Fields', 'Eclipse', 'Dust', 'Acid', 'Floods', 'Camp', 'Cables', 'Civil']);

/**
 * An event's title set inside a sentence ("After floods round Puchurama, the people ..."): its first word begins
 * small if it is a common word, and nothing else is touched. The whole title used to be made small, names and all
 * ("floods round puchurama", "the yearayan earthquake"), or its first letter whatever the word ("moure erupts").
 * A title that begins with a word not listed is left as it is.
 */
export function inSentence(title: string): string {
  const first = /^[A-Za-z]+/.exec(title)?.[0] ?? '';
  return SMALL_FIRST.has(first) ? title.charAt(0).toLowerCase() + title.slice(1) : title;
}

/** Which of "a" and "an" goes before a word ("an inventor", "a ruler"). */
export function a(word: string): string {
  return `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
}

export class EventLog {
  events: SimEvent[] = [];
  /** Events added since the last drain (for posting to the main thread). */
  private fresh: SimEvent[] = [];
  /** Most recent event of each type, for quick cause lookup. */
  private lastByType = new Map<string, EventId>();

  /**
   * Name one event as a cause of another after both are written down (a plague's strain, found when the plague is
   * named; a hidden blow behind the quarrel it led to; an old betrayal behind the war that avenges it). The effect
   * is told of its cause, the cause of its effect, and the effect is dated no earlier than the cause, as `add` does
   * for causes named at the start. `first` puts it ahead of the causes already there. Does nothing if either is
   * not on record or the two are already joined.
   */
  link(effectId: number, causeId: number, first = false): void {
    const effect = this.events[effectId], cause = this.events[causeId];
    if (!effect || !cause || effectId === causeId || effect.causes.includes(causeId)) return;
    if (first) { effect.causes.unshift(causeId); effect.causeWeights.unshift(1); }
    else { effect.causes.push(causeId); effect.causeWeights.push(1); }
    if (!cause.effects.includes(effectId)) cause.effects.push(effectId);
    if (cause.simYear > effect.simYear) effect.simYear = cause.simYear;
  }

  add(simYear: number, e: NewEvent): SimEvent {
    const id = this.events.length;
    const causes = (e.causes ?? []).filter((c, i, a) => c >= 0 && c < id && a.indexOf(c) === i);
    const weights = causes.map((_, i) => e.causeWeights?.[i] ?? 1);
    // Nothing is dated before what caused it. Where history is walked in long steps (a skip to an age takes
    // twenty-five years at a stride) the things that happen within one stride are given years of their own inside
    // it, each by its own rule, and one in fifty of all causes came out dated after its effect: a peace twenty-two
    // years before the war it ended, a battle before its war was declared, a festival before the plague it remembers.
    let when = e.year ?? simYear;
    for (const c of causes) { const y = this.events[c]!.simYear; if (y > when) when = y; }
    const ev: SimEvent = {
      id,
      type: e.type,
      simYear: when,
      cellId: e.cellId ?? -1,
      title: one(upperFirst(e.title)),
      description: one(upperFirst(e.description)),
      causes,
      causeWeights: weights,
      effects: [],
      speciesIds: e.speciesIds,
      importance: e.importance ?? 1,
      data: e.data,
    };
    if (e.hidden) ev.hidden = true;
    this.events.push(ev);
    for (const c of causes) this.events[c]!.effects.push(id);
    this.fresh.push(ev);
    this.lastByType.set(e.type, id);
    return ev;
  }

  get(id: EventId): SimEvent | undefined {
    return this.events[id];
  }

  last(type: string): SimEvent | undefined {
    const id = this.lastByType.get(type);
    return id === undefined ? undefined : this.events[id];
  }

  /** Most recent event of a type, if it happened within maxAge years. */
  recent(type: string, simYear: number, maxAge: number): SimEvent | undefined {
    const e = this.last(type);
    return e && simYear - e.simYear <= maxAge ? e : undefined;
  }

  drainFresh(): SimEvent[] {
    const f = this.fresh;
    this.fresh = [];
    return f;
  }

  /** Walk the graph backward from an event: breadth-first, nearest causes first. */
  chain(id: EventId, maxSteps = 24): SimEvent[] {
    const out: SimEvent[] = [];
    const seen = new Set<EventId>();
    let frontier = [id];
    while (frontier.length && out.length < maxSteps) {
      const next: EventId[] = [];
      for (const f of frontier) {
        if (seen.has(f)) continue;
        seen.add(f);
        const e = this.events[f];
        if (!e) continue;
        out.push(e);
        for (const c of e.causes) next.push(c);
      }
      frontier = next;
    }
    return out;
  }
}
