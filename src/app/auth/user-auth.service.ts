import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class UserAuthService {
  private readonly router = inject(Router);
  readonly signedIn = signal(this.isSignedIn());

  isSignedIn(): boolean {
    return typeof localStorage !== 'undefined' && !!localStorage.getItem('supergen_user');
  }

  currentEmail(): string {
    try { return JSON.parse(localStorage.getItem('supergen_user') || '{}').email || ''; } catch { return ''; }
  }

  currentName(): string {
    try {
      const user = JSON.parse(localStorage.getItem('supergen_user') || '{}') as { email?: string; name?: string };
      return user.name || (user.email ? this.getAccount(user.email)?.name || '' : '');
    } catch { return ''; }
  }


  rememberTracking(item: { id: number; type: string; title: string; status: string; reason?: string | null; createdAt: string; quantity?: number | null }): void {
    const key = 'supergen_tracking_refs';
    const existing = JSON.parse(localStorage.getItem(key) || '[]') as typeof item[];
    const next = existing.filter(ref => !(ref.id === item.id && ref.type === item.type));
    next.unshift(item);
    localStorage.setItem(key, JSON.stringify(next));
  }

  rememberedTracking(): { id: number; type: string; title: string; status: string; reason?: string | null; createdAt: string; quantity?: number | null }[] {
    try { return JSON.parse(localStorage.getItem('supergen_tracking_refs') || '[]'); } catch { return []; }
  }

  requireSignIn(returnUrl: string): boolean {
    if (this.isSignedIn()) return true;
    alert('You must sign in first to continue.');
    this.router.navigate(['/login'], { queryParams: { returnUrl } });
    return false;
  }

  signIn(email: string, name: string): void {
    const normalizedEmail = email.trim().toLowerCase();
    const account = this.getAccount(normalizedEmail);
    localStorage.setItem('supergen_user', JSON.stringify({
      email: normalizedEmail,
      name: account?.name || name.trim() || normalizedEmail.split('@')[0]
    }));
    this.signedIn.set(true);
  }

  hasAccount(email: string): boolean {
    if (typeof localStorage === 'undefined') return false;
    const accounts = JSON.parse(localStorage.getItem('supergen_accounts') || '[]') as { email: string }[];
    return accounts.some(account => account.email.toLowerCase() === email.toLowerCase());
  }

  getAccount(email: string): { email: string; name: string; password?: string } | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const accounts = JSON.parse(localStorage.getItem('supergen_accounts') || '[]') as { email: string; name: string; password?: string }[];
      return accounts.find(account => account.email.toLowerCase() === email.trim().toLowerCase()) || null;
    } catch { return null; }
  }

  updateCurrentEmail(email: string): void {
    try {
      const user = JSON.parse(localStorage.getItem('supergen_user') || '{}') as { name?: string };
      localStorage.setItem('supergen_user', JSON.stringify({
        email: email.trim().toLowerCase(),
        name: user.name || this.currentName()
      }));
    } catch { /* Ignore unavailable or malformed browser storage. */ }
  }

  createAccount(email: string, name: string, password: string): void {
    const accounts = JSON.parse(localStorage.getItem('supergen_accounts') || '[]') as object[];
    accounts.push({ email: email.toLowerCase(), name, password });
    localStorage.setItem('supergen_accounts', JSON.stringify(accounts));
    this.signIn(email, name);
  }

  signOut(): void { localStorage.removeItem('supergen_user'); this.signedIn.set(false); }
}
