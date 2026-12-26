import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, forkJoin, of, switchMap, catchError } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../services/exercise.service';
import type { Muscle, MuscleGroup } from '../../models/api-response.model';
import type { CreateExerciseDto, Exercise, OneRepMax } from '../../models/exercise.model';
import type { Side } from '../../models/exercise-set.model';
import { ErrorComponent, LoadingComponent, PageHeadComponent, PlateComponent, type Art } from '../../shared/components/ui';
import { apiMessage, capital, fold } from '../../shared/format';
import { GROUP_OF, MUSCLES, isMuscle, muscleOf } from '../../shared/muscles';
import { ToastService } from '../../shared/services/toast.service';
import { TPipe, lang, locale } from '../../core/i18n/i18n';

/** How many look-alikes to show before creating an exercise. */
const LIKE = 8;

@Component({
  selector: 'app-exercise-form',
  imports: [TPipe, RouterLink, FormsModule, PageHeadComponent, PlateComponent, ErrorComponent, LoadingComponent],
  template: `
    <div class="sheet">
      <a [routerLink]="back ?? '/exercises'" class="back">{{ (back ? 'Go back' : 'Back to exercises') | t }}</a>
      <app-page-head [title]="!isEdit() ? 'New exercise' : form() ? 'Edit exercise' : name() || 'Exercise'" />
      @if (loading()) { <app-loading /> }
      @else if (!form()) {
        <app-error [message]="error()" />
        <div class="form">
          <div class="body read">
            <div class="tags">
              <span class="tag">{{ capital(muscle()) }}</span>
              @if (mine()) { <span class="tag own">{{ 'Your own' | t }}</span> }
            </div>
            @if (mine()) { <p class="note">{{ 'Only you see this exercise.' | t }} <button type="button" class="link" (click)="editing.set(true)">{{ 'Edit' | t }}</button></p> }
            <section class="side">
              <p>{{ (unilateral() ? 'You log this exercise by side: left and right.' : 'You log this exercise with both sides together.') | t }}</p>
              <button type="button" class="link" [disabled]="savingSide()" (click)="toggleSide()">{{ (unilateral() ? 'Log both sides together' : 'Log by side') | t }}</button>
              <p>{{ (timed() ? 'You log this exercise by time, in seconds.' : 'You log this exercise by reps.') | t }}</p>
              <button type="button" class="link" [disabled]="savingSide()" (click)="toggleTimed()">{{ (timed() ? 'Log by reps' : 'Log by time') | t }}</button>
              <label class="fld"><span>{{ 'Counts in your weekly volume for' | t }}</span>
                <select class="in" name="counts" [disabled]="savingSide()" (change)="chooseMuscle($any($event.target).value)">
                  @if (!isMuscle(muscle())) { <option [value]="muscle()" selected disabled>{{ capital(muscle()) }}</option> }
                  @for (m of muscles; track m) { <option [value]="m" [selected]="muscle() === m">{{ capital(m) }}</option> }
                </select>
              </label>
              @if (catalog()) { <p class="note">{{ 'Only for you: it does not change the exercise for anyone else.' | t }}</p> }
            </section>
            <section class="rm" [attr.aria-label]="'Estimated one-rep max' | t">
              @if (rmSides(); as rs) {
                <p class="note">{{ 'Your estimated 1RM' | t }}</p>
                <div class="pair">
                  @for (x of rs; track x.side) {
                    <div><p class="note">{{ x.side === 'left' ? ('Left' | t) : ('Right' | t) }}</p><p class="num big">{{ x.rm.oneRm }}<small>kg</small></p>
                      <p class="note">{{ '{weight} kg × {reps} on {day}' | t: { weight: x.rm.weight, reps: x.rm.repetitions, day: day(x.rm.date) } }}</p></div>
                  }
                </div>
                <p class="note">{{ 'Uses your best set of 1 to 12 reps of each side in the 4 weeks before you last did this exercise.' | t }}</p>
              } @else if (oneRm(); as r) {
                <p class="note">{{ 'Your estimated 1RM' | t }}</p>
                <p class="num big">{{ r.oneRm }}<small>kg</small></p>
                <p class="note">{{ 'From {weight} kg × {reps} on {day}. Uses your best set of 1 to 12 reps in the 4 weeks before you last did this exercise.' | t: { weight: r.weight, reps: r.repetitions, day: day(r.date) } }}</p>
              } @else if (rmChecked() && !timed()) {
                <p class="note">{{ 'Your estimated 1RM shows up here after you log a set of 1 to 12 reps.' | t }}</p>
              }
            </section>
            @if (facts(); as f) {
              <dl class="facts">
                @for (row of f; track row.label) { <div><dt>{{ row.label | t }}</dt><dd>{{ row.text }}</dd></div> }
              </dl>
            } @else if (description()) { <p class="what">{{ description() }}</p> }
            @if (tip()) {
              <h2 class="shout h2">{{ 'How to do it well' | t }}</h2>
              <p class="what" [attr.lang]="translatedTip() ? null : 'en'">{{ tip() }}</p>
            }
          </div>
          <app-plate [art]="plate()" />
        </div>
      } @else {
        <form class="form" (ngSubmit)="onSubmit()">
          <div class="body">
            <app-error [message]="error()" />
            @if (isEdit() && auth.isAdmin() && catalog() && spanish) { <p class="note">{{ 'The catalog is kept in English: write it in English.' | t }}</p> }
            <label class="fld"><span>{{ 'Name' | t }}</span><input class="in" [ngModel]="name()" (ngModelChange)="onName($event)" name="name" maxlength="100" autocomplete="off" /></label>
            @if (!isEdit()) {
              <section class="like" aria-live="polite">
                @if (similar().length) {
                  <p class="lead">{{ 'These exercises are already in the app:' | t }}</p>
                  <ul>
                    @for (e of similar(); track e.id) {
                      <li><a [routerLink]="['/exercises', e.id]"><span class="name">{{ e.name }}</span><span class="muscle">{{ capital(muscleOf(e)) }}@if (e.ownerId != null) { · {{ 'Your own' | t }} }</span></a></li>
                    }
                  </ul>
                  @if (!confirmed()) {
                    <button type="button" class="btn" (click)="confirmed.set(true)">{{ 'None of these. Create “{name}”' | t: { name: name().trim() } }}</button>
                  }
                } @else if (checked()) {
                  <p class="note">{{ 'Nothing like it in the app yet.' | t }}</p>
                } @else {
                  <p class="note">{{ 'Write the name first: you will see if it is already in the app.' | t }}</p>
                }
              </section>
            }
            @if (open()) {
              <fieldset><legend>{{ 'Main muscle' | t }}</legend>
                <div class="pick">
                  @for (m of muscles; track m) {
                    <label><input type="radio" name="muscle" [value]="m" [checked]="muscle() === m" (change)="muscle.set(m)" /><span>{{ capital(m) }}</span></label>
                  }
                </div>
              </fieldset>
              <label class="check"><input type="checkbox" name="unilateral" [checked]="unilateral()" (change)="unilateral.set($any($event.target).checked)" />{{ 'Unilateral: log each side (left and right)' | t }}</label>
              <label class="check"><input type="checkbox" name="timed" [checked]="timed()" (change)="timed.set($any($event.target).checked)" />{{ 'By time: log seconds instead of reps' | t }}</label>
              <label class="fld"><span>{{ 'Description' | t }} <small class="note">{{ 'optional' | t }}</small></span><textarea class="in" rows="3" [(ngModel)]="description" name="description" maxlength="2000"></textarea></label>
              <label class="fld"><span>{{ 'How to do it well' | t }} <small class="note">{{ 'optional' | t }}</small></span><textarea class="in" rows="3" [(ngModel)]="tip" name="tip" maxlength="4000"></textarea></label>
              <div class="acts">
                <button class="btn big" [disabled]="submitting()">{{ (submitting() ? 'Saving' : isEdit() ? 'Save changes' : 'Create exercise') | t }}</button>
                @if (isEdit() && !auth.isAdmin()) { <button type="button" class="link" (click)="cancelEdit()">{{ 'Cancel' | t }}</button> }
                @else { <a [routerLink]="back ?? '/exercises'" class="link">{{ 'Cancel' | t }}</a> }
              </div>
            }
          </div>
          <app-plate art="bell" />
        </form>
      }
    </div>
  `,
  styles: `
    .what { font-size: 20px; max-width: 60ch; white-space: pre-line; }
    .read { display: grid; gap: 22px; align-content: start; }
    .tags { display: flex; flex-wrap: wrap; gap: 8px; }
    .tag { font: 700 14px/1 var(--sans); letter-spacing: .08em; text-transform: uppercase; padding: 8px 12px; background: var(--ink); color: var(--ground); }
    .tag.own { background: #304B37; color: #F0EFE7; }
    .read > .note { margin: 0; }
    .facts { margin: 0; max-width: 60ch; border-top: 2px solid var(--ink); }
    .facts div { display: grid; grid-template-columns: 140px minmax(0, 1fr); gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--hair); }
    .facts dt { font: 400 15px/1.5 var(--type); color: var(--soft); }
    .facts dd { margin: 0; font-size: 19px; line-height: 1.4; }
    .facts dd::first-letter { text-transform: uppercase; }
    .h2 { margin-top: 12px; }
    .rm { border-top: 2px solid var(--ink); padding-top: 10px; max-width: 60ch; }
    .rm p { margin: 0; }
    .rm .big { font-size: clamp(56px, 6vw, 92px); line-height: 1.05; }
    .rm .big small { font-size: .34em; font-weight: 600; padding-left: .15em; }
    .side { display: grid; gap: 4px; justify-items: start; max-width: 60ch; }
    .side p { margin: 0; font-size: 18px; }
    .side .note { font-size: 15px; }
    .side .fld { width: min(100%, 360px); margin: 8px 0; }
    .pair { display: flex; flex-wrap: wrap; gap: 12px 48px; }
    .check { display: flex; gap: 10px; align-items: center; min-height: 44px; font-size: 17px; cursor: pointer; }
    .check input { width: 20px; height: 20px; flex: none; appearance: auto; padding: 0; }
    .like { display: grid; gap: 12px; justify-items: start; max-width: 60ch; }
    .like .lead { margin: 0; font-weight: 700; font-size: 17px; }
    .like ul { list-style: none; margin: 0; padding: 0; width: 100%; border-top: 1px solid var(--hair); }
    .like a { display: flex; justify-content: space-between; align-items: baseline; gap: 14px; min-height: 48px; padding: 10px 0; border-bottom: 1px solid var(--hair); }
    .like a:hover { background: var(--field); color: var(--on-field); padding-inline: 10px; }
    .like .name { font-size: 18px; }
    .like .muscle { font: 400 14px var(--type); color: var(--soft); white-space: nowrap; }
    .like a:hover .muscle { color: var(--on-field-soft); }
    .like .note { margin: 0; }
    .fld small { font-weight: 400; }
    @media (max-width: 520px) { .facts div { grid-template-columns: 1fr; gap: 2px; } }
  `,
})
export class ExerciseFormPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly exerciseService = inject(ExerciseService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly capital = capital;
  protected readonly spanish = lang === 'es';
  protected readonly muscles = MUSCLES;
  protected readonly muscleOf = muscleOf;
  protected readonly isMuscle = isMuscle;
  protected readonly isEdit = signal(false);
  protected readonly loading = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly tip = signal('');
  protected readonly muscle = signal<Muscle | MuscleGroup | ''>('');
  protected readonly exercise = signal<Exercise | null>(null);
  /** Where to go after creating, when another page sent the person here (a routine, a workout). */
  protected readonly back = safePath(this.route.snapshot.queryParamMap.get('back'));
  private editId = 0;
  /** A different drawing for different exercises, so the pages do not all look alike. */
  protected readonly plate = signal<Art>('bell');
  protected readonly oneRm = signal<OneRepMax | null>(null);
  /** The 1RM of each side, for an exercise logged by side; null when there is none. */
  protected readonly rmSides = signal<{ side: Side; rm: OneRepMax }[] | null>(null);
  protected readonly unilateral = signal(false);
  protected readonly timed = signal(false);
  protected readonly savingSide = signal(false);
  protected readonly rmChecked = signal(false);
  protected day(iso: string): string { return new Date(iso).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' }); }

  /** The person's own exercise: only they see it, and they may change it. */
  protected readonly mine = computed(() => { const e = this.exercise(); return e?.ownerId != null && e.ownerId === this.auth.me()?.id; });
  protected readonly catalog = computed(() => this.exercise()?.ownerId == null);
  /** Tips are not translated yet: a Spanish page marks an English one as English. */
  protected readonly translatedTip = computed(() => !this.spanish || !this.catalog());
  protected readonly editing = signal(false);
  /** Admins edit the catalog right away; members read, and edit their own on request. */
  protected readonly form = computed(() => !this.isEdit() || this.editing());

  /** Look-alikes of the name being written, so the same exercise is not made twice. */
  protected readonly similar = signal<Exercise[]>([]);
  protected readonly checked = signal(false);
  protected readonly confirmed = signal(false);
  protected readonly open = computed(() => this.isEdit() || this.confirmed() || (this.checked() && this.similar().length === 0));
  private readonly typed = new Subject<string>();

  /** The catalog writes "Target: x. Equipment: y. Also works: z." (in Spanish "Objetivo… Equipo… También trabaja…"). Shown as rows, without the target: the page already says the muscle, which the person may have changed. Any other text stays as it is. */
  protected readonly facts = computed(() => {
    const labels: Record<string, string> = { target: 'Target', equipment: 'Equipment', 'also works': 'Also works', objetivo: 'Target', equipo: 'Equipment', 'también trabaja': 'Also works' };
    const pattern = /(Target|Equipment|Also works|Objetivo|Equipo|También trabaja):\s*([^.]+)\.?/gi;
    const rows = [...this.description().matchAll(pattern)].map((m) => ({ label: labels[m[1].toLowerCase()], text: m[2].trim() }));
    return rows.length && this.description().replace(pattern, '').trim() === '' ? rows.filter((r) => r.label !== 'Target') : null;
  });

  ngOnInit() {
    this.editId = Number(this.route.snapshot.paramMap.get('id'));
    const plates: Art[] = ['bell', 'cat', 'devil', 'lunar', 'bloom'];
    this.plate.set(plates[Math.abs(this.editId) % plates.length]);
    if (!this.editId) {
      this.typed.pipe(
        debounceTime(300),
        switchMap((text) => this.lookAlikes(text)),
        takeUntilDestroyed(this.destroyRef),
      ).subscribe((found) => { this.similar.set(found); this.checked.set(true); });
      const start = this.route.snapshot.queryParamMap.get('name');
      if (start) this.onName(start.slice(0, 100));
      return;
    }
    this.isEdit.set(true);
    this.editing.set(this.auth.isAdmin());
    this.load();
  }

  /** The estimate of all sets, and of each side when the exercise is logged by side. */
  private loadRm() {
    const me = this.auth.me()?.id;
    if (!me || this.auth.isAdmin()) return;
    // A 404 means no sets yet.
    const rm = (side?: Side) => this.exerciseService.getOneRepMax(this.editId, me, side).pipe(catchError(() => of(null)));
    forkJoin({
      all: rm(),
      left: this.unilateral() ? rm('left') : of(null),
      right: this.unilateral() ? rm('right') : of(null),
    }).subscribe(({ all, left, right }) => {
      this.oneRm.set(all?.data ?? null);
      const sides = [{ side: 'left' as const, rm: left?.data }, { side: 'right' as const, rm: right?.data }].filter((x): x is { side: Side; rm: OneRepMax } => !!x.rm);
      this.rmSides.set(sides.length ? sides : null);
      this.rmChecked.set(true);
    });
  }

  protected toggleSide() {
    this.savingSide.set(true); this.error.set(null);
    this.exerciseService.setUnilateral(this.editId, !this.unilateral()).subscribe({
      next: ({ data }) => { this.savingSide.set(false); this.exercise.set({ ...this.exercise()!, unilateral: data.unilateral }); this.unilateral.set(!!data.unilateral); this.loadRm(); },
      error: (err) => { this.savingSide.set(false); this.error.set(apiMessage(err)); },
    });
  }

  protected toggleTimed() {
    this.savingSide.set(true); this.error.set(null);
    this.exerciseService.setTimed(this.editId, !this.timed()).subscribe({
      next: ({ data }) => { this.savingSide.set(false); this.exercise.set({ ...this.exercise()!, timed: data.timed }); this.timed.set(!!data.timed); },
      error: (err) => { this.savingSide.set(false); this.error.set(apiMessage(err)); },
    });
  }

  protected chooseMuscle(muscle: Muscle) {
    this.savingSide.set(true); this.error.set(null);
    this.exerciseService.setMuscle(this.editId, muscle).subscribe({
      next: ({ data }) => { this.savingSide.set(false); this.exercise.set({ ...this.exercise()!, muscle: data.muscle, muscleGroup: data.muscleGroup }); this.muscle.set(muscleOf(data)); },
      // Back to the one that is saved, also in the list.
      error: (err) => { this.savingSide.set(false); this.muscle.set(''); setTimeout(() => this.muscle.set(muscleOf(this.exercise()!))); this.error.set(apiMessage(err)); },
    });
  }

  private load() {
    this.loading.set(true);
    // Admins edit the catalog as it is stored, in English.
    this.exerciseService.getById(this.editId, this.auth.isAdmin()).subscribe({
      next: ({ data }) => { this.fill(data); this.loading.set(false); this.loadRm(); },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  private fill(e: Exercise) {
    this.exercise.set(e);
    this.name.set(e.name); this.description.set(e.description);
    this.tip.set(e.executionTip); this.muscle.set(muscleOf(e)); this.unilateral.set(!!e.unilateral); this.timed.set(!!e.timed);
  }

  protected onName(text: string) {
    this.name.set(text);
    if (this.isEdit()) return;
    this.checked.set(false);
    this.typed.next(text);
  }

  /**
   * Exercises whose names share the words written, best first. Asks by the
   * longest word, then keeps those with most of the words, so "flat bench
   * press" still finds "Barbell bench press".
   */
  private lookAlikes(text: string) {
    const words = fold(text).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2);
    if (!words.length) return of([] as Exercise[]);
    const longest = words.reduce((a, b) => (b.length > a.length ? b : a));
    return this.exerciseService.getAll({ name: longest, limit: 300, order: '2' }).pipe(
      switchMap(({ data }) => {
        const scored = data.map((e) => {
          const hay = fold(`${e.name} ${e.originalName ?? ''}`);
          return { e, score: words.filter((w) => hay.includes(w)).length };
        });
        const best = Math.max(0, ...scored.map((s) => s.score));
        const floor = Math.max(1, Math.min(best, Math.ceil(words.length / 2)));
        return of(scored.filter((s) => s.score >= floor).sort((a, b) => b.score - a.score || a.e.name.length - b.e.name.length).slice(0, LIKE).map((s) => s.e));
      }),
      catchError(() => of([] as Exercise[])),
    );
  }

  protected cancelEdit() {
    const e = this.exercise();
    if (e) this.fill(e);
    this.error.set(null);
    this.editing.set(false);
  }

  protected onSubmit() {
    const muscle = this.muscle();
    const name = this.name().trim();
    if (!name || !muscle) { this.error.set('Write a name and choose the main muscle.'); return; }
    const dto: CreateExerciseDto = { name, description: this.description().trim(), executionTip: this.tip().trim(), ...(isMuscle(muscle) ? { muscle, muscleGroup: GROUP_OF[muscle] } : { muscleGroup: muscle }), unilateral: this.unilateral(), timed: this.timed() };
    this.submitting.set(true); this.error.set(null);
    (this.isEdit() ? this.exerciseService.update(this.editId, dto) : this.exerciseService.create(dto)).subscribe({
      next: ({ data }) => {
        this.toast.show(this.isEdit() ? 'Exercise updated' : 'Exercise created');
        this.submitting.set(false);
        if (this.isEdit() && !this.auth.isAdmin()) { this.fill({ ...this.exercise()!, ...data }); this.editing.set(false); return; }
        if (this.back) this.router.navigateByUrl(this.back);
        else if (this.isEdit()) this.router.navigate(['/exercises']);
        else this.router.navigate(['/exercises', data.id]);
      },
      error: (err) => { this.error.set(apiMessage(err)); this.submitting.set(false); },
    });
  }
}

/** Only a path inside the app, never another site. */
function safePath(path: string | null): string | null {
  return path && path.startsWith('/') && !path.startsWith('//') ? path : null;
}
