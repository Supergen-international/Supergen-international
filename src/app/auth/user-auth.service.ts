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
    localStorage.setItem('supergen_user', JSON.stringify({ email, name }));
    this.signedIn.set(true);
  }

  hasAccount(email: string): boolean {
    if (typeof localStorage === 'undefined') return false;
    const accounts = JSON.parse(localStorage.getItem('supergen_accounts') || '[]') as { email: string }[];
    return accounts.some(account => account.email.toLowerCase() === email.toLowerCase());
  }

  createAccount(email: string, name: string, password: string): void {
    const accounts = JSON.parse(localStorage.getItem('supergen_accounts') || '[]') as object[];
    accounts.push({ email: email.toLowerCase(), name, password });
    localStorage.setItem('supergen_accounts', JSON.stringify(accounts));
    this.signIn(email, name);
  }

  signOut(): void { localStorage.removeItem('supergen_user'); this.signedIn.set(false); }
}
