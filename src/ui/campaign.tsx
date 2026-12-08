// Game mode's campaign, on screen (src/game/campaign.ts): the mission bar beside the title, the chapter briefing, the
// chapter reached, the crisis cards, the mission failed, the mission report, the mission panel, and Insight earned
// and spent coming up beside the bar.
import { CHAPTERS, DISCOVERIES, EARN, clock, todaysSeed, INSTRUMENTS, NUDGE_COST, PAPER_SCORE, PAPER_TITLES, RANKS, REQUESTS, unlockedGroups } from '../game/campaign';
import { FIELDWORK } from '../game/fieldwork';
import { toolInfo } from './modes';
import { useEffect } from 'preact/hooks';
import { actions, fadeNotice, togglePanel, update, useStore } from './store';
import { Gloss } from './glossary';
import css from './ui.module.css';

const GROUP_NAME: Record<string, string> = { Ecological: 'Ecosystems', Environmental: 'Climate', Geological: 'Rock', Astronomical: 'Sky', Cosmic: 'Cosmos' };

function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return <span class={css.stars} aria-label={`${n} of ${of} stars`}>{Array.from({ length: of }, (_, i) => <i key={i} class={i < n ? css.starOn : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8l2.5 5.4 5.9.7-4.4 4 1.2 5.8L10 14.8l-5.2 2.9L6 11.9l-4.4-4 5.9-.7z" fill={i < n ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" /></svg></i>)}</span>;
}

/** Beside the title: the chapter, its progress, and the Insight in hand. */
export function CampaignHud() {
  const s = useStore();
  const c = s.campaign;
  if (!c || s.welcome) return null;
  const ch = CHAPTERS[Math.min(c.chapter, CHAPTERS.length - 1)]!;
  const finished = c.chapter >= CHAPTERS.length;
  // (on a phone, while an experiment is chosen and waits to be placed, the card is its head alone: the Lab's
  // sheet covers the lower three fifths of the screen and this card most of the rest, and the planet the change
  // is to be placed on showed in a margin twelve points wide; found by the whole mission replayed, 2026-12-06)
  const placing = s.mobile && !!s.tool;
  return (
    <div class={`${css.panel} ${css.campHud}`} role="button" tabIndex={0} data-tour="mission" onClick={() => togglePanel('goals')} onKeyDown={(e) => { if (e.key === 'Enter') togglePanel('goals'); }} title="The mission (J)">
      <div class={css.campTop}>
        <span class={css.campKick}>{finished ? 'Mission complete' : `Chapter ${c.chapter + 1} of ${CHAPTERS.length}`}</span>
        <span class={css.insight} title="Insight: earned by studying the world, spent on nudges">◆ {c.insight}</span>
      </div>
      <b>{finished ? 'The mission report' : ch.title}</b>
      <span class={css.goalMeter}><i style={{ width: `${Math.round(c.progress * 100)}%` }} /></span>
      <span class={css.sub}>{finished ? `${c.stars.reduce((a, b) => a + (b ?? 0), 0)} stars of ${CHAPTERS.length * 3}` : c.note || ch.objective}</span>
      {!finished && !placing && <Fieldwork chapter={ch.id} done={c.tasksDone ?? []} aside={c.tasksAside ?? []} objectiveMet={c.progress >= 1} />}
      {!finished && !placing && !s.stats?.history && !c.locked && (
        <button class={css.campSkip} disabled={s.stats?.skipTo != null} onClick={(e) => { e.stopPropagation(); actions.campaignSkip(); }} onKeyDown={(e) => e.stopPropagation()} title="Run time forward until this chapter's objective is met">
          {s.stats?.skipTo != null ? 'skipping ahead…' : 'Skip ahead to the objective'}
        </button>
      )}
      {!finished && !placing && (() => {
        // what the Insight in hand can buy now, so that it is spent rather than hoarded
        const inst = INSTRUMENTS.find((it) => it.chapter <= c.chapter && !c.instruments?.includes(it.id) && it.cost <= c.insight);
        const paper = (c.paperPrice ?? 100) <= c.insight;
        return inst || paper ? <span class={css.campShop}>◆ {inst ? `${inst.name} is affordable` : 'Enough to publish a paper'}: open the mission</span> : null;
      })()}
      <div class={css.pops} aria-live="polite">{s.pops.map((p) => <span key={p.key} class={p.text.startsWith('−') ? css.popSpend : ''}>{p.text}</span>)}</div>
    </div>
  );
}

/** The chapter's three field tasks: the one in hand opened (how, why it matters, and Show me), the rest as lines. */
function Fieldwork({ chapter, done, aside, objectiveMet }: { chapter: string; done: string[]; aside: string[]; objectiveMet: boolean }) {
  const tasks = FIELDWORK[chapter] ?? [];
  // (a task whose subject is not in the world stands aside, with a stroke for its number: the next one that can be
  // done is the one shown open, and with none left fast time is open; decision 275)
  const next = tasks.find((t) => !done.includes(t.id) && !aside.includes(t.id));
  const stop = (e: Event) => e.stopPropagation();
  return (
    <div class={css.field} onClick={stop} onKeyDown={stop}>
      <div class={css.fieldHead}><span>Fieldwork</span><em>{tasks.length - tasks.filter((t) => !done.includes(t.id)).length}/{tasks.length}</em></div>
      <ol class={css.fieldList}>
        {tasks.map((t, i) => {
          const isDone = done.includes(t.id), isNext = t === next;
          return (
            <li key={t.id} class={isDone ? css.fieldDone : isNext ? css.fieldNext : css.fieldLater} data-aside={!isDone && aside.includes(t.id) ? '' : undefined} style={!isDone && aside.includes(t.id) ? { opacity: 0.45 } : undefined}>
              <span class={css.fieldNo}>{isDone ? '✓' : aside.includes(t.id) ? '–' : String(i + 1).padStart(2, '0')}</span>
              <div>
                <b>{t.title}</b>
                {isNext && <>
                  <p class={css.fieldHow}>{t.how}</p>
                  <p class={css.fieldWhy}><span>Why it matters</span> {t.why}</p>
                  <button class={css.fieldShow} onClick={() => update({ pointAt: { sel: t.point, say: t.pointSay } })}>Show me</button>
                </>}
              </div>
            </li>
          );
        })}
      </ol>
      {next ? <p class={css.fieldLock}><svg class={css.lockMark} viewBox="0 0 10 12" width="9" height="11" aria-hidden="true"><path d="M2.5 5V3.5a2.5 2.5 0 0 1 5 0V5M1.5 5h7v6h-7z" fill="none" stroke="currentColor" stroke-width="1.4" /></svg> {objectiveMet ? 'Objective reached. Finish the fieldwork to close the chapter.' : 'Fast time and skipping open when the fieldwork is done.'}</p>
        : <p class={css.fieldOpen}>Fieldwork done: fast time is open.</p>}
    </div>
  );
}

/** The cross at the top right of every Game-mode card; Esc does the same. Either takes the way out that changes least. */
function EscCross() {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); actions.campaignEscape(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, []);
  return <button class={`${css.close} ${css.campClose}`} onClick={() => actions.campaignEscape()} aria-label="Close (Esc)" title="Close (Esc)">✕</button>;
}

/** The cards that hold time: a chapter's briefing, a chapter reached, the mission failed, the mission complete, and a crisis. */
export function CampaignCards() {
  const s = useStore();
  const c = s.campaign;
  if (!c || s.mode !== 'play' || s.welcome || s.tour >= 0) return null;
  if (s.quiz) {
    const z = s.quiz, done = z.picked >= 0;
    return (
      <div class={css.campBack}>
        <div class={`${css.panel} ${css.campCard}`} role="dialog" aria-modal="true" aria-labelledby="quiz-t">
          <EscCross />
          <div class={css.campKick} style={{ color: 'var(--learn)' }}>Field question</div>
          <h2 id="quiz-t" style={{ fontSize: '24px' }}>{z.q.q}</h2>
          <div class={css.crisisChoices}>
            {z.q.options.map((o, i) => (
              <button key={i} class={`${css.crisisChoice} ${done && i === z.q.answer ? css.quizRight : ''} ${done && i === z.picked && i !== z.q.answer ? css.quizWrong : ''}`} disabled={done} onClick={() => actions.campaignAnswer(i)}>
                <b>{o}</b><em>{done && i === z.q.answer ? '✓' : done && i === z.picked ? '✗' : ''}</em>
              </button>
            ))}
          </div>
          {done && <div class={css.learn}><span class={css.learnKick}>{z.picked === z.q.answer ? 'RIGHT · +15 ◆' : 'NOT QUITE · +3 ◆'}</span>{z.q.why}</div>}
          <div class={css.campActions}><span class={css.sub}>{done ? '' : 'Answer for Insight: +15 if right.'}</span>{done ? <button class={css.tourBtn + ' ' + css.tourNext} onClick={() => actions.campaignDismiss()} autoFocus>Continue</button> : <button class={css.link} onClick={() => actions.campaignDismiss()}>skip</button>}</div>
        </div>
      </div>
    );
  }
  if (s.stuck) {
    const k = s.stuck;
    return (
      <div class={css.campBack}>
        <div class={`${css.panel} ${css.campCard}`} role="dialog" aria-modal="true" aria-labelledby="stuck-t">
          <EscCross />
          <div class={css.campKick} style={{ color: 'var(--learn)' }}>From the field team</div>
          <h2 id="stuck-t">This chapter has got stuck</h2>
          <p>{k.says}</p>
          <div class={css.campGoal}><span class={css.campKick}>Offer</span>{toolInfo(k.tool).name} at half price: <b class={css.insight}>{k.price} ◆</b> (you have {c.insight}).</div>
          <div class={css.campActions}><button class={css.link} onClick={() => actions.campaignDismiss()}>no thanks, keep waiting</button><button class={css.tourBtn + ' ' + css.tourNext} disabled={k.price > c.insight} onClick={() => actions.campaignHelp()} autoFocus>Choose where</button></div>
        </div>
      </div>
    );
  }
  if (s.crisis) {
    const k = s.crisis;
    return (
      <div class={css.campBack}>
        <div class={`${css.panel} ${css.campCard} ${css.crisis}`} role="dialog" aria-modal="true" aria-labelledby="crisis-t">
          <EscCross />
          <div class={css.campKick} style={{ color: 'var(--bad)' }}>Crisis</div>
          <h2 id="crisis-t">{k.title}</h2>
          <p>{k.text}</p>
          <div class={css.crisisChoices}>
            {k.options.map((o, i) => (
              <button key={i} class={css.crisisChoice} disabled={o.cost > c.insight} onClick={() => actions.campaignChoose(i)}>
                <b>{o.label}</b>
                <em>{o.cost ? `${o.cost} ◆` : `+${o.gain} ◆`}</em>
                <span>{o.cost > c.insight ? `Needs ${o.cost} ◆; you have ${c.insight}.` : o.tool ? 'A nudge: you will see what it does on the experiment card.' : o.look === 'why' ? 'Open the chain of causes that led to it.' : o.look ? 'Open the view that shows it, and read what it says.' : 'Leave it alone, and see how the world copes.'}</span>
              </button>
            ))}
          </div>
          <button class={css.link} onClick={() => update({ whyEvent: k.eventId })}>why is this happening?</button>
        </div>
      </div>
    );
  }
  const card = s.campaignCard;
  if (!card) return null;
  const ch = CHAPTERS[Math.min(c.chapter, CHAPTERS.length - 1)]!;
  const prev = CHAPTERS[c.chapter - 1];
  const fresh = ch.unlocks.map((g) => GROUP_NAME[g] ?? g);
  return (
    <div class={css.campBack}>
      <div class={`${css.panel} ${css.campCard}`} role="dialog" aria-modal="true" aria-labelledby="camp-t">
        <EscCross />
        {card === 'brief' && <>
          <div class={css.campKick}>Chapter {c.chapter + 1} of {CHAPTERS.length}</div>
          <h2 id="camp-t">{ch.title}</h2>
          <p><Gloss text={ch.brief} /></p>
          <div class={css.campGoal}><span class={css.campKick}>Objective</span>{ch.objective}{c.progress >= 1 && <span class={css.campAlready}>Already reached on this world: begin, and the chapter is yours at once.</span>}</div>
          {c.progress < 1 && <div class={css.learn}><span class={css.learnKick}>What helps</span>{ch.helps}</div>}
          {fresh.length > 0 && <div class={css.campUnlock}>New nudges unlocked: <b>{fresh.join(', ')}</b>. Open Experiments to spend Insight on them.</div>}
          <div class={css.campStarsHow}><Stars n={3} /> reach the objective · keep the living world above half its health · study why two things happened (click "why it happened")</div>
          <div class={css.campActions}><span class={css.insight}>◆ {c.insight} Insight</span><button class={css.link} onClick={() => actions.setMode('experiment')} title="Leave the mission; it is kept for when you come back">switch to Experiment mode</button><button class={css.tourBtn + ' ' + css.tourNext} onClick={() => actions.campaignBegin()} autoFocus>{c.chapter === 0 ? 'Begin the mission' : 'Begin the chapter'}</button></div>
        </>}
        {card === 'done' && prev && <>
          <div class={css.campKick}>Chapter {c.chapter} complete</div>
          <h2 id="camp-t">{prev.title}</h2>
          <div class={css.campBigStars}><Stars n={c.lastStars} /></div>
          <p>{prev.objective.replace(/\.$/, '')}: done. <b class={css.insight}>+{c.lastReward} ◆</b></p>
          {(c.lastTime ?? 0) > 0 && <p class={css.campTime}>Time {clock(c.lastTime!)}{c.lastBest === -1 ? <b> · a new best on this world</b> : c.lastBest != null ? ` · best ${clock(c.lastBest)}` : ''}</p>}
          <ul class={css.campStarList}>
            <li class={css.starOn}>★ Objective reached</li>
            <li class={c.lastHealthy ? css.starOn : ''}>★ The living world kept above half its health</li>
            <li class={c.lastStudied ? css.starOn : ''}>★ Two causes studied</li>
          </ul>
          <div class={css.campActions}><span class={css.sub}>Next: {ch.title}</span><button class={css.tourBtn + ' ' + css.tourNext} onClick={() => actions.campaignNext()} autoFocus>Continue</button></div>
        </>}
        {card === 'end' && <>
          <div class={css.campKick}>Mission complete</div>
          <h2 id="camp-t">They have left for the stars</h2>
          <div class={css.campBigStars}><Stars n={c.stars.reduce((a, b) => a + (b ?? 0), 0)} of={CHAPTERS.length * 3} /></div>
          <p>From a lifeless sea to a people among the stars. {(c.times ?? []).length ? `In ${clock((c.times ?? []).reduce((x, y) => x + (y ?? 0), 0))} of running time. ` : ''}You earned {c.earned} From a lifeless sea to the stars, and you saw all of it. {c.requestsDone ?? 0} research requests and answered {c.right ?? 0} field questions right.</p>
          <div class={css.campGoal}><span class={css.campKick}>Score</span><b class={css.insight}>{c.score ?? 0}</b> · rank: <b>{c.rank}</b>{(c.best ?? 0) > (c.score ?? 0) ? ` · best on this world ${c.best}` : ''}</div>
          <div class={css.campActions}><button class={css.link} onClick={() => actions.campaignRestart()}>start the mission again</button><button class={css.tourBtn + ' ' + css.tourNext} onClick={() => actions.campaignNext()} autoFocus>Keep watching</button></div>
          <TodaysWorld seed={s.seed} /><CopyResult seed={s.seed} />
        </>}
        {card === 'fail' && <>
          <div class={css.campKick} style={{ color: 'var(--bad)' }}>Mission failed</div>
          <h2 id="camp-t">Every living thing is gone</h2>
          <p>Life on this world has died out, in chapter {c.chapter + 1}. Open the chronicle and trace what killed it: on Earth, every mass extinction had causes that can be read in the rock.</p>
          <div class={css.campActions}><button class={css.link} onClick={() => { update({ campaignCard: '' }); togglePanel('chronicle'); }}>read the chronicle</button><button class={css.tourBtn + ' ' + css.tourNext} onClick={() => actions.campaignRestart()} autoFocus>Start the mission again</button></div>
        </>}
      </div>
    </div>
  );
}

/** The mission in a few lines, for pasting to a friend: the world, stars, score, rank and time, and a link to the same world. */
function resultText(seed: string, c: NonNullable<ReturnType<typeof useStore>['campaign']>): string {
  const stars = c.stars.reduce((a, b) => a + (b ?? 0), 0), secs = (c.times ?? []).reduce((a, b) => a + (b ?? 0), 0);
  const done = Math.min(c.chapter, CHAPTERS.length);
  const row = CHAPTERS.map((_, i) => (i < done ? '★'.repeat(c.stars[i] ?? 1) + '☆'.repeat(3 - (c.stars[i] ?? 1)) : '···')).join(' ');
  return [
    `Exo Planet Simulator · ${seed === todaysSeed() ? "today's world" : 'world'} ${seed}`,
    `${done >= CHAPTERS.length ? 'Mission complete' : `Chapter ${done + 1} of ${CHAPTERS.length}`} · ${stars} of ${CHAPTERS.length * 3} stars${secs ? ` · ${clock(secs)}` : ''}`,
    row,
    `Score ${c.score ?? 0} · ${c.rank}`,
    `${location.origin}${location.pathname}?seed=${encodeURIComponent(seed)}`,
  ].join('\n');
}

function CopyResult({ seed }: { seed: string }) {
  const s = useStore();
  const c = s.campaign;
  if (!c) return null;
  const copy = async () => {
    const text = resultText(seed, c);
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { /* (no clipboard: shown instead) */ }
    update({ notice: ok ? 'Your result is copied: paste it to a friend.' : text });
    fadeNotice(ok ? 4000 : 12000);
  };
  return <button class={css.link} onClick={copy}>copy my result</button>;
}

/** Today's world: everyone who plays today gets the same planet. */
function TodaysWorld({ seed }: { seed: string }) {
  const today = todaysSeed();
  return seed === today
    ? <p class={css.campToday}>This is <b>today's world</b>: everyone who plays today has this planet. Compare your score.</p>
    : <p class={css.campToday}><button class={css.link} onClick={() => actions.newWorld(today)}>Play today's world</button>: one planet for everyone today, to compare scores.</p>;
}

/** The mission panel: every chapter with its stars, how Insight is earned, and what the nudges cost. */
export function CampaignPanel() {
  const s = useStore();
  const c = s.campaign;
  if (!c) return null;
  const open = unlockedGroups(c.chapter);
  return (
    <div class={`${css.panel} ${css.side}`}>
      <div class={css.head} data-tag="THE-05"><h2>The mission</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        <p class={css.sub} style={{ marginTop: 0 }}>You are a science mission studying this world, from its first spark of life to the day its people leave for the stars. Earn Insight by studying it; spend Insight on nudges.</p>
        <div class={css.campBank}><span class={css.insight}>◆ {c.insight}</span><span class={css.sub}>Insight in hand · {c.earned} earned in all</span></div>
        <div class={css.campScore}><span>Score <b class={css.insight}>{c.score ?? 0}</b></span><span>Rank <b>{c.rank}</b></span>{(c.best ?? 0) > 0 && <span class={css.sub}>best {c.best}</span>}</div>
        <TodaysWorld seed={s.seed} />
        <div style={{ margin: '-6px 0 12px' }}><CopyResult seed={s.seed} /></div>
        {CHAPTERS.map((ch, i) => (
          <div key={ch.id} class={`${css.campRow} ${i === c.chapter ? css.campRowNow : ''} ${i > c.chapter ? css.campRowLocked : ''}`}>
            <span class={css.campNum}>{i + 1}</span>
            <span><b>{ch.title}</b><span class={css.sub}>{i > c.chapter ? 'locked' : ch.objective}</span>{i === c.chapter && <span class={css.goalMeter}><i style={{ width: `${Math.round(c.progress * 100)}%` }} /></span>}</span>
            {i < c.chapter ? <span class={css.campDone}><Stars n={c.stars[i] ?? 1} />{c.times?.[i] ? <em>{clock(c.times[i]!)}{c.bestTimes?.[i] != null && c.bestTimes[i]! < c.times[i]! ? ` · best ${clock(c.bestTimes[i]!)}` : ''}</em> : null}</span> : i === c.chapter ? <span class={css.sub}>now</span> : <span class={css.sub}>locked</span>}
          </div>
        ))}
        <div class={css.toolGroup} style={{ marginTop: '14px' }}><b>Research requests</b><span class={css.sub}>{c.requestsDone ?? 0} done</span></div>
        {(c.requests ?? []).map((id) => { const r = REQUESTS.find((x) => x.id === id); return r ? <div key={id} class={css.campRow} style={{ gridTemplateColumns: '1fr auto' }}><span><b>◇ {r.title}</b><span class={css.sub}>{r.how}</span></span><span class={css.insight}>+{r.reward}</span></div> : null; })}
        <div class={css.toolGroup} style={{ marginTop: '14px' }}><b>Instruments</b><span class={css.sub}>bought once, kept for the whole mission</span></div>
        {INSTRUMENTS.map((it) => {
          const own = c.instruments?.includes(it.id), locked = it.chapter > c.chapter;
          return (
            <div key={it.id} class={`${css.campRow} ${locked ? css.campRowLocked : ''}`} style={{ gridTemplateColumns: '1fr auto' }}>
              <span><b>{it.name}</b><span class={css.sub}>{locked ? `opens in chapter ${it.chapter + 1}` : it.what}</span></span>
              {own ? <span class={css.sub}>{it.id === 'seedbank' && c.seedbankUsed ? '✓ used' : '✓ owned'}</span> : <button class={css.btn} disabled={locked || it.cost > c.insight} onClick={() => actions.campaignBuy(it.id)}>{it.cost} ◆</button>}
            </div>
          );
        })}
        <div class={css.toolGroup} style={{ marginTop: '14px' }}><b>Discoveries</b><span class={css.sub}>{(c.found ?? []).length} of {DISCOVERIES.length} · bonus Insight, once each</span></div>
        {DISCOVERIES.map((d) => { const got = c.found?.includes(d.id), g = s.goals.find((x) => x.goal.id === d.id); return (
          <div key={d.id} class={`${css.campRow} ${got ? '' : css.campRowLocked}`} style={{ gridTemplateColumns: '1fr auto' }}>
            <span><b>{got ? '✓ ' : ''}{d.title}</b><span class={css.sub}>{g ? (got ? g.result.note : g.goal.brief) : ''}</span></span><span class={css.insight}>+{d.reward}</span>
          </div>); })}
        <div class={css.toolGroup} style={{ marginTop: '14px' }}><b>Papers</b><span class={css.sub}>{(c.papers ?? []).length} published · {PAPER_SCORE} score each</span></div>
        <div class={css.campRow} style={{ gridTemplateColumns: '1fr auto' }}>
          <span><b>{PAPER_TITLES[Math.min(c.chapter, PAPER_TITLES.length - 1)]}</b><span class={css.sub}>Write up what this chapter has shown. Each paper costs more than the last.</span></span>
          <button class={css.btn} disabled={(c.paperPrice ?? 100) > c.insight} onClick={() => actions.campaignPublish()}>{c.paperPrice ?? 100} ◆</button>
        </div>
        {(c.papers ?? []).length > 0 && <ul class={css.campEarn}>{(c.papers ?? []).map((ch, i) => <li key={i}><i>{PAPER_TITLES[ch]}</i>{(c.papers ?? []).slice(0, i).includes(ch) ? ' (a second study)' : ''}</li>)}</ul>}
        <div class={css.toolGroup} style={{ marginTop: '14px' }}><b>Earning Insight</b></div>
        <ul class={css.campEarn}>
          <li><b>+{EARN.study}</b> trace why something happened ("why it happened" on any event)</li>
          <li><b>+{EARN.right}</b> predict an experiment's result correctly (+{EARN.wrong} for testing a wrong one)</li>
          <li><b>+{EARN.observe}</b> watch a crisis through and learn how worlds recover</li>
          <li><b>+{EARN.milestone}</b> a milestone · <b>+{EARN.great}</b> a great event · <b>+{EARN.species}</b> a new species</li>
          <li><b>+{EARN.chapter}</b> a chapter, and <b>+{EARN.star}</b> for each star</li>
          <li><b>+15</b> a field question answered right · research requests as shown</li>
        </ul>
        <div class={css.toolGroup}><b>Nudges open</b><span class={css.sub}>{[...open].map((g) => GROUP_NAME[g] ?? g).join(', ') || 'none yet'}</span></div>
        <p class={css.sub}>Cheap, local nudges cost 10 to 25 ◆; ones that change the whole world cost up to 60. Stirring the vent chemistry costs {NUDGE_COST.life}.</p>
        <p class={css.sub}>Ranks: {RANKS.map(([at, n]) => `${n} (${at})`).join(' · ')}.</p>
        <div class={css.feedActions} style={{ marginTop: '12px' }}>
          <button class={css.link} onClick={() => { update({ panel: 'tools' }); }}>open the nudges</button>
          <button class={css.link} onClick={() => { if (window.confirm('Start the mission again from chapter 1? Stars and Insight on this world are cleared.')) actions.campaignRestart(); }}>start the mission again</button>
        </div>
      </div>
    </div>
  );
}
