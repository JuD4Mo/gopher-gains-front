import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { TPipe, plural, t } from '../../core/i18n/i18n';
import type { TrashItem } from '../../core/offline/local-db';
import { TrashService, daysLeft } from '../../core/offline/trash';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyComponent, ErrorComponent, LoadingComponent, PageHeadComponent } from '../../shared/components/ui';
import { dayLabel, fullDate } from '../../shared/format';
import { countSets } from '../../shared/sets';
import type { ExerciseSet } from '../../models/exercise-set.model';
import { ToastService } from '../../shared/services/toast.service';

interface Row { key: string; name: string; what: string; left: string; }

@Component({
  selector: 'app-trash',
  imports: [TPipe, PageHeadComponent, LoadingComponent, ErrorComponent, EmptyComponent, ConfirmDialogComponent],
  template: `
    <div class="sheet">
      <app-page-head title="Trash" art="web" note="Deleted routines and sessions stay here for 30 days.">
        @if (rows().length) { <button type="button" class="btn line" (click)="confirmEmpty()">{{ 'Empty the trash' | t }}</button> }
      </app-page-head>
      <app-error [message]="error()" />
      @if (loading()) { <app-loading /> }
      @else if (!rows().length) { <app-empty title="Nothing in the trash" message="When you delete a routine or a session you can bring it back from here." art="web" /> }
      @else {
        <ul>
          @for (r of rows(); track r.key) {
            <li>
              <div class="what"><p class="name">{{ r.name }}</p><p class="note">{{ r.what }}</p><p class="note">{{ r.left }}</p></div>
              <div class="acts">
                <button type="button" class="btn" [attr.aria-label]="'Restore {name}' | t: { name: r.name }" (click)="restore(r)">{{ 'Restore' | t }}</button>
                <button type="button" class="link bad" [attr.aria-label]="'Delete {name} for good' | t: { name: r.name }" (click)="confirmForget(r)">{{ 'Delete for good' | t }}</button>
              </div>
            </li>
          }
        </ul>
      }
    </div>
    <app-confirm-dialog />
  `,
  styles: `
    ul { list-style: none; margin: 24px 0 0; padding: 0; border-top: 2px solid var(--ink); }
    li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 30px; padding: 18px 0; border-bottom: 1px solid var(--hair); }
    .what { flex: 1 1 260px; min-width: 0; }
    .what p { margin: 0; } .what .name { font-size: 21px; overflow-wrap: anywhere; }
    .acts { display: flex; align-items: center; gap: 20px; }
  `,
})
export class TrashPage implements OnInit {
  private readonly trash = inject(TrashService);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required(ConfirmDialogComponent);
  protected readonly rows = signal<Row[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit() { void this.load(); }

  private async load() {
    try { this.rows.set((await this.trash.list()).map((i) => this.row(i))); }
    catch { this.error.set('Something went wrong. Try again.'); }
    this.loading.set(false);
  }

  private row(i: TrashItem): Row {
    const left = `${t('Deleted on {date}.', { date: fullDate(i.deletedAt) })} ${plural(daysLeft(i, Date.now()), 'Gone for good in {n} day', 'Gone for good in {n} days')}`;
    if (i.kind === 'routine') return { key: i.key, left, name: i.routine.name, what: `${t('Routine')} · ${plural(i.moves.length, '{n} exercise', '{n} exercises')}` };
    const sets = countSets(i.sets.map((s) => ({ ...s, wsessionId: 0 }) as unknown as ExerciseSet));
    return { key: i.key, left, name: i.session.observations || t('Workout session'), what: `${t('Session')} · ${dayLabel(i.session.startTime)} · ${plural(sets, '{n} set', '{n} sets')}` };
  }

  /** Runs a change and shows what is left. */
  private async change(work: Promise<void>, done: string) {
    this.error.set(null);
    try { await work; this.toast.show(done); }
    catch { this.error.set('Something went wrong. Try again.'); }
    await this.load();
  }

  protected restore(r: Row) { void this.change(this.trash.restore(r.key), t('{name} is back', { name: r.name })); }

  protected confirmForget(r: Row) {
    this.dialog().open({
      title: 'Delete for good?', message: t('{name} cannot be brought back after this.', { name: r.name }), confirmText: 'Delete for good',
      onConfirm: () => void this.change(this.trash.forget(r.key), 'Deleted for good'),
    });
  }

  protected confirmEmpty() {
    this.dialog().open({
      title: 'Empty the trash?', message: 'Nothing in it can be brought back after this.', confirmText: 'Empty the trash',
      onConfirm: () => void this.change(this.trash.empty(), 'The trash is empty'),
    });
  }
}
