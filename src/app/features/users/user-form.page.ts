import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ErrorMessageComponent } from '../../shared/components/error-message.component';
import { SectionHeadingComponent } from '../../shared/components/section-heading.component';
import { UserService } from '../../services/user.service';
import { ToastService } from '../../shared/services/toast.service';
import type { CreateUserDto } from '../../models/user.model';
import { SafeHtmlPipe } from '../../shared/safe-html.pipe';
import { ICONS } from '../../shared/icons';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [RouterLink, FormsModule, ErrorMessageComponent, SectionHeadingComponent, SafeHtmlPipe],
  template: `
    <div class="page narrow animate-fade-in">
      <app-section-heading
        [eyebrow]="isEdit() ? 'MEMBERS / EDIT' : 'MEMBERS / CREATE'"
        [title]="isEdit() ? 'Update the account.' : 'Register a member.'"
      />

      <div class="panel worksheet">
        <app-error-message [message]="error()" />

        <p class="eyebrow">01 / PROFILE</p>
        <label>
          First name
          <input id="name" [(ngModel)]="form.name" name="name" required placeholder="John" />
        </label>
        <label>
          Last name
          <input id="lastName" [(ngModel)]="form.lastName" name="lastName" required placeholder="Doe" />
        </label>

        <p class="eyebrow">02 / ACCESS</p>
        <label>
          Email address
          <input id="email" type="email" [(ngModel)]="form.email" name="email" required placeholder="john@example.com" />
        </label>
        @if (!isEdit()) {
          <label>
            Password
            <input id="password" type="password" [(ngModel)]="form.password" name="password" required placeholder="••••••••" />
          </label>
        }

        <p class="eyebrow">03 / SAVE</p>
        <div class="form-actions">
          <button type="submit" [disabled]="submitting()" class="button primary" (click)="onSubmit()">
            {{ submitting() ? 'Saving...' : isEdit() ? 'Update user' : 'Create user' }}
            <span class="w-[15px] h-[15px] [&>svg]:w-full [&>svg]:h-full" [innerHTML]="icons.arrowUpRight | safeHtml" aria-hidden="true"></span>
          </button>
          <a routerLink="/users" class="button">Cancel</a>
        </div>
      </div>
    </div>
  `,
})
export class UserFormPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);
  private readonly toast = inject(ToastService);

  protected readonly icons = ICONS;
  protected readonly isEdit = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected form: CreateUserDto = { name: '', lastName: '', email: '', password: '' };
  private editId?: number;

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) { this.editId = Number(id); this.isEdit.set(true);
      this.userService.getById(this.editId).subscribe({
        next: (res) => { this.form = { name: res.data.name, lastName: res.data.lastName, email: res.data.email, password: '' }; },
        error: (err) => this.error.set(err.error?.message ?? err.message),
      });
    }
  }

  protected onSubmit() {
    if (!this.form.name || !this.form.lastName || !this.form.email) { this.error.set('Name, last name, and email are required'); return; }
    if (!this.isEdit() && !this.form.password) { this.error.set('Password is required'); return; }
    this.submitting.set(true); this.error.set(null);
    const request = this.isEdit() ? this.userService.update(this.editId!, { name: this.form.name, lastName: this.form.lastName, email: this.form.email }) : this.userService.create(this.form);
    request.subscribe({
      next: () => { this.toast.show(this.isEdit() ? 'User updated' : 'User created'); this.router.navigate(['/users']); },
      error: (err) => { this.error.set(err.error?.message ?? err.message); this.submitting.set(false); },
    });
  }
}