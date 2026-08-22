import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { SessionService } from '../../services/session.service';
import { ExerciseSetService } from '../../services/exercise-set.service';
import { ExerciseService } from '../../services/exercise.service';
import { ToastService } from '../../shared/services/toast.service';
import type { WorkoutSession } from '../../models/session.model';
import type { ExerciseSet } from '../../models/exercise-set.model';
import type { Exercise } from '../../models/exercise.model';
import { catchError, of } from 'rxjs';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

interface ExerciseWithSets extends Exercise { sets: ExerciseSet[]; }

@Component({
  selector: 'app-session-detail',
  standalone: true,
  imports: [FormsModule, LoadingSpinnerComponent, ErrorMessageComponent, SectionHeadingComponent, SafeHtmlPipe],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading
        [eyebrow]="introEyebrow()"
        title="Make it count."
        action="Exit workout"
        (actionClick)="go('/sessions')"
      />

      @if (loading()) { <app-loading-spinner /> }
      @else if (!session()) { <app-error-message message="Session not found" /> }
      @else {
        <div class="workout-layout">
          <div class="workout-main">
            <header class="workout-intro">
              <div>
                <p class="eyebrow">{{ introCounter() }}</p>
                <h2>{{ session()!.observations || 'Workout session' }}</h2>
                <p>{{ introSubtitle() }}</p>
              </div>
              <div class="timer">
                <small>ELAPSED</small>
                <strong>{{ elapsedLabel() }}</strong>
              </div>
            </header>

            @if (showAddForm()) {
              <div class="p-5 space-y-4" style="border-bottom: 1px solid var(--color-border); background: var(--color-surface);">
                <app-error-message [message]="setError()" />
                <div>
                  <p class="field-label">Exercise</p>
                  <div class="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    @for (ex of exercises(); track ex.id) {
                      <button (click)="newSet.exerciseId = ex.id"
                        [class.is-complete]="newSet.exerciseId === ex.id"
                        class="check-button" style="width: 100%; height: auto; padding: 10px; text-align: left;"
                        [style.border-color]="newSet.exerciseId === ex.id ? 'var(--color-accent)' : 'var(--color-border)'">
                        <b style="font-weight: 600;">{{ ex.name }}</b>
                        @if (ex.muscleGroup) { <small style="display:block; color: var(--color-muted); font-size: 10px;">{{ muscleLabel(ex.muscleGroup) }}</small> }
                      </button>
                    }
                  </div>
                </div>

                <div class="grid grid-cols-3 gap-2">
                  <div>
                    <label class="field-label">Weight (kg)</label>
                    <input type="number" [(ngModel)]="newSet.weight" step="0.5" placeholder="0" class="input font-mono" />
                  </div>
                  <div>
                    <label class="field-label">Reps</label>
                    <input type="number" [(ngModel)]="newSet.repetitions" placeholder="0" class="input font-mono" />
                  </div>
                  <div>
                    <label class="field-label">RIR</label>
                    <input type="number" [(ngModel)]="newSet.rir" min="0" max="10" placeholder="3" class="input font-mono" />
                  </div>
                </div>

                <div class="flex items-center gap-2">
                  <button (click)="addSet()" class="btn-primary text-xs px-3 py-2">Add set</button>
                  <button (click)="showAddForm.set(false)" class="btn-ghost text-xs px-3 py-2">Cancel</button>
                </div>
              </div>
            }

            @if (exercisesWithSets().length === 0) {
              <div class="flex flex-col items-center text-center py-16 px-6 gap-2">
                <p class="text-sm font-medium" style="color: var(--color-text);">No sets logged yet</p>
                <p class="text-[13px]" style="color: var(--color-muted);">Add your first exercise set below.</p>
              </div>
            } @else {
              @for (ex of exercisesWithSets(); track ex.id; let i = $index) {
                <div class="exercise-row" [class.is-complete]="ex.sets.length > 0">
                  <span class="check-button" aria-hidden="true">
                    @if (ex.sets.length > 0) {
                      <span class="w-[13px] h-[13px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.check | safeHtml"></span>
                    } @else {
                      {{ i + 1 }}
                    }
                  </span>
                  <span class="exercise-name">
                    <b>{{ ex.name }}</b>
                    <small>{{ muscleLabel(ex.muscleGroup) }}</small>
                  </span>
                  <span class="set-summary"><span>SETS</span><b>{{ ex.sets.length }}</b></span>
                  <span class="set-summary"><span>REPS</span><b>{{ lastReps(ex) }}</b></span>
                  <span class="set-summary weight"><span>LOAD</span><b>{{ lastWeight(ex) }} kg</b></span>
                  <button class="icon-button" aria-label="Edit exercise" (click)="editExercise(ex)">
                    <span class="w-[18px] h-[18px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.more | safeHtml" aria-hidden="true"></span>
                  </button>
                </div>
              }
            }

            @if (session()!.status === 'in_progress') {
              <button class="add-exercise" (click)="showAddForm.set(true)">
                <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.plus | safeHtml" aria-hidden="true"></span>
                Add exercise
              </button>
            }
          </div>

          <aside class="workout-side">
            <div class="panel">
              <p class="eyebrow">SESSION NOTES</p>
              <textarea [placeholder]="'How are you feeling today?'" [(ngModel)]="notes" (blur)="saveNotes()"></textarea>
              <div class="feeling">
                <span>ENERGY</span>
                <div>
                  @for (n of energyOptions; track n) {
                    <button [class.selected]="energy() === n" (click)="energy.set(n)">{{ n }}</button>
                  }
                </div>
              </div>
            </div>

            <div class="panel finish-panel">
              <p class="eyebrow">{{ session()!.status === 'in_progress' ? 'READY TO WRAP?' : 'SESSION COMPLETE' }}</p>
              <h3>{{ finishedLabel() }}</h3>
              <div class="bar"><i [style.width.%]="finishedPct()"></i></div>
              @if (session()!.status === 'in_progress') {
                <button class="button primary full" (click)="finishSession()">
                  <span class="w-3.5 h-3.5 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.check | safeHtml" aria-hidden="true"></span>
                  Finish workout
                </button>
              }
            </div>
          </aside>
        </div>
      }
    </div>
  `,
})
export class SessionDetailPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sessionService = inject(SessionService);
  private readonly exerciseSetService = inject(ExerciseSetService);
  private readonly exerciseService = inject(ExerciseService);
  private readonly toast = inject(ToastService);

  protected readonly icons = ICONS;
  protected readonly energyOptions = [1, 2, 3, 4, 5];
  protected readonly session = signal<WorkoutSession | null>(null);
  protected readonly sets = signal<ExerciseSet[]>([]);
  protected readonly exercises = signal<Exercise[]>([]);
  protected readonly loading = signal(true);
  protected readonly setError = signal<string | null>(null);
  protected readonly showAddForm = signal(false);
  protected readonly energy = signal(0);
  protected notes = '';
  protected newSet = { exerciseId: 0, weight: 0, repetitions: 0, rir: 3 };
  private sessionId = 0;
  private allSessions: WorkoutSession[] = [];
  private now = Date.now();
  private timer?: ReturnType<typeof setInterval>;

  protected readonly exercisesWithSets = computed<ExerciseWithSets[]>(() => {
    const exs = this.exercises();
    const sts = this.sets();
    return exs.map((ex) => ({ ...ex, sets: sts.filter((s) => s.exerciseId === ex.id) })).filter((ex) => ex.sets.length > 0);
  });

  protected readonly introEyebrow = computed(() => {
    const s = this.session();
    if (!s?.startTime) return 'WORKOUT SESSION';
    const d = new Date(s.startTime);
    if (isNaN(d.getTime())) return 'WORKOUT SESSION';
    const when = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    return `${when} · ${s.observations || 'Workout session'}`;
  });

  protected readonly introCounter = computed(() => {
    const total = this.allSessions.length;
    if (total === 0) return `SESSION ${String(this.sessionId).padStart(2, '0')}`;
    const sorted = [...this.allSessions].sort((a, b) => a.id - b.id);
    const pos = sorted.findIndex((s) => s.id === this.sessionId) + 1;
    return `SESSION ${String(pos).padStart(2, '0')} / ${total}`;
  });

  protected readonly introSubtitle = computed(() => {
    const n = this.sets().length;
    return n > 0 ? `Target: strength · ${n} ${n === 1 ? 'set' : 'sets'} logged` : 'Target: strength · No sets yet';
  });

  protected readonly finishedLabel = computed(() => {
    const n = this.exercisesWithSets().length;
    return n === 0 ? 'No exercises logged yet' : `${n} ${n === 1 ? 'exercise' : 'exercises'} logged`;
  });

  protected readonly finishedPct = computed(() => (this.exercisesWithSets().length > 0 ? 100 : 0));

  protected go(url: string): void { this.router.navigateByUrl(url); }

  protected muscleLabel(g: string): string { return g ? g.charAt(0).toUpperCase() + g.slice(1) : '—'; }

  protected lastSet(ex: ExerciseWithSets): ExerciseSet | undefined {
    return ex.sets[ex.sets.length - 1];
  }

  protected lastReps(ex: ExerciseWithSets): string {
    const last = this.lastSet(ex);
    return last ? String(last.repetitions) : '—';
  }

  protected lastWeight(ex: ExerciseWithSets): string {
    const last = this.lastSet(ex);
    return last ? String(last.weight) : '—';
  }

  protected editExercise(ex: ExerciseWithSets): void {
    this.newSet.exerciseId = ex.id;
    this.showAddForm.set(true);
  }

  protected elapsedLabel(): string {
    const s = this.session();
    if (!s?.startTime) return '00:00:00';
    const start = new Date(s.startTime).getTime();
    const end = s.endTime ? new Date(s.endTime).getTime() : this.now;
    const secs = Math.max(0, Math.floor((end - start) / 1000));
    const h = String(Math.floor(secs / 3600)).padStart(2, '0');
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
    const s2 = String(secs % 60).padStart(2, '0');
    return `${h}:${m}:${s2}`;
  }

  ngOnInit() {
    this.sessionId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.sessionId) return;
    this.timer = setInterval(() => { this.now = Date.now(); }, 1000);
    this.exerciseService.getAll({}).pipe(catchError(() => of(null))).subscribe({
      next: (res) => { if (res) this.exercises.set(res.data); },
    });
    this.sessionService.getAll({ limit: 1000 }).pipe(catchError(() => of(null))).subscribe({
      next: (res) => { if (res) this.allSessions = res.data; },
    });
    this.load();
  }

  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private load() {
    this.loading.set(true);
    this.sessionService.getById(this.sessionId).subscribe({
      next: (res) => {
        this.session.set(res.data);
        this.notes = res.data.observations ?? '';
        this.loadSets();
      },
      error: () => this.loading.set(false),
    });
  }

  private loadSets() {
    this.exerciseSetService.getAll({ wsessionId: this.sessionId }).subscribe({
      next: (res) => { this.sets.set(res.data); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  protected saveNotes() {
    const s = this.session();
    if (!s || this.notes === (s.observations ?? '')) return;
    this.sessionService.update(this.sessionId, { observations: this.notes }).subscribe({
      next: () => { this.session.set({ ...s, observations: this.notes }); this.toast.show('Notes saved'); },
      error: () => {},
    });
  }

  protected addSet() {
    if (!this.newSet.exerciseId) { this.setError.set('Please select an exercise'); return; }
    this.setError.set(null);
    const stepNumber = this.sets().filter((s) => s.exerciseId === this.newSet.exerciseId).length + 1;
    this.exerciseSetService.create({ wsessionId: this.sessionId, ...this.newSet, stepNumber }).subscribe({
      next: () => { this.showAddForm.set(false); this.newSet = { exerciseId: 0, weight: 0, repetitions: 0, rir: 3 }; this.loadSets(); },
      error: (err) => this.setError.set(err.error?.message ?? err.message),
    });
  }

  protected finishSession() {
    this.sessionService.update(this.sessionId, { status: 'finished', endTime: new Date().toISOString() }).subscribe({
      next: () => { this.toast.show('Session finished'); this.load(); },
      error: (err) => this.setError.set(err.error?.message ?? err.message),
    });
  }
}