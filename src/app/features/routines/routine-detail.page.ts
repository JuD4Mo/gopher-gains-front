import { Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../services/exercise.service';
import { RoutineExerciseService } from '../../services/routine-exercise.service';
import { RoutineService } from '../../services/routine.service';
import type { Exercise } from '../../models/exercise.model';
import type { RoutineExercise } from '../../models/routine-exercise.model';
import type { Routine } from '../../models/routine.model';
import { canEditRoutine } from './can-edit';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyComponent, ErrorComponent, LoadingComponent, SleeveComponent } from '../../shared/components/ui';
import { apiMessage, capital, findExercises, pad } from '../../shared/format';
import { TrashService } from '../../core/offline/trash';
import { ToastService } from '../../shared/services/toast.service';
import { muscleOf } from '../../shared/muscles';
import { TPipe, t, plural } from '../../core/i18n/i18n';

@Component({
  selector: 'app-routine-detail',
  imports: [TPipe, RouterLink, FormsModule, SleeveComponent, LoadingComponent, ErrorComponent, EmptyComponent, ConfirmDialogComponent],
  template: `
    <div class="sheet">
      <a routerLink="/routines" class="back">{{ 'Back to routines' | t }}</a>
      @if (loading()) { <app-loading /> }
      @else if (!routine()) { <app-empty title="Not found" [message]="loadError() ?? 'This routine does not exist.'" art="web" /> }
      @else {
        @let r = routine()!;
        <div class="split flip top">
          <div class="cover">
            <app-sleeve [seed]="r.id" [title]="r.name" />
            <p class="desc">{{ r.description }}</p>
            <p class="note">{{ (r.type === 'default' ? '{days} a week. Default routine.' : '{days} a week. Customized routine.') | t: { days: plural(r.frequency, '{n} day', '{n} days') } }}</p>
            <div class="acts"><a routerLink="/sessions/new" [queryParams]="{ routine: r.id }" class="btn">{{ 'Start workout' | t }}</a>@if (canEdit()) { <a [routerLink]="['/routines', r.id, 'edit']" class="link">{{ 'Edit routine' | t }}</a> }</div>
          </div>
          <div>
            <h1 class="shout ttl1">{{ r.name }}</h1>
            <app-error [message]="error()" />
            <ol class="tracks">
              @for (re of moves(); track re.exerciseId; let first = $first, last = $last) {
                @let name = byId()[re.exerciseId]?.name ?? ('Exercise {n}' | t: { n: re.exerciseId });
                <li class="track">
                  <span class="num step">{{ re.stepNumber }}</span>
                  <span class="ttl name">{{ name }}</span>
                  <span class="sub">@if (byId()[re.exerciseId]; as e) { {{ capital(muscleOf(e)) }} }</span>
                  <span class="dots"></span>
                  @if (canEdit()) {
                    <span class="edit">
                      @if (moves().length > 1) {
                        <button type="button" class="shift" [id]="'up-' + re.exerciseId" [disabled]="first" (click)="shift(re, -1)" [attr.aria-label]="'Move {name} up' | t: { name: name }"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7" /></svg></button>
                        <button type="button" class="shift" [id]="'down-' + re.exerciseId" [disabled]="last" (click)="shift(re, 1)" [attr.aria-label]="'Move {name} down' | t: { name: name }"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M5 12l7 7 7-7" /></svg></button>
                      }
                      <button type="button" class="link bad" (click)="confirmRemove(re)" [attr.aria-label]="'Remove {name}' | t: { name: name }">{{ 'Remove' | t }}</button>
                    </span>
                  }
                </li>
              } @empty { <li class="note" style="padding: 20px 0">{{ 'No exercises in this routine yet.' | t }}</li> }
            </ol>
            <p class="sr" role="status">{{ moved() }}</p>
            @if (!canEdit()) {}
            @else if (adding()) {
              <form class="add" (ngSubmit)="add()">
                <div class="which">
                  @if (byId()[newExercise()]; as ex) {
                    <div class="fld"><span>{{ 'Exercise' | t }}</span></div>
                    <div class="chosen"><span class="name">{{ ex.name }}</span><span class="muscle">{{ capital(muscleOf(ex)) }}</span><button #change type="button" class="link" (click)="unchoose()">{{ 'Change' | t }}</button></div>
                  } @else {
                    <label class="fld"><span>{{ 'Exercise' | t }}</span><input #search class="in" type="search" [placeholder]="'Search by name or muscle' | t" autocomplete="off" [(ngModel)]="query" name="query" (keydown.enter)="$event.preventDefault()" /></label>
                    <p class="note count" role="status">{{ found().length > max ? ('Showing {max} of {n}. Type to narrow it down.' | t: { max: max, n: found().length }) : plural(found().length, '{n} exercise.', '{n} exercises.') }}</p>
                    <div class="opts">
                      @for (ex of shown(); track ex.id) { <button type="button" (click)="choose(ex)"><span class="name">{{ ex.name }}</span><span class="muscle">{{ capital(muscleOf(ex)) }}</span></button> }
                      @empty { <p class="note">{{ 'Try another name.' | t }}</p> }
                    </div>
                    @if (shown().length < found().length) { <button type="button" class="link more" (click)="showAll.set(query())">{{ 'Show all {n}' | t: { n: found().length } }}</button> }
                    <a class="link make" routerLink="/exercises/new" [queryParams]="{ name: query().trim() || null, back: here }">{{ 'Not in the list? Make it' | t }}</a>
                  }
                </div>
                <div><label class="fld"><span>{{ 'Step' | t }}</span><input class="in" type="number" min="1" [(ngModel)]="newStep" name="step" aria-describedby="step-note" /></label>
                  <p class="note" id="step-note">{{ 'The place of this exercise in the routine: 1 goes first. Each number is used once.' | t }}</p></div>
                <div class="acts"><button class="btn" [disabled]="!newExercise() || !newStep() || saving()">{{ 'Add to routine' | t }}</button><button type="button" class="link" (click)="adding.set(false)">{{ 'Cancel' | t }}</button></div>
              </form>
            } @else { <div class="acts" style="padding-top: 22px"><button type="button" class="btn line" (click)="startAdd()">{{ 'Add exercise' | t }}</button></div> }
          </div>
        </div>
      }
    </div>
    <app-confirm-dialog />
  `,
  styles: `
    .top { padding-top: 22px; }
    .cover { display: grid; gap: 14px; position: sticky; top: 90px; }
    .desc { font-size: 19px; }
    .ttl1 { font-size: clamp(54px, 9vw, 150px); margin-left: -.03em; padding-bottom: 26px; }
    .step { font-size: 38px; min-width: 1.5ch; }
    .edit { display: flex; align-items: center; align-self: center; gap: 4px; order: 6; margin-left: auto; } .edit .link { margin-left: 10px; }
    .shift { display: grid; place-items: center; width: 44px; height: 44px; } .shift:disabled { opacity: .25; }
    .shift svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.5; }
    .add { display: grid; grid-template-columns: minmax(0, 1fr) 210px; gap: 20px 36px; align-items: start; padding: 26px 0 0; }
    .count { margin: 8px 0; }
    .opts { max-height: 330px; overflow-y: auto; border-top: 1px solid var(--hair); }
    .opts button, .chosen { display: flex; justify-content: space-between; align-items: baseline; gap: 14px; width: 100%; min-height: 52px; padding: 10px 8px 10px 0; border-bottom: 1px solid var(--hair); text-align: left; }
    .opts button:hover { background: var(--field); color: var(--on-field); padding-left: 10px; } .opts button:hover .note, .opts button:hover .muscle { color: var(--on-field-soft); opacity: 1; }
    .opts :focus-visible { outline-offset: -3px; }
    .make { display: inline-block; margin-top: 10px; }
    .more { display: block; margin-top: 10px; }
    .opts .name, .chosen .name { font-size: 19px; } .chosen .name { flex: 1; }
    #step-note { margin: 8px 0 0; }
    @media (max-width: 620px) { .add { grid-template-columns: minmax(0, 1fr); } }
    .add .acts { grid-column: 1 / -1; }
    @media (max-width: 900px) { .cover { position: static; max-width: 460px; } }
  `,
})
export class RoutineDetailPage implements OnInit {
  private readonly injector = inject(Injector);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly routineService = inject(RoutineService);
  private readonly routineExerciseService = inject(RoutineExerciseService);
  private readonly exerciseService = inject(ExerciseService);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);

  protected readonly pad = pad;
  protected readonly capital = capital;
  protected readonly muscleOf = muscleOf;
  protected readonly routine = signal<Routine | null>(null);
  protected readonly canEdit = computed(() => canEditRoutine(this.routine(), this.auth));
  protected readonly moves = signal<RoutineExercise[]>([]);
  private readonly all = signal<Exercise[]>([]);
  protected readonly byId = computed<Record<number, Exercise | undefined>>(() => Object.fromEntries(this.all().map((e) => [e.id, e])));
  protected readonly free = computed(() => {
    const used = new Set(this.moves().map((m) => m.exerciseId));
    return this.all().filter((e) => !used.has(e.id));
  });
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly adding = signal(false);
  protected readonly saving = signal(false);
  /** Said to screen readers after an exercise changes place. */
  protected readonly moved = signal('');
  private shifting = false;
  protected readonly newExercise = signal(0);
  protected readonly newStep = signal(1);
  protected readonly query = signal('');
  /** Drawing more than a thousand rows would make typing slow. */
  protected readonly max = 30;
  /** The query for which the whole list was asked for; typing again cuts it back to max. */
  protected readonly showAll = signal<string | null>(null);
  protected readonly plural = plural;
  /** Every word must appear, in any order ("press bench" finds "Barbell bench press"), best matches first. */
  protected readonly found = computed(() => findExercises(this.free(), this.query()));
  protected readonly shown = computed(() => this.showAll() === this.query() ? this.found() : this.found().slice(0, this.max));
  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly changeButton = viewChild<ElementRef<HTMLButtonElement>>('change');
  private id = 0;
  /** Where the exercise form comes back to after making a missing exercise. */
  protected get here(): string { return `/routines/${this.id}`; }

  ngOnInit() {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.id) { this.loading.set(false); return; }
    forkJoin({
      routine: this.routineService.getById(this.id),
      moves: this.routineExerciseService.getByRoutine(this.id).pipe(catchError((e) => { this.error.set(apiMessage(e)); return of(null); })),
      all: this.exerciseService.getAll({ limit: 5000 }).pipe(catchError(() => of(null))),
    }).subscribe({
      next: (r) => {
        this.routine.set(r.routine.data);
        this.moves.set(r.moves?.data ?? []);
        this.all.set(r.all?.data ?? []);
        this.loading.set(false);
      },
      error: (err) => { this.loadError.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  private reload() {
    this.routineExerciseService.getByRoutine(this.id).subscribe({
      next: (res) => this.moves.set(res.data),
      error: (err) => this.error.set(apiMessage(err)),
    });
  }

  protected startAdd() {
    this.error.set(null);
    this.newExercise.set(0);
    this.query.set('');
    this.newStep.set(Math.max(0, ...this.moves().map((m) => m.stepNumber)) + 1);
    this.adding.set(true);
    this.focus(this.searchBox);
  }

  protected choose(ex: Exercise) { this.newExercise.set(ex.id); this.focus(this.changeButton); }
  protected unchoose() { this.newExercise.set(0); this.focus(this.searchBox); }

  /** The pressed button is gone after the change, so the keyboard needs a new place. */
  private focus(target: () => ElementRef<HTMLElement> | undefined) {
    afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
  }

  protected add() {
    if (!this.newExercise() || !this.newStep()) return;
    this.error.set(null);
    this.saving.set(true);
    this.routineExerciseService.addExercise({ routineId: this.id, exerciseId: this.newExercise(), stepNumber: this.newStep() }).subscribe({
      next: () => { this.saving.set(false); this.adding.set(false); this.reload(); },
      error: (err) => { this.saving.set(false); this.error.set(apiMessage(err)); },
    });
  }

  /** One place up or down: trades step numbers with its neighbor. */
  protected shift(re: RoutineExercise, by: -1 | 1) {
    const rows = this.moves();
    const at = rows.indexOf(re);
    const other = rows[at + by];
    if (!other || this.shifting) return;
    this.shifting = true;
    this.error.set(null);
    this.routineExerciseService.updateStep(this.id, re.exerciseId, { stepNumber: other.stepNumber }).subscribe({
      next: () => {
        this.shifting = false;
        const next = rows.slice();
        next[at + by] = { ...re, stepNumber: other.stepNumber };
        next[at] = { ...other, stepNumber: re.stepNumber };
        this.moves.set(next);
        this.moved.set(t('{name} is now number {n}', { name: this.byId()[re.exerciseId]?.name ?? t('This exercise'), n: other.stepNumber }));
        // The row moved, so its button lost the focus; at either end only the other one still works.
        const end = by < 0 ? at + by === 0 : at + by === rows.length - 1;
        const button = `${(by < 0) !== end ? 'up' : 'down'}-${re.exerciseId}`;
        afterNextRender(() => document.getElementById(button)?.focus(), { injector: this.injector });
      },
      error: (err) => { this.shifting = false; this.error.set(apiMessage(err)); this.reload(); },
    });
  }

  private readonly trash = inject(TrashService);
  private readonly toast = inject(ToastService);

  protected confirmRemove(re: RoutineExercise) {
    if (this.auth.guest()) { // no question: it can be undone
      this.trash.removeMove(this.id, re.exerciseId).then((undo) => {
        this.reload();
        this.toast.undo(t('{name} left the routine', { name: this.byId()[re.exerciseId]?.name ?? t('This exercise') }), async () => { await undo(); this.reload(); });
      }, (err) => this.error.set(apiMessage(err)));
      return;
    }
    this.dialog().open({
      title: 'Remove it?',
      message: t('{name} leaves the routine. Sets already logged stay.', { name: this.byId()[re.exerciseId]?.name ?? t('This exercise') }),
      confirmText: 'Remove',
      onConfirm: () => this.routineExerciseService.remove(this.id, re.exerciseId).subscribe({
        next: () => this.reload(),
        error: (err) => this.error.set(apiMessage(err)),
      }),
    });
  }
}
