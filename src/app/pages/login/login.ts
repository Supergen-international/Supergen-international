import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserAuthService } from '../../auth/user-auth.service';

@Component({ selector: 'app-user-login', standalone: true, imports: [CommonModule, FormsModule, RouterLink], templateUrl: './login.html', styleUrl: './login.css' })
export class UserLogin {
  private readonly auth = inject(UserAuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  mode: 'signin' | 'signup' = 'signin';
  name = ''; email = ''; password = ''; error = '';
  showPassword = false;

  togglePassword(): void { this.showPassword = !this.showPassword; }

  unlockInput(event: FocusEvent): void {
    (event.target as HTMLInputElement).removeAttribute('readonly');
  }

  switchMode(): void {
    this.mode = this.mode === 'signin' ? 'signup' : 'signin';
    this.error = '';
  }

  submit(): void {
    this.error = '';
    if (!this.email || !this.password || (this.mode === 'signup' && !this.name)) { this.error = 'Please complete all required fields.'; return; }
    const displayName = this.name.trim() || this.email.split('@')[0];
    if (this.mode === 'signin') {
      if (!this.auth.hasAccount(this.email)) {
        this.error = 'No account found for this email. Create one below to continue.';
        return;
      }
      this.auth.signIn(this.email, this.auth.getAccount(this.email)?.name || displayName);
    } else {
      if (this.auth.hasAccount(this.email)) {
        this.error = 'An account already exists. Switch to Sign in.';
        return;
      }
      this.auth.createAccount(this.email, displayName, this.password);
    }
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/';
    this.router.navigateByUrl(returnUrl);
  }
}
