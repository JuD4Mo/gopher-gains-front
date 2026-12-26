import { Component, DestroyRef, ElementRef, Injector, OnInit, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, concatMap, forkJoin, from, last, of } from 'rxjs';
import { EffortService, convert, scaleOf } from '../../core/services/effort.service';
import { SyncService } from '../../core/offline/sync.service';
import { ExerciseSetService } from '../../services/exercise-set.service';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { SessionService } from '../../services/session.service';
import type { ExerciseSet, SetUnit, Side, WeightUnit } from '../../models/exercise-set.model';
import type { Exercise } from '../../models/exercise.model';
import type { RoutineExercise } from '../../models/routine-exercise.model';
import type { WorkoutSession } from '../../models/session.model';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyComponent, ErrorComponent, LoadingComponent } from '../../shared/components/ui';
import { apiMessage, capital, fullDate, number, pad, weekday, findExercises } from '../../shared/format';
import { TrashService } from '../../core/offline/trash';
import { muscleOf } from '../../shared/muscles';
import { ToastService } from '../../shared/services/toast.service';
import { NO_VALUES, SetEntryComponent, type SetValues } from './set-entry.component';
import { bySetThenSide, firstSide, nextSlot, rememberFirstSide, trainedOrder } from '../../shared/sides';
import { amount, decimal, fromKg, lastWeightUnit, setText, weightText } from '../../shared/unit';
import { countSets, setNumber, setRows, volume, type SetRow } from '../../shared/sets';
import { sessionText } from '../../shared/share-text';
import { compareSet, effortText, markText, type SetMark } from '../../shared/progress';
import { TPipe, locale, t, plural } from '../../core/i18n/i18n';

interface Block { id: number; name: string; muscle: string; unilateral: boolean; timed: boolean; sets: ExerciseSet[]; }

@Component({
  selector: 'app-session-detail',
  imports: [TPipe, FormsModule, RouterLink, LoadingComponent, ErrorComponent, EmptyComponent, ConfirmDialogComponent, SetEntryComponent],
  template: `
    <div class="sheet" [class.resting]="restLeft() !== null || restOver()">
      <a routerLink="/sessions" class="back">{{ 'Exit workout' | t }}</a>
      @if (loading()) { <app-loading /> }
      @else if (!session()) { <app-empty title="Not found" [message]="loadError() ?? 'This session does not exist.'" art="web" /> }
      @else {
        @let s = session()!;
        <header class="top">
          <div>
            <p class="note">{{ weekday(s.startTime) }}, {{ fullDate(s.startTime) }}@if (position(); as p) {. {{ 'Session {n}' | t: { n: p } }}}</p>
            <h1 class="shout" [class.long]="(s.observations || ('Workout session' | t)).length > 18">{{ s.observations || ('Workout session' | t) }}</h1>
          </div>
          <div class="clock">
            <span class="note">@if (s.status === 'in_progress') { <span class="live">{{ 'Open' | t }}</span> } @else { {{ 'Finished' | t }} }</span>
            <span class="num">{{ elapsed() }}</span>
          </div>
        </header>

        <div class="tally note"><span>{{ plural(countSets(sets()), '{n} set', '{n} sets') }}</span>@if (countSets(sets(), true); as w) { <span>{{ plural(w, '{n} warm-up set', '{n} warm-up sets') }}</span> }<span>{{ plural(logged(), '{n} exercise', '{n} exercises') }}</span><span>{{ '{n} kg moved' | t: { n: num(volume()) } }}</span>@if (planned().length) { <span>{{ 'Routine: {done} of {n} exercises filled' | t: { done: filled(), n: planned().length } }}</span> }</div>
        <app-error [message]="error()" />
        @if (!open()) { <p class="note locked">{{ 'This session is finished, so its sets are a record and cannot change. You can still edit the notes.' | t }}</p> }

        @for (b of blocks(); track b.id; let i = $index) {
          <section class="ex" [class.active]="activeId() === b.id" [id]="'ex' + b.id">
            <div class="exh">
              <button type="button" class="tog" [attr.aria-expanded]="!closed().has(b.id)" (click)="toggle(b.id)">
                <span class="note">{{ pad(i + 1) }}</span><span class="name">{{ b.name }}</span><span class="muscle">{{ capital(b.muscle) }}</span>@if (activeId() === b.id) { <span class="now">{{ 'Now' | t }}</span> }
              </button>
              @if (open()) { <button type="button" class="link" [disabled]="busy()" (click)="toggleSide(b)" [attr.aria-label]="(b.unilateral ? 'Log {name} with both sides together' : 'Log {name} by side') | t: { name: b.name }">{{ (b.unilateral ? 'Both sides together' : 'Log by side') | t }}</button> }
              @if (open()) { <button type="button" class="link" [disabled]="busy()" (click)="toggleTimed(b)" [attr.aria-label]="(b.timed ? 'Log {name} by reps' : 'Log {name} by time') | t: { name: b.name }">{{ (b.timed ? 'Log by reps' : 'Log by time') | t }}</button> }
              @if (b.sets.length && open()) { <button type="button" class="link bad" (click)="confirmDeleteExercise(b)" [attr.aria-label]="'Delete all sets of {name}' | t: { name: b.name }">{{ 'Delete all' | t }}</button> }
            </div>
            @if (open() && !closed().has(b.id)) { @if (lastTime()[b.id]; as lt) {
              <div class="last">
                <table class="was" [class.sided]="lt.sided">
                  <caption>{{ 'Last time, {date}' | t: { date: lt.date } }}</caption>
                  <thead [class.sr]="!lt.sided"><tr><th scope="col"><span class="sr">{{ 'Set' | t }}</span></th>@if (lt.sided) { <th scope="col">{{ 'Left' | t }}</th><th scope="col">{{ 'Right' | t }}</th> } @else { <th scope="col">{{ 'Weight' | t }}</th> }</tr></thead>
                  <tbody>
                    @for (r of lt.rows; track $index) {
                      <tr [class.warm]="r.warmup"><th scope="row">{{ r.label }}</th>
                        @for (x of lt.sided && !r.both ? [r.left, r.right] : [r.both]; track $index) {
                          <td [attr.colspan]="lt.sided && r.both ? 2 : null">@if (x) { <span class="lift">{{ setText(x.weight, x.repetitions, x.unit, x.weightUnit) }}</span>&ngsp;<span class="eff">{{ x.toFailure ? ('Failure' | t) : effortText(x.rir, x.effortScale) }}</span> } @else { — }</td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
                @if (lt.note) { <details><summary class="link">{{ 'See your note' | t }}</summary><p>{{ lt.note }}</p></details> }
              </div>
            } }
            @if (!closed().has(b.id)) {
              @if (b.sets.length) {
                <table class="log">
                  <thead class="note"><tr><th scope="col">{{ 'Set' | t }}</th><th scope="col">{{ 'Weight' | t }}</th><th scope="col">{{ (allTimed(b) ? 'Time' : 'Reps') | t }}</th><th scope="col">{{ 'Effort' | t }}</th>@if (open()) { <th><span class="sr">{{ 'Actions' | t }}</span></th> }</tr></thead>
                  <tbody>
                    @for (set of b.sets; track set.id) {
                      @if (editing()?.id === set.id) {
                        <tr><td colspan="5" class="full"><app-set-entry label="Save set" [heading]="{ name: b.name, set: ('Set {n}' | t: { n: setLabel(b, set, false) }), warm: ('Set {n}' | t: { n: setLabel(b, set, true) }) }" [unit]="set.unit ?? 'reps'" [start]="editStart()" [busy]="busy()" (saved)="saveEdit($event)" (cancel)="editing.set(null)" /></td></tr>
                      } @else {
                        @let m = open() ? mark(b, set) : null;
                        <tr [class.marked]="m" [class.warm]="set.warmup">
                          <td class="note">{{ setNumber(set.stepNumber, !!set.warmup, b.sets) }}@if (set.side) { <span class="sd">{{ (set.side === 'left' ? 'L' : 'R') | t }}</span> }</td><td class="num">{{ decimal(fromKg(set.weight, set.weightUnit)) }}<small>{{ set.weightUnit ?? 'kg' }}</small></td><td class="num">{{ set.repetitions }}@if (set.unit === 'seconds') {<small>s</small>}</td><td class="num" [class.failed]="set.toFailure">@if (set.toFailure) { {{ 'Failure' | t }} } @else { <small class="sc">{{ scaleOf(set.effortScale) }}</small>{{ decimal(convert(scaleOf(set.effortScale), set.rir)) }} }</td>
                          @if (open()) { <td class="do" [attr.rowspan]="m ? 2 : null"><button type="button" class="link" (click)="startEdit(set)" [attr.aria-label]="'Edit set {n}' | t: { n: setLabel(b, set) }">{{ 'Edit' | t }}</button><button type="button" class="link bad" (click)="confirmDeleteSet(b, set)" [attr.aria-label]="'Delete set {n}' | t: { n: setLabel(b, set) }">{{ 'Delete' | t }}</button></td> }
                        </tr>
                        @if (m) { <tr class="mkr"><td></td><td colspan="3"><span class="mk" [class.up]="m.dir === 'up'" [class.down]="m.dir === 'down'" [attr.title]="markLabel(m) | t">@if (m.dir !== 'same') { <span aria-hidden="true">{{ m.dir === 'up' ? '▲' : '▼' }} </span>}<span class="sr">{{ markLabel(m) | t }}: </span>{{ markText(m) }}</span></td></tr> }
                      }
                    }
                  </tbody>
                </table>
              }
              @if (adding() === b.id) { <app-set-entry [heading]="{ name: b.name, set: ('Set {n}' | t: { n: setNumber(slotFor(b.id).step, false, b.sets) }), warm: ('Set {n}' | t: { n: setNumber(slotFor(b.id).step, true, b.sets) }) }" [unit]="unitOf(b)" [start]="addStart()" [side]="addSide()" [busy]="busy()" (saved)="addSet($event)" (cancel)="adding.set(0)" /> }
              @else if (open()) {
                <div class="acts"><button type="button" class="btn line plus" (click)="startAdd(b.id); showEntry(b.id)">{{ logLabel(b) }}</button>
                  @if (s.status === 'in_progress' && b.id === lastLogged()) { @if (nextBlock(); as n) { <button type="button" class="btn plus" (click)="goTo(n.id)">{{ 'Next: {name}' | t: { name: n.name } }}</button> } }</div>
              }
              <!-- Always last, so it never sits between the sets and the form. -->
              @if (noteFor(b.id) || noteOpen().has(b.id)) {
                <label class="fld exnote"><span>{{ 'Note on {name}, saved when you leave the box' | t: { name: b.name } }}</span><textarea class="in" rows="2" [placeholder]="'Seat height, how it felt…' | t" [ngModel]="noteFor(b.id)" (ngModelChange)="draftNote(b.id, $event)" (blur)="saveExerciseNote(b.id)"></textarea></label>
              } @else if (b.sets.length || open()) { <button type="button" class="link addnote" (click)="openNote(b.id)" [attr.aria-label]="'Add a note on {name}' | t: { name: b.name }">{{ 'Add a note' | t }}</button> }
            }
          </section>
        } @empty {
          @if (open()) { <app-empty title="Nothing yet" message="Choose an exercise and log the first set." art="bell"><button type="button" class="btn big" (click)="openChoose()">{{ 'Choose exercise' | t }}</button></app-empty> }
          @else { <app-empty title="Nothing logged" message="This session ended without sets." art="bell" /> }
        }

        @if (choosing()) {
          <section class="choose">
            <div class="between"><h2 class="shout h2">{{ 'Which one' | t }}</h2><button type="button" class="link" (click)="choosing.set(false)">{{ 'Cancel' | t }}</button></div>
            <input class="in" type="search" [placeholder]="'Type to filter' | t" [attr.aria-label]="'Filter exercises' | t" [(ngModel)]="filter" />
            <div class="opts">@for (ex of options(); track ex.id) { <button type="button" (click)="choose(ex)"><span class="name">{{ ex.name }}</span><span class="muscle">{{ capital(muscleOf(ex)) }}</span></button> } @empty { <p class="note">{{ 'No exercises found.' | t }}</p> }</div>
            <a class="link make" routerLink="/exercises/new" [queryParams]="{ name: filter().trim() || null, back: here }">{{ 'Not in the list? Make it' | t }}</a>
          </section>
        } @else if (blocks().length && s.status === 'in_progress') {
          <div class="acts more"><button type="button" class="btn big" (click)="openChoose()">{{ 'Another exercise' | t }}</button></div>
        }

        <section class="end">
          <label class="fld"><span>{{ 'Notes, saved when you leave the box' | t }}</span><textarea class="in" rows="3" [placeholder]="'How did it feel?' | t" [(ngModel)]="notes" (blur)="saveNotes()"></textarea></label>
          <div>
            <span class="lab">{{ 'Energy, kept on this screen only' | t }}</span>
            <div class="pick">@for (n of [1, 2, 3, 4, 5]; track n) { <label><input type="radio" name="energy" [checked]="energy() === n" (change)="energy.set(n)" /><span>{{ n }}</span></label> }</div>
          </div>
          <div class="share">
            @if (sets().length) { <button type="button" class="btn line wide" (click)="share()">{{ (s.status === 'in_progress' ? 'Share what I have done so far' : 'Share workout') | t }}</button> }
            @if (s.status === 'in_progress') { <button type="button" class="btn big wide" [disabled]="busy()" (click)="finish()">{{ 'Finish workout' | t }}</button> }
          </div>
        </section>
      }
    </div>
    @if (restLeft() !== null) {
      <div class="rest on-field" role="timer" aria-live="off">
        <span class="note">{{ 'Rest' | t }}</span><span class="num">{{ clock(restLeft()!) }}</span>
        <button type="button" (click)="restBy(-15)" [attr.aria-label]="'15 seconds less' | t">−15</button><button type="button" (click)="restBy(15)" [attr.aria-label]="'15 seconds more' | t">+15</button><button type="button" class="stop" (click)="restEnd.set(null)">{{ 'Skip' | t }}</button>
      </div>
    } @else if (restOver()) {
      <div class="rest on-field over" role="status"><span class="num">{{ 'Rest over' | t }}</span><span class="note">{{ 'Next set when you are ready.' | t }}</span></div>
    }
    <app-confirm-dialog />
  `,
  styles: `
    .top { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 18px 40px; align-items: end; padding: 20px 0 22px; }
    h1 { font-size: clamp(50px, 9.5vw, 156px); margin-left: -.03em; padding-top: 10px; }
    h1.long { font-size: clamp(38px, 5.6vw, 92px); }
    .clock { display: grid; justify-items: end; gap: 6px; }
    .clock .num { font-size: clamp(54px, 7vw, 116px); }
    .tally { display: flex; flex-wrap: wrap; gap: 4px 30px; border-top: 2px solid var(--ink); border-bottom: 2px solid var(--ink); padding: 10px 0; margin-bottom: 24px; color: var(--ink); }
    td.num small.sc { font: 400 13px var(--type); padding: 0 .5em 0 0; vertical-align: middle; }
    td.num.failed { font-size: clamp(20px, 2.2vw, 32px); }
    .locked { margin: -8px 0 18px; }
    .ex { padding: 12px 0 30px; border-bottom: 1px solid var(--hair); }
    .exh { display: flex; align-items: center; gap: 18px; justify-content: space-between; }
    .sd { padding-left: .3em; font-weight: 700; }
    .tog { display: flex; align-items: baseline; gap: 14px; flex: 1; text-align: left; min-height: 56px; min-width: 0; flex-wrap: wrap; }
    .tog .name { font-size: clamp(24px, 3.1vw, 46px); }
    /* Only with a mouse: on a phone the hover stays after a tap and looks like a mark. */
    @media (hover: hover) { .tog:hover .name { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 5px; } }
    /* The exercise being filled: a solid block, like its form. */
    .active .tog { background: var(--field); color: var(--on-field); padding: 10px 14px; }
    .active .tog .note, .active .tog .muscle { color: var(--on-field-soft); opacity: 1; }
    .now { margin-left: auto; font: 700 14px/1 var(--sans); letter-spacing: .08em; text-transform: uppercase; padding: 6px 9px; background: var(--on-field); color: var(--field); }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    .log { table-layout: fixed; }
    /* Same column widths in every table, so the numbers line up from one exercise to the next. */
    .log th:nth-child(1) { width: 15%; } .log th:nth-child(2) { width: 25%; } .log th:nth-child(3) { width: 17%; } .log th:nth-child(4) { width: 25%; }
    .log th { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    th { text-align: left; font-weight: 400; padding: 2px 0; }
    td { border-top: 1px solid var(--hair); padding: 9px 0; vertical-align: middle; }
    td.num { font-size: clamp(34px, 3.6vw, 54px); }
    td.num small { font-size: .38em; font-weight: 600; padding-left: .2em; }
    /* What changed since last time goes under its set, with room for all of it. */
    .marked td:not(.do) { padding-bottom: 0; vertical-align: bottom; }
    .mkr td { border-top: 0; padding: 2px 0 10px; vertical-align: top; }
    .log .warm td.num { color: var(--soft); }
    .do { text-align: right; white-space: nowrap; } .do .link + .link { margin-left: 12px; }
    .full { padding: 0; }
    .plus { min-height: 54px; }
    .more { padding: 28px 0; }
    .choose { border-top: 2px solid var(--ink); margin-top: 26px; padding-top: 20px; }
    .opts { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(290px, 100%), 1fr)); gap: 0 30px; padding-top: 12px; }
    .opts button { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; text-align: left; min-height: 56px; padding: 10px 0; border-bottom: 1px solid var(--hair); }
    .make { display: inline-block; margin-top: 14px; }
    .opts .name { font-size: 20px; } .opts button:hover { background: var(--field); color: var(--on-field); padding: 10px 12px; } .opts button:hover .note, .opts button:hover .muscle { color: var(--on-field-soft); opacity: 1; }
    .end { display: grid; grid-template-columns: 2fr 1.2fr 1fr; gap: 24px 46px; align-items: end; padding-top: 44px; }
    .lab { font-weight: 700; font-size: 15px; }
    /* Last time: a small list of its own, one set per line. */
    .last { margin: 0 0 20px; max-width: 520px; padding-left: 14px; border-left: 3px solid var(--edge); font: 400 15px/1.45 var(--type); color: var(--soft); }
    .active .last { margin-top: 12px; }
    .was { margin: 0; }
    .was caption { text-align: left; font-weight: 700; color: var(--ink); padding-bottom: 4px; }
    .was td, .was tbody th { border-top: 1px solid var(--hair); padding: 6px 10px 6px 0; vertical-align: baseline; }
    .was tr > :first-child { width: 2.6em; }
    .was .lift { color: var(--ink); white-space: nowrap; padding-right: .5em; } .was .eff { white-space: nowrap; }
    .was .warm .lift { color: inherit; }
    details summary { display: inline-flex; align-items: center; min-height: 44px; cursor: pointer; }
    details p { margin: 0; white-space: pre-line; max-width: 60ch; }
    .exnote { margin: 12px 0; max-width: 60ch; }
    .addnote { display: inline-block; margin: 8px 0 12px; }
    .share { display: grid; gap: 14px; align-content: start; }
    .rest { position: fixed; z-index: 50; right: 24px; bottom: 24px; display: flex; align-items: center; gap: 6px 12px; padding: 10px 12px 10px 18px; background: var(--field); color: var(--on-field); box-shadow: 0 6px 24px rgb(0 0 0 / .25); }
    .rest .num { font-size: 34px; min-width: 2.6em; }
    .rest button { min-width: 48px; min-height: 48px; padding: 0 10px; font-weight: 700; border: 2px solid var(--on-field-soft); }
    .rest button:hover { background: var(--on-field); color: var(--field); }
    .rest .stop { border-color: var(--on-field); }
    /* Room at the end of the page, so the timer never hides the last button. */
    .sheet.resting { padding-bottom: 96px; }
    .rest.over { flex-direction: column; align-items: flex-start; gap: 0; padding: 12px 18px; }
    @media (max-width: 1080px) { .rest { left: 10px; right: 10px; bottom: calc(68px + env(safe-area-inset-bottom)); gap: 6px 8px; padding-left: 14px; } .rest .num { margin-right: auto; min-width: 0; } }
    @media (max-width: 860px) { .top, .end { grid-template-columns: 1fr; } .clock { justify-items: start; } }
    @media (max-width: 520px) {
      .sided .eff { display: block; }
      .do .link { display: block; margin-left: auto !important; min-height: 44px; }
      /* A short header, so the first exercise shows without scrolling. */
      .top { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 14px; padding: 12px 0 14px; }
      .top .note { font-size: 13px; }
      h1 { font-size: 40px; padding-top: 4px; } h1.long { font-size: clamp(26px, 8.4vw, 40px); overflow-wrap: normal; }
      .clock { justify-items: end; }
      .clock .num { font-size: 30px; }
      .tally { gap: 2px 16px; padding: 8px 0; margin-bottom: 12px; font-size: 13px; }
      .ex { padding: 6px 0 22px; }
      /* The name takes the whole line; its actions go under it. */
      .exh { flex-wrap: wrap; gap: 0 22px; justify-content: flex-start; }
      .exh .tog { flex-basis: 100%; }
      .exh > .link { min-height: 44px; }
    }
  `,
})
export class SessionDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sessionService = inject(SessionService);
  private readonly setService = inject(ExerciseSetService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly exerciseService = inject(ExerciseService);
  private readonly effort = inject(EffortService);
  protected readonly convert = convert;
  protected readonly scaleOf = scaleOf;
  private readonly toast = inject(ToastService);
  private readonly syncs = inject(SyncService);
  private readonly location = inject(Location);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected readonly pad = pad;
  protected readonly num = number;
  protected readonly capital = capital;
  protected readonly muscleOf = muscleOf;
  protected readonly weekday = weekday;
  protected readonly fullDate = fullDate;

  protected readonly session = signal<WorkoutSession | null>(null);
  protected readonly sets = signal<ExerciseSet[]>([]);
  private readonly exercises = signal<Exercise[]>([]);
  private readonly allSessions = signal<WorkoutSession[]>([]);
  protected readonly planned = signal<RoutineExercise[]>([]);
  protected readonly lastLogged = signal(0);
  private readonly extra = signal<number[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly choosing = signal(false);
  protected readonly filter = signal('');
  protected readonly closed = signal<Set<number>>(new Set());
  protected readonly adding = signal(0);
  protected readonly addStart = signal<SetValues>(NO_VALUES);
  /** The side of the set being logged, for an exercise logged by side. */
  protected readonly addSide = signal<Side | null>(null);
  protected readonly editing = signal<ExerciseSet | null>(null);
  protected readonly editStart = signal<SetValues>(NO_VALUES);
  protected readonly energy = signal(0);
  protected readonly notes = signal('');
  protected readonly plural = plural;
  private readonly now = signal(Date.now());
  /** Sets of the previous session with each exercise, for "Last time" and the first set of today. */
  private readonly history = signal<Record<number, ExerciseSet[]>>({});
  private readonly asked = new Set<number>();
  protected readonly lastTime = computed(() => {
    const out: Record<number, { date: string; rows: SetRow[]; sided: boolean; note: string }> = {};
    for (const [id, sets] of Object.entries(this.history())) {
      if (!sets.length) continue;
      out[+id] = {
        note: this.allSessions().find((x) => x.id === sets[0].wsessionId)?.exerciseNotes?.[id] ?? '',
        date: new Date(sets[0].createdAt).toLocaleDateString(locale, { month: 'short', day: 'numeric' }),
        rows: setRows(sets),
        sided: sets.some((s) => s.side),
      };
    }
    return out;
  });
  /** Rest between sets: starts when a set is logged, buzzes when it ends. */
  protected readonly restEnd = signal<number | null>(null);
  protected readonly restOver = signal(false);
  private restSecs = savedRest();
  protected readonly restLeft = computed(() => { const e = this.restEnd(); return e === null ? null : Math.max(0, Math.ceil((e - this.now()) / 1000)); });
  protected clock(secs: number): string { return `${Math.floor(secs / 60)}:${pad(secs % 60)}`; }
  private id = 0;
  /** Where the exercise form comes back to after making a missing exercise. */
  protected get here(): string { return `/sessions/${this.id}`; }

  /** Only an open session can change its sets. */
  protected readonly open = computed(() => this.session()?.status === 'in_progress');
  protected readonly markText = markText;
  protected readonly effortText = effortText;
  protected readonly setText = setText;
  protected readonly setNumber = setNumber;
  protected readonly countSets = countSets;
  protected readonly decimal = decimal;
  protected readonly fromKg = fromKg;
  /** The set against the one in the same place last time; null when there was none. */
  protected mark(b: Block, set: ExerciseSet): SetMark | null { return compareSet(set, b.sets, this.history()[set.exerciseId] ?? []); }
  protected markLabel(m: SetMark): string { return m.dir === 'up' ? 'Better than last time' : m.dir === 'down' ? 'Worse than last time' : 'Same as last time'; }
  protected readonly volume = computed(() => volume(this.sets()));
  protected readonly logged = computed(() => new Set(this.sets().map((s) => s.exerciseId)).size);

  /** Routine exercises first in their order, then anything else in the order it was trained. */
  protected readonly blocks = computed<Block[]>(() => {
    const byId = new Map(this.exercises().map((e) => [e.id, e]));
    const done = new Set(this.sets().map((s) => s.exerciseId));
    // A finished session only shows what was really trained.
    const plan = this.planned().filter((p) => this.session()?.status === 'in_progress' || done.has(p.exerciseId));
    const trained = trainedOrder(this.sets());
    const ids = [...new Set([...plan.map((p) => p.exerciseId), ...trained, ...this.extra()])];
    return ids.map((id) => {
      return {
        id,
        name: byId.get(id)?.name ?? `Exercise ${id}`,
        muscle: byId.has(id) ? muscleOf(byId.get(id)!) : '',
        unilateral: !!byId.get(id)?.unilateral,
        timed: !!byId.get(id)?.timed,
        sets: this.sets().filter((s) => s.exerciseId === id).sort(bySetThenSide),
      };
    });
  });

  /**
   * The exercise being filled: the one with the form open, else the last one
   * logged, so it stays marked during the rest. 0 when there is none.
   */
  protected readonly activeId = computed(() => (this.open() ? this.adding() || this.editing()?.exerciseId || this.lastLogged() : 0));

  protected unitOf(b: Block | undefined): SetUnit { return b?.timed ? 'seconds' : 'reps'; }
  protected allTimed(b: Block): boolean { return b.sets.every((s) => s.unit === 'seconds'); }

  protected readonly filled = computed(() => {
    const done = new Set(this.sets().map((s) => s.exerciseId));
    return this.planned().filter((p) => done.has(p.exerciseId)).length;
  });

  /** The first exercise still empty after the last one logged; if none, the first empty one. */
  protected readonly nextBlock = computed<Block | undefined>(() => {
    const list = this.blocks();
    const at = list.findIndex((b) => b.id === this.lastLogged());
    return [...list.slice(at + 1), ...list.slice(0, at + 1)].find((b) => b.sets.length === 0);
  });

  protected readonly options = computed(() => {
    const shown = new Set(this.blocks().map((b) => b.id));
    return findExercises(this.exercises().filter((e) => !shown.has(e.id)), this.filter());
  });

  protected readonly position = computed(() => {
    // In the order they were trained, not the order they were saved.
    const ids = this.allSessions().filter((s) => s.userId === this.session()?.userId)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()).map((s) => s.id);
    const i = ids.indexOf(this.session()?.id ?? 0);
    return i < 0 ? '' : t('{n} of {total}', { n: i + 1, total: ids.length });
  });

  protected readonly elapsed = computed(() => {
    const s = this.session();
    if (!s) return '';
    const end = s.endTime ? new Date(s.endTime).getTime() : this.now();
    const secs = Math.max(0, Math.floor((end - new Date(s.startTime).getTime()) / 1000));
    return `${pad(Math.floor(secs / 3600))}:${pad(Math.floor((secs % 3600) / 60))}:${pad(secs % 60)}`;
  });

  constructor() {
    // A session made without internet has a local id (negative) until it syncs.
    // Then the address takes the real one, so links and reloads keep working.
    effect(() => {
      this.syncs.version();
      untracked(() => {
        if (this.id >= 0) return;
        this.sessionService.getById(this.id).subscribe({
          next: (res) => { if (res.data.id > 0) { this.id = res.data.id; this.session.set(res.data); this.location.replaceState(`/sessions/${res.data.id}`); } },
          error: () => undefined,
        });
      });
    });
  }

  ngOnInit() {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.id) { this.loading.set(false); return; }
    const timer = setInterval(() => { this.now.set(Date.now()); this.tickRest(); }, 1000);
    this.destroyRef.onDestroy(() => clearInterval(timer));

    this.exerciseService.getAll({ limit: 5000 }).subscribe({
      next: (res) => this.exercises.set(res.data),
      error: (err) => this.error.set(apiMessage(err)),
    });
    this.sessionService.getAll({ limit: 1000 }).pipe(catchError(() => of(null))).subscribe((res) => this.allSessions.set(res?.data ?? []));
    this.load();
  }

  private load() {
    this.sessionService.getById(this.id).subscribe({
      next: (res) => { this.session.set(res.data); this.notes.set(res.data.observations ?? ''); this.loadTraining(res.data); },
      error: (err) => { this.loadError.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  private loadTraining(s: WorkoutSession) {
    forkJoin({
      plan: s.routineId ? this.routineExerciseService.getByRoutine(s.routineId).pipe(catchError((e) => { this.error.set(apiMessage(e)); return of(null); })) : of(null),
      sets: this.setService.getAll({ wsessionId: this.id, limit: 1000 }),
    }).subscribe({
      next: ({ plan, sets }) => {
        this.planned.set([...(plan?.data ?? [])].sort((a, b) => a.stepNumber - b.stepNumber));
        this.sets.set(sets.data);
        // An exercise stays on screen even if all its sets are deleted later.
        this.extra.set(trainedOrder(sets.data));
        this.loading.set(false);
        const next = this.nextBlock();
        if (s.status === 'in_progress') {
          this.loadHistory(this.blocks().map((b) => b.id));
          if (next) this.startAdd(next.id);
        }
      },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  /** The previous session's sets of each exercise, asked once per exercise. */
  private loadHistory(ids: number[]) {
    const userId = this.session()?.userId;
    for (const id of ids) {
      if (!userId || this.asked.has(id)) continue;
      this.asked.add(id);
      this.setService.getAll({ userId, exerciseId: id, order: '0', limit: 40 }).pipe(catchError(() => of(null))).subscribe((res) => {
        const before = (res?.data ?? []).filter((x) => x.wsessionId !== this.id);
        const lastSession = before[0]?.wsessionId;
        const sets = before.filter((x) => x.wsessionId === lastSession).sort(bySetThenSide);
        this.history.update((h) => ({ ...h, [id]: sets }));
        // The entry may already be open with zeros: fill it with last time's numbers.
        if (this.adding() === id && !this.blocks().find((b) => b.id === id)?.sets.length) this.startAdd(id);
      });
    }
  }

  private tickRest() {
    const left = this.restLeft();
    if (left === null || left > 0) return;
    this.restEnd.set(null);
    this.restOver.set(true);
    try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ }
    setTimeout(() => this.restOver.set(false), 5000);
  }

  /** Changes this rest and remembers the new length for the next ones. */
  protected restBy(secs: number) {
    const end = this.restEnd();
    if (end === null) return;
    this.restEnd.set(Math.max(Date.now(), end + secs * 1000));
    this.restSecs = Math.min(600, Math.max(15, this.restSecs + secs));
    try { localStorage.setItem('gg_rest', String(this.restSecs)); } catch { /* private mode */ }
  }

  private loadSets() {
    this.setService.getAll({ wsessionId: this.id, limit: 1000 }).subscribe({
      next: (res) => { this.sets.set(res.data); this.loading.set(false); },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  private fail = (err: Parameters<typeof apiMessage>[0]) => { this.busy.set(false); this.error.set(apiMessage(err)); };

  protected toggle(id: number) {
    this.closed.update((c) => { const n = new Set(c); if (!n.delete(id)) n.add(id); return n; });
  }

  protected openChoose() { this.filter.set(''); this.choosing.set(true); }

  protected choose(ex: Exercise) {
    this.extra.update((x) => [...x, ex.id]);
    this.choosing.set(false);
    this.loadHistory([ex.id]);
    this.startAdd(ex.id);
  }

  /** Where the next set of an exercise goes: its number, and its side when logged by side. */
  protected slotFor(id: number): { step: number; side: Side | null } {
    const b = this.blocks().find((x) => x.id === id);
    return nextSlot(b?.sets ?? [], !!b?.unilateral, firstSide());
  }

  protected logLabel(b: Block): string {
    const slot = this.slotFor(b.id), side = slot.side;
    const step = setNumber(slot.step, this.warmupNext(b, slot.step, side), b.sets);
    return side ? t('Log set {n}, {side}', { n: step, side: t(side === 'left' ? 'Left' : 'Right') }) : t('Log set {n}', { n: step });
  }

  /** "2" or "2 Left", for labels that name one set. */
  protected setLabel(b: Block, s: ExerciseSet, warmup = !!s.warmup): string {
    const n = setNumber(s.stepNumber, warmup, b.sets.filter((x) => x.id !== s.id));
    return s.side ? `${n} ${t(s.side === 'left' ? 'Left' : 'Right')}` : n;
  }

  /**
   * Whether the next set is offered as a warm-up: the other side of one, or,
   * before any effective set today, when the same set was one last time.
   */
  private warmupNext(b: Block | undefined, step: number, side: Side | null): boolean {
    const other = side && b?.sets.find((s) => s.stepNumber === step && s.side && s.side !== side);
    if (other) return !!other.warmup;
    if (b?.sets.some((s) => !s.warmup)) return false;
    return (this.history()[b?.id ?? 0] ?? []).some((s) => s.stepNumber === step && s.warmup);
  }

  /** Switches the exercise between by side and both together, for this person. */
  protected toggleSide(b: Block) {
    this.busy.set(true); this.error.set(null);
    this.exerciseService.setUnilateral(b.id, !b.unilateral).subscribe({
      next: ({ data }) => {
        this.busy.set(false);
        this.exercises.update((list) => list.map((e) => (e.id === b.id ? { ...e, unilateral: !!data.unilateral } : e)));
        if (this.adding() === b.id) this.startAdd(b.id);
      },
      error: this.fail,
    });
  }

  /** Switches the exercise between seconds and reps, for this person. Sets already logged keep their unit. */
  protected toggleTimed(b: Block) {
    this.busy.set(true); this.error.set(null);
    this.exerciseService.setTimed(b.id, !b.timed).subscribe({
      next: ({ data }) => {
        this.busy.set(false);
        this.exercises.update((list) => list.map((e) => (e.id === b.id ? { ...e, timed: !!data.timed } : e)));
        if (this.adding() === b.id) this.startAdd(b.id);
      },
      error: this.fail,
    });
  }

  /** Scrolls only as needed for the whole form, with its button, to be above the bottom bar. */
  protected showEntry(id: number) {
    afterNextRender(() => this.host.nativeElement.querySelector(`#ex${id} .entry`)?.scrollIntoView({ block: 'nearest' }), { injector: this.injector });
  }

  protected goTo(id: number) {
    this.closed.update((c) => { const n = new Set(c); n.delete(id); return n; });
    this.startAdd(id);
    afterNextRender(() => {
      const box = this.host.nativeElement.querySelector<HTMLElement>(`#ex${id}`);
      box?.scrollIntoView({ block: 'center' });
      box?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true });
    }, { injector: this.injector });
  }

  /**
   * Opens the entry with the numbers of the previous set (today's, or else last
   * session's first), so repeating it takes one tap. A warm-up follows warm-ups
   * and an effective set effective ones, when there are any. By side, the previous set
   * of the same side; `from` fills the second side with what the first got.
   * Only sets in the exercise's unit count: 8 reps are not 8 seconds.
   */
  protected startAdd(id: number, from?: SetValues) {
    this.editing.set(null);
    const { step, side } = this.slotFor(id);
    const same = (x: ExerciseSet) => !side || x.side === side;
    const block = this.blocks().find((b) => b.id === id);
    const inUnit = (x: ExerciseSet) => (x.unit ?? 'reps') === this.unitOf(block);
    const today = (block?.sets ?? []).filter(inUnit);
    const before = (this.history()[id] ?? []).filter(inUnit);
    const warmup = from ? from.warmup : this.warmupNext(block, step, side);
    const kind = (x: ExerciseSet) => !!x.warmup === warmup;
    const prev = today.filter((x) => same(x) && kind(x)).at(-1) ?? before.find((x) => same(x) && kind(x)) ?? today.filter(same).at(-1) ?? before.find(same) ?? today.at(-1) ?? before[0];
    const weightUnit: WeightUnit = prev?.weightUnit ?? (prev ? 'kg' : lastWeightUnit());
    const scale = this.effort.last();
    this.addStart.set(from ? { ...from, toFailure: false, side } : prev ? { weight: prev.weight, repetitions: prev.repetitions, rir: prev.rir, toFailure: false, scale, side, warmup, weightUnit } : { ...NO_VALUES, scale, side, warmup, weightUnit });
    this.addSide.set(side);
    this.adding.set(id);
  }

  protected addSet(v: SetValues) {
    const exerciseId = this.adding();
    const { step } = this.slotFor(exerciseId);
    const unit = this.unitOf(this.blocks().find((b) => b.id === exerciseId));
    const side = v.side ?? undefined;
    const atStep = this.sets().filter((s) => s.exerciseId === exerciseId && s.stepNumber === step);
    // The side a set starts with is the one the next sets start with.
    if (side && !atStep.length) rememberFirstSide(side);
    this.busy.set(true); this.error.set(null);
    this.setService.create({ wsessionId: this.id, exerciseId, weight: v.weight, repetitions: v.repetitions, unit, rir: v.rir ?? undefined, toFailure: v.toFailure, effortScale: v.scale === 'RPE' ? 'rpe' : 'rir', side, warmup: v.warmup, weightUnit: v.weightUnit, stepNumber: step }).subscribe({
      next: (res) => {
        this.busy.set(false); this.lastLogged.set(exerciseId); this.sets.update((s) => [...s, res.data]);
        // One side done: the other side of the same set comes next, without a rest.
        if (side && !atStep.some((s) => s.side && s.side !== side)) { this.startAdd(exerciseId, v); return; }
        this.adding.set(0);
        this.restOver.set(false); this.restEnd.set(Date.now() + this.restSecs * 1000);
      },
      error: this.fail,
    });
  }

  protected startEdit(set: ExerciseSet) {
    this.adding.set(0);
    this.editStart.set({ weight: set.weight, repetitions: set.repetitions, rir: set.rir, toFailure: set.toFailure, scale: scaleOf(set.effortScale), side: set.side ?? null, warmup: !!set.warmup, weightUnit: set.weightUnit ?? 'kg' });
    this.editing.set(set);
  }

  protected saveEdit(v: SetValues) {
    const set = this.editing();
    if (!set) return;
    this.busy.set(true); this.error.set(null);
    this.setService.update(set.id, { weight: v.weight, repetitions: v.repetitions, rir: v.rir ?? undefined, toFailure: v.toFailure, effortScale: v.scale === 'RPE' ? 'rpe' : 'rir', warmup: v.warmup, weightUnit: v.weightUnit }).subscribe({
      next: () => { this.busy.set(false); this.editing.set(null); this.toast.show('Set updated'); this.loadSets(); },
      error: this.fail,
    });
  }

  private readonly trash = inject(TrashService);

  /** Without an account nothing is asked: the toast takes it back. */
  private removeWithUndo(ids: number[], text: string, then: () => void = () => undefined) {
    this.error.set(null);
    this.trash.removeSets(ids).then((undo) => { then(); this.loadSets(); this.toast.undo(text, async () => { await undo(); this.loadSets(); }); }, (err) => { this.fail(err); this.loadSets(); });
  }

  protected confirmDeleteSet(b: Block, set: ExerciseSet) {
    if (this.syncs.isGuest) { this.removeWithUndo([set.id], 'Set deleted'); return; }
    this.dialog().open({
      title: 'Delete set?', message: t('Set {n} of {name}, {weight} for {reps}.', { n: this.setLabel(b, set), name: b.name, weight: weightText(set.weight, set.weightUnit), reps: amount(set.repetitions, set.unit) }), confirmText: 'Delete set',
      onConfirm: () => this.setService.delete(set.id).subscribe({ next: () => { this.toast.show('Set deleted'); this.loadSets(); }, error: this.fail }),
    });
  }

  protected confirmDeleteExercise(b: Block) {
    if (this.syncs.isGuest) { this.removeWithUndo(b.sets.map((s) => s.id), 'Exercise removed', () => this.extra.update((x) => x.filter((i) => i !== b.id))); return; }
    this.dialog().open({
      title: 'Delete all?', message: t('All {n} sets of {name} in this session will be deleted.', { n: b.sets.length, name: b.name }), confirmText: 'Delete sets',
      onConfirm: () => from(b.sets).pipe(concatMap((s) => this.setService.delete(s.id)), last()).subscribe({
        next: () => { this.extra.update((x) => x.filter((i) => i !== b.id)); this.toast.show('Exercise removed'); this.loadSets(); },
        error: (err) => { this.fail(err); this.loadSets(); },
      }),
    });
  }

  /** Notes on each exercise being written, before they are saved. */
  protected readonly noteDrafts = signal<Record<number, string>>({});
  /** Exercises whose note box was opened, though still empty. */
  protected readonly noteOpen = signal<Set<number>>(new Set());

  protected noteFor(id: number): string {
    return this.noteDrafts()[id] ?? this.session()?.exerciseNotes?.[id] ?? '';
  }

  protected openNote(id: number) {
    this.noteOpen.update((x) => new Set(x).add(id));
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLTextAreaElement>(`#ex${id} .exnote textarea`)?.focus(), { injector: this.injector });
  }

  protected draftNote(id: number, text: string) { this.noteDrafts.update((d) => ({ ...d, [id]: text })); }

  /** Saved with the session, like its notes, also once it is finished. */
  protected saveExerciseNote(id: number) {
    const s = this.session();
    const text = (this.noteDrafts()[id] ?? '').trim();
    if (!s || !(id in this.noteDrafts()) || text === (s.exerciseNotes?.[id] ?? '')) return;
    const exerciseNotes: Record<string, string> = { ...(s.exerciseNotes ?? {}), [id]: text };
    if (!text) delete exerciseNotes[id];
    this.sessionService.update(this.id, { exerciseNotes }).subscribe({
      next: () => {
        this.session.update((x) => (x ? { ...x, exerciseNotes } : x));
        this.noteDrafts.update((d) => { const n = { ...d }; delete n[id]; return n; });
        this.toast.show('Note saved');
      },
      error: this.fail,
    });
  }

  /** What was logged so far, as a message: the phone's share sheet, or else copied. */
  protected async share() {
    const s = this.session();
    if (!s) return;
    const heading = `${s.observations || t('Workout session')} · ${fullDate(s.startTime)}`;
    const text = sessionText(heading, this.blocks().map((b) => ({ name: b.name, note: this.noteFor(b.id), sets: b.sets })));
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch (err) { if ((err as Error)?.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older web views: copy through a hidden box.
      const box = document.createElement('textarea');
      box.value = text; box.style.position = 'fixed'; box.style.opacity = '0';
      document.body.appendChild(box); box.select(); document.execCommand('copy'); box.remove();
    }
    this.toast.show('Copied. Paste it in any chat');
  }

  protected saveNotes() {
    const s = this.session();
    const text = this.notes();
    if (!s || text === (s.observations ?? '')) return;
    this.sessionService.update(this.id, { observations: text }).subscribe({
      next: () => { this.session.update((x) => (x ? { ...x, observations: text } : x)); this.toast.show('Notes saved'); },
      error: this.fail,
    });
  }

  protected finish() {
    this.busy.set(true);
    this.sessionService.update(this.id, { status: 'finished', endTime: new Date().toISOString() }).subscribe({
      next: () => { this.busy.set(false); this.adding.set(0); this.restEnd.set(null); this.toast.show('Session finished'); this.load(); },
      error: this.fail,
    });
  }
}

function savedRest(): number {
  try { return Number(localStorage.getItem('gg_rest')) || 120; } catch { return 120; }
}
