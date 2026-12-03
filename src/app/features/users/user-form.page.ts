import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserService } from '../../services/user.service';
import { ErrorComponent, LoadingComponent, PageHeadComponent, PlateComponent } from '../../shared/components/ui';
import { apiMessage } from '../../shared/format';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-user-form',
  imports: [RouterLink, FormsModule, PageHeadComponent, PlateComponent, ErrorComponent, LoadingComponent],
  template: `
    <div class="sheet">
      <a routerLink="/users" class="back">Back to users</a>
      <app-page-head [title]="isEdit() ? 'Edit user' : 'New user'" />
      @if (loading()) { <app-loading /> }
      @else {
        <form class="form" (ngSubmit)="onSubmit()">
          <div class="body">
            <app-error [message]="error()" />
            <label class="fld"><span>First name</span><input class="in" [(ngModel)]="name" name="name" autocomplete="off" /></label>
            <label class="fld"><span>Last name</span><input class="in" [(ngModel)]="lastName" name="lastName" autocomplete="off" /></label>
            <label class="fld"><span>Email</span><input class="in" type="email" [(ngModel)]="email" name="email" autocomplete="off" /></label>
            @if (!isEdit()) { <label class="fld"><span>Temporary password, at least 8 characters</span><input class="in" type="password" [(ngModel)]="password" name="password" autocomplete="new-password" /></label> }
            <div class="acts">
              <button class="btn big" [disabled]="submitting()">{{ submitting() ? 'Saving' : isEdit() ? 'Save changes' : 'Create user' }}</button>
              <a routerLink="/users" class="link">Cancel</a>
            </div>
          </div>
          <app-plate art="moth" />
        </form>
      }
    </div>
  `,
})
export class UserFormPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);
  private readonly toast = inject(ToastService);

  protected readonly isEdit = signal(false);
  protected readonly loading = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly lastName = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  private editId = 0;

  ngOnInit() {
    this.editId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.editId) return;
    this.isEdit.set(true);
    this.loading.set(true);
    this.userService.getById(this.editId).subscribe({
      next: ({ data }) => { this.name.set(data.name); this.lastName.set(data.lastName); this.email.set(data.email); this.loading.set(false); },
      error: (err) => { this.error.set(apiMessage(err)); this.loading.set(false); },
    });
  }

  protected onSubmit() {
    const base = { name: this.name(), lastName: this.lastName(), email: this.email() };
    if (!base.name || !base.lastName || !base.email) { this.error.set('First name, last name and email are required.'); return; }
    if (!this.isEdit() && !this.password()) { this.error.set('A password is required.'); return; }
    this.submitting.set(true); this.error.set(null);
    (this.isEdit() ? this.userService.update(this.editId, base) : this.userService.create({ ...base, password: this.password() })).subscribe({
      next: () => { this.toast.show(this.isEdit() ? 'User updated' : 'User created'); this.router.navigate(['/users']); },
      error: (err) => { this.error.set(apiMessage(err)); this.submitting.set(false); },
    });
  }
}
