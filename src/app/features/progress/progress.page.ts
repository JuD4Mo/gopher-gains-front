import { Component, inject, signal, computed, OnInit, DestroyRef } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { MetricComponent } from '../../shared/components/metric.component';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';
import { ExerciseService } from '../../services/exercise.service';
import { SessionService } from '../../services/session.service';
import { ExerciseSetService } from '../../services/exercise-set.service';
import type { Exercise } from '../../models/exercise.model';
import type { WorkoutSession } from '../../models/session.model';
import type { ExerciseSet } from '../../models/exercise-set.model';
import { catchError, of, forkJoin } from 'rxjs';

interface WeekBar { label: string; volume: number; pct: number; }
interface RecordRow { name: string; weight: string; date: string; }

@Component({
  selector: 'app-progress',
  standalone: true,
  imports: [SectionHeadingComponent, MetricComponent, SafeHtmlPipe],
  template: `
    <div class="page animate-fade-in">
      <app-section-heading
        [eyebrow]="'TRAINING HISTORY · ' + year()"
        title="Progress"
        action="Export data"
        (actionClick)="onExport()"
      />

      <div class="metrics">
        <app-metric label="Total volume" [value]="totalVolumeValue()" [note]="totalVolumeNote()" [accent]="true" />
        <app-metric label="Strength score" [value]="strengthScore()" note="Since cycle start" />
        <app-metric label="Average session" [value]="avgSession()" note="Across all sessions" />
        <app-metric label="Best streak" [value]="bestStreak()" note="Personal best" />
      </div>

      <section class="content-grid">
        <div class="panel chart-panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">VOLUME / WEEK</p>
              <h2>Building steadily</h2>
            </div>
            <span class="chart-label"><i class="dot blue"></i> Total volume</span>
          </div>
          <div class="fake-chart">
            <div class="chart-grid">
              @for (tick of chartTicks(); track $index) { <span>{{ tick }}</span> }
            </div>
            <div class="bars">
              @for (bar of weeks(); track bar.label) {
                <div [style.height]="bar.pct + '%'"><i></i></div>
              }
            </div>
          </div>
          <div class="chart-axis">
            @for (bar of weeks(); track bar.label) { <span>{{ bar.label }}</span> }
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">RECENT RECORDS</p>
              <h2>New ground</h2>
            </div>
          </div>
          @if (records().length === 0) {
            <p class="text-[13px] py-8 text-center" style="color: var(--color-muted);">No records yet — log heavier sets to set new PRs.</p>
          } @else {
            @for (r of records(); track r.name) {
              <div class="record">
                <span class="w-4 h-4 flex-shrink-0 [&>svg]:w-full [&>svg]:h-full" style="color: var(--color-gold);" [innerHTML]="icons.trophy | safeHtml" aria-hidden="true"></span>
                <span><b>{{ r.name }}</b><small>{{ r.date }}</small></span>
                <strong>{{ r.weight }}</strong>
              </div>
            }
          }
        </div>
      </section>
    </div>
  `,
})
export class ProgressPage implements OnInit {
  private readonly exerciseService = inject(ExerciseService);
  private readonly sessionService  = inject(SessionService);
  private readonly setService      = inject(ExerciseSetService);
  private readonly router          = inject(Router);
  private readonly destroyRef      = inject(DestroyRef);

  protected readonly icons = ICONS;

  protected readonly weeks        = signal<WeekBar[]>([]);
  protected readonly records      = signal<RecordRow[]>([]);
  private sessions: WorkoutSession[] = [];
  private sets: ExerciseSet[] = [];

  protected readonly year = computed(() => String(new Date().getFullYear()));

  protected readonly chartTicks = computed(() => {
    if (this.weeks().length === 0) return ['0', '0', '0', '0', '0'];
    const max = Math.max(1, ...this.weeks().map(w => w.volume));
    const step = this.niceStep(max / 4);
    const top = step * 4;
    return [top, top - step, top - 2 * step, top - 3 * step, 0].map(v => this.fmtTick(v));
  });

  protected readonly totalVolumeValue = computed(() => {
    const v = this.sets.reduce((acc, s) => acc + s.weight * s.repetitions, 0);
    return `${Math.round(v).toLocaleString('en-US')} kg`;
  });

  protected readonly totalVolumeNote = computed(() =>
    this.sessions.length > 0 ? `Across ${this.sessions.length} sessions` : 'No sessions yet',
  );

  protected readonly strengthScore = computed(() => {
    const bars = this.weeks();
    if (bars.length < 2) return '+0%';
    const first = bars[0].volume;
    const last = bars[bars.length - 1].volume;
    if (first <= 0) return '+0%';
    const pct = Math.round(((last - first) / first) * 100);
    return pct >= 0 ? `+${pct}%` : `${pct}%`;
  });

  protected readonly avgSession = computed(() => {
    const durations: number[] = [];
    for (const s of this.sessions) {
      if (!s.startTime || !s.endTime) continue;
      const d = (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000;
      if (!isNaN(d) && d >= 1) durations.push(d);
    }
    if (durations.length === 0) return '—';
    return `${Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)} min`;
  });

  protected readonly bestStreak = computed(() => {
    const trained = new Set<string>();
    for (const s of this.sessions) {
      if (!s.startTime) continue;
      const d = new Date(s.startTime);
      if (isNaN(d.getTime())) continue;
      trained.add(this.weekKey(d));
    }
    const sorted = [...trained].sort();
    let best = 0, run = 0, prev: number | null = null;
    for (const key of sorted) {
      const n = this.isoWeekOf(key);
      if (prev !== null && n === prev + 1) run += 1;
      else run = 1;
      best = Math.max(best, run);
      prev = n;
    }
    return best > 0 ? `${String(best).padStart(2, '0')} weeks` : '00 weeks';
  });

  protected onExport(): void { this.router.navigateByUrl('/progress'); }

  ngOnInit() {
    forkJoin({
      exercises: this.exerciseService.getAll({ limit: 100 }).pipe(catchError(() => of(null))),
      sessions:  this.sessionService.getAll({ limit: 500 }).pipe(catchError(() => of(null))),
      sets:      this.setService.getAll({ limit: 10000, order: 'desc' }).pipe(catchError(() => of(null))),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        const exercises: Exercise[] = result.exercises?.data ?? [];
        this.sessions = result.sessions?.data ?? [];
        this.sets = result.sets?.data ?? [];
        this.buildWeekly();
        this.buildRecords(exercises);
      },
    });
  }

  private buildWeekly() {
    const startOf = new Map<number, number>();
    for (const s of this.sessions) {
      if (!s.startTime) continue;
      startOf.set(s.id, new Date(s.startTime).getTime());
    }

    const volumeByWeek = new Map<string, number>();
    for (const set of this.sets) {
      const t = startOf.get(set.wsessionId);
      if (t === undefined) continue;
      const key = isoWeek(t);
      volumeByWeek.set(key, (volumeByWeek.get(key) ?? 0) + set.weight * set.repetitions);
    }

    const sorted = [...volumeByWeek.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const last = sorted.slice(-8);
    const maxVol = Math.max(1, ...last.map(([, v]) => v));
    this.weeks.set(last.map(([key, v]) => ({
      label: weekLabel(key),
      volume: v,
      pct: Math.max(4, Math.round((v / maxVol) * 100)),
    })));
  }

  private buildRecords(exercises: Exercise[]) {
    const byExercise = new Map<number, ExerciseSet[]>();
    for (const set of this.sets) {
      const list = byExercise.get(set.exerciseId) ?? [];
      list.push(set);
      byExercise.set(set.exerciseId, list);
    }

    const rows: RecordRow[] = [];
    for (const ex of exercises) {
      const list = byExercise.get(ex.id);
      if (!list || list.length === 0) continue;
      let best: ExerciseSet | null = null;
      let best1RM = -1;
      for (const s of list) {
        const rm = s.weight * (1 + s.repetitions / 30);
        if (rm > best1RM) { best1RM = rm; best = s; }
      }
      if (!best) continue;
      const date = best.createdAt ? new Date(best.createdAt) : null;
      rows.push({
        name: ex.name,
        weight: `${best.weight} kg`,
        date: date && !isNaN(date.getTime())
          ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : '—',
      });
    }
    this.records.set(rows.sort((a, b) => parseFloat(b.weight) - parseFloat(a.weight)).slice(0, 6));
  }

  private niceStep(x: number): number {
    if (x <= 0) return 1;
    const pow = Math.pow(10, Math.floor(Math.log10(x)));
    const n = x / pow;
    const f = n >= 5 ? 5 : n >= 2 ? 2 : 1;
    return f * pow;
  }

  private fmtTick(v: number): string {
    return v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v));
  }

  private weekKey(d: Date): string {
    return `${d.getFullYear()}-W${String(isoWeek(d.getTime())).padStart(2, '0')}`;
  }

  private isoWeekOf(key: string): number {
    const match = key.match(/^(\d+)-W(\d+)$/);
    return match ? Number(match[2]) : 0;
  }
}

function isoWeek(t: number): string {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const week = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-${String(week).padStart(2, '0')}`;
}

function weekLabel(key: string): string {
  const [year, week] = key.split('-').map(Number);
  const jan4 = new Date(year, 0, 4);
  const d = new Date(jan4.getTime() + (week - 1) * 7 * 86400000);
  d.setDate(d.getDate() + ((1 + 7 - d.getDay()) % 7));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}