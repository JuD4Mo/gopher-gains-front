import { Component, inject, signal, computed, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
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
import { ExerciseSelectorFormComponent } from './exercise-selector-form.component';
import { ExerciseBlockComponent } from './exercise-block.component';

export interface ExerciseWithSets extends Exercise {
  sets: ExerciseSet[];
}

export interface RoutineExerciseFromState {
  routineId: number;
  exerciseId: number;
  stepNumber: number;
  exerciseName: string;
  muscleGroup: string;
}

interface SetRowData {
  set: ExerciseSet;
  isCurrent: boolean;
  isEditing: boolean;
}

@Component({
  selector: 'app-session-detail',
  standalone: true,
  imports: [
    FormsModule,
    LoadingSpinnerComponent,
    ErrorMessageComponent,
    SectionHeadingComponent,
    ConfirmDialogComponent,
    SafeHtmlPipe,
    ExerciseSelectorFormComponent,
    ExerciseBlockComponent,
  ],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading
        [eyebrow]="introEyebrow()"
        [title]="session()?.observations || 'Workout session'"
        action="Exit workout"
        (actionClick)="go('/sessions')"
      />

      @if (loading()) { <app-loading-spinner /> }
      @else if (!session()) { <app-error-message message="Session not found" /> }
      @else {
        <div class="workout-layout">
          <div class="workout-main">
            <header class="workout-header">
              <div class="header-left">
                <p class="header-counter">{{ introCounter() }}</p>
                <h1 class="header-title">WORKOUT SESSION</h1>
                <p class="header-subtitle">{{ introSubtitle() }}</p>
              </div>
              <div class="header-timer">
                <span class="timer-label">ELAPSED</span>
                <span class="timer-value">{{ elapsedLabel() }}</span>
              </div>
            </header>

            @if (showAddForm()) {
              <app-exercise-selector-form
                [exercises]="exercisesForSelector()"
                [routineExercises]="routineExercises()"
                [error]="setError()"
                (exerciseSelected)="onExerciseSelected($event)"
                (submit)="addSet($event)"
                (cancel)="showAddForm.set(false)"
              />
            }

            @if (exercisesWithSets().length === 0 && !showAddForm()) {
              <div class="empty-state">
                <p class="empty-title">No exercises logged yet</p>
                <p class="empty-hint">Add your first exercise to begin tracking.</p>
                <button class="btn-primary" (click)="showAddForm.set(true)">
                  <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.plus | safeHtml" aria-hidden="true"></span>
                  Add exercise
                </button>
              </div>
            } @else {
              @for (ex of exercisesWithSets(); track ex.id; let i = $index) {
                <app-exercise-block
                  [exercise]="ex"
                  [index]="i"
                  [expanded]="expandedExerciseIds().has(ex.id)"
                  [isCurrentExercise]="currentExerciseId() === ex.id"
                  [icons]="icons"
                  [editingSetId]="editingSetId()"
                  [editingWeight]="editingSetData()?.weight ?? 0"
                  [editingReps]="editingSetData()?.repetitions ?? 0"
                  [editingRir]="editingSetData()?.rir ?? null"
                  (toggleExpand)="toggleExpand(ex)"
                  (deleteExercise)="confirmDeleteExercise(ex)"
                  (addSet)="startAddSet(ex)"
                  (editSet)="startEditSet(ex, $event)"
                  (saveEdit)="saveEditedSet(ex, $event)"
                  (cancelEdit)="cancelEditSet(ex)"
                  (deleteSet)="confirmDeleteSet($event)"
                />
              }
            }

            @if (session()!.status === 'in_progress' && exercisesWithSets().length > 0) {
              <button class="add-exercise-btn" (click)="showAddForm.set(true)">
                <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.plus | safeHtml" aria-hidden="true"></span>
                Add exercise
              </button>
            }

            @if (session()!.status === 'in_progress' && exercisesWithSets().length === 0 && !showAddForm()) {
              <button class="add-exercise-btn first-exercise" (click)="showAddForm.set(true)">
                <span class="w-4 h-4 [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.plus | safeHtml" aria-hidden="true"></span>
                Add first exercise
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

      <app-confirm-dialog #confirmDialog />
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

  @ViewChild(ConfirmDialogComponent) confirmDialog!: ConfirmDialogComponent;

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
  protected newSet = { exerciseId: 0, weight: 0, repetitions: 0, rir: null as number | null };
  private sessionId = 0;
  private allSessions: WorkoutSession[] = [];
  private now = Date.now();
  private timer?: ReturnType<typeof setInterval>;

  protected readonly routineExercises = signal<RoutineExerciseFromState[]>([]);
  private setToDelete: ExerciseSet | null = null;
  private exerciseToDelete: ExerciseWithSets | null = null;
  protected readonly expandedExerciseIds = signal<Set<number>>(new Set());
  protected readonly currentExerciseId = signal<number | null>(null);
  protected readonly editingSetId = signal<number | null>(null);
  protected readonly editingSetData = signal<{ weight: number; repetitions: number; rir: number | null } | null>(null);

  protected readonly exercisesWithSets = computed<ExerciseWithSets[]>(() => {
    const exs = this.exercises();
    const sts = this.sets();
    return exs
      .map((ex) => ({
        ...ex,
        sets: sts
          .filter((s) => s.exerciseId === ex.id)
          .sort((a, b) => a.stepNumber - b.stepNumber),
      }))
      .filter((ex) => ex.sets.length > 0);
  });

  protected readonly exercisesForSelector = computed(() => {
    const allExercises = this.exercises();
    const routineExs = this.routineExercises();
    if (routineExs.length === 0) return allExercises;

    const routineExerciseIds = new Set(routineExs.map((re) => re.exerciseId));
    const otherExercises = allExercises.filter((ex) => !routineExerciseIds.has(ex.id));

    const routineExercisesWithDetails = routineExs
      .map((re) => allExercises.find((ex) => ex.id === re.exerciseId))
      .filter((ex): ex is Exercise => ex !== undefined)
      .sort((a, b) => {
        const ra = routineExs.find((re) => re.exerciseId === a.id);
        const rb = routineExs.find((re) => re.exerciseId === b.id);
        return (ra?.stepNumber ?? 0) - (rb?.stepNumber ?? 0);
      });

    return [...routineExercisesWithDetails, ...otherExercises];
  });

  protected readonly introEyebrow = computed(() => {
    const s = this.session();
    if (!s?.startTime) return 'WORKOUT SESSION';
    const d = new Date(s.startTime);
    if (isNaN(d.getTime())) return 'WORKOUT SESSION';
    const when = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    return when;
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

    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras?.state as { routineExercises?: RoutineExerciseFromState[] } | undefined;
    if (state?.routineExercises) {
      this.routineExercises.set(state.routineExercises);
    }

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

  protected onExerciseSelected(ex: Exercise): void {
    this.newSet.exerciseId = ex.id;
    this.newSet.rir = null;
    this.newSet.weight = 0;
    this.newSet.repetitions = 0;
  }

  protected addSet(data: { exerciseId: number; weight: number; repetitions: number; rir: number | null }) {
    if (!data.exerciseId) { this.setError.set('Please select an exercise'); return; }
    this.setError.set(null);
    const stepNumber = this.sets().filter((s) => s.exerciseId === data.exerciseId).length + 1;
    this.exerciseSetService.create({
      wsessionId: this.sessionId,
      exerciseId: data.exerciseId,
      weight: data.weight,
      repetitions: data.repetitions,
      rir: data.rir ?? undefined,
      stepNumber,
    }).subscribe({
      next: () => {
        this.showAddForm.set(false);
        this.newSet = { exerciseId: 0, weight: 0, repetitions: 0, rir: null };
        this.loadSets();
      },
      error: (err) => this.setError.set(err.error?.message ?? err.message),
    });
  }

  protected toggleExpand(ex: ExerciseWithSets): void {
    this.expandedExerciseIds.update((ids) => {
      const newIds = new Set(ids);
      if (newIds.has(ex.id)) {
        newIds.delete(ex.id);
      } else {
        newIds.add(ex.id);
      }
      return newIds;
    });
  }

  protected startAddSet(ex: ExerciseWithSets): void {
    this.currentExerciseId.set(ex.id);
    this.showAddForm.set(true);
    this.newSet = { exerciseId: ex.id, weight: 0, repetitions: 0, rir: null };
  }

  protected startEditSet(ex: ExerciseWithSets, set: ExerciseSet): void {
    this.currentExerciseId.set(ex.id);
    this.editingSetId.set(set.id);
    this.editingSetData.set({ weight: set.weight, repetitions: set.repetitions, rir: set.rir });
  }

  protected saveEditedSet(ex: ExerciseWithSets, data: { weight: number; repetitions: number; rir: number | null }) {
    const setId = this.editingSetId();
    if (!setId) return;
    this.exerciseSetService.update(setId, {
      weight: data.weight,
      repetitions: data.repetitions,
      rir: data.rir ?? undefined,
    }).subscribe({
      next: () => {
        this.toast.show('Set updated');
        this.cancelEditSet(ex);
        this.loadSets();
      },
      error: (err) => {
        this.setError.set(err.error?.message ?? err.message);
        this.loadSets();
      },
    });
  }

  protected cancelEditSet(ex: ExerciseWithSets): void {
    this.editingSetId.set(null);
    this.editingSetData.set(null);
    this.currentExerciseId.set(null);
  }

  protected confirmDeleteSet(set: ExerciseSet) {
    this.setToDelete = set;
    const ex = this.exercises().find((e) => e.id === set.exerciseId);
    this.confirmDialog.open({
      title: 'Delete set',
      message: `Delete set #${set.stepNumber} of ${ex?.name ?? 'exercise'}?`,
      confirmText: 'Delete',
      onConfirm: () => this.deleteSetConfirmed(),
    });
  }

  protected deleteSetConfirmed() {
    if (!this.setToDelete) return;
    this.exerciseSetService.delete(this.setToDelete.id).subscribe({
      next: () => {
        this.toast.show('Set deleted');
        this.loadSets();
        this.setToDelete = null;
      },
      error: (err) => {
        this.setError.set(err.error?.message ?? err.message);
        this.setToDelete = null;
      },
    });
  }

  protected confirmDeleteExercise(ex: ExerciseWithSets) {
    this.exerciseToDelete = ex;
    this.confirmDialog.open({
      title: 'Delete exercise',
      message: `Remove ${ex.name} and all its sets from this session?`,
      confirmText: 'Delete',
      onConfirm: () => this.deleteExerciseConfirmed(),
    });
  }

  protected deleteExerciseConfirmed() {
    if (!this.exerciseToDelete) return;
    const exerciseId = this.exerciseToDelete.id;
    const setsToDelete = this.sets().filter((s) => s.exerciseId === exerciseId);
    let deletedCount = 0;
    const totalToDelete = setsToDelete.length;

    if (totalToDelete === 0) {
      this.exerciseToDelete = null;
      return;
    }

    const deleteNext = () => {
      if (deletedCount >= totalToDelete) {
        this.toast.show('Exercise removed');
        this.loadSets();
        this.exerciseToDelete = null;
        return;
      }
      const set = setsToDelete[deletedCount];
      this.exerciseSetService.delete(set.id).subscribe({
        next: () => {
          deletedCount++;
          deleteNext();
        },
        error: (err) => {
          this.setError.set(err.error?.message ?? err.message);
          this.exerciseToDelete = null;
        },
      });
    };
    deleteNext();
  }

  protected finishSession() {
    this.sessionService.update(this.sessionId, { status: 'finished', endTime: new Date().toISOString() }).subscribe({
      next: () => { this.toast.show('Session finished'); this.load(); },
      error: (err) => this.setError.set(err.error?.message ?? err.message),
    });
  }
}