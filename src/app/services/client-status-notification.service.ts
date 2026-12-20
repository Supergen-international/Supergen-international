import { Injectable, NgZone, OnDestroy, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription, timer } from 'rxjs';
import { UserAuthService } from '../auth/user-auth.service';

interface ClientTrackingItem { id: number; type: string; title: string; status: string; reason?: string | null; createdAt: string; }
export interface ClientNotification { id: string; message: string; createdAt: Date; }

@Injectable({ providedIn: 'root' })
export class ClientStatusNotificationService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(UserAuthService);
  private readonly zone = inject(NgZone);
  private subscription?: Subscription;
  private previous = new Map<string, string>();
  private previousEmail = '';
  private initialized = false;
  private dismissTimer?: ReturnType<typeof setTimeout>;
  message = '';
  readonly changed = signal(0);
  notifications: ClientNotification[] = [];
  unreadCount = 0;
  panelOpen = false;

  start(): void {
    if (this.subscription) return;
    for (const item of this.auth.rememberedTracking()) {
      this.previous.set(`${item.type}:${item.id}`, `${item.status}|${item.reason || ''}`);
    }
    this.previousEmail = this.email();
    // Remembered records provide a useful status baseline, so a change that
    // happened while the user was on another page can still be announced on
    // the first API poll.
    this.initialized = this.previous.size > 0;
    this.subscription = timer(0, 3000).subscribe(() => this.load());
  }
  stop(): void { this.subscription?.unsubscribe(); this.subscription = undefined; if (this.dismissTimer) clearTimeout(this.dismissTimer); }
  dismiss(): void { this.message = ''; }
  togglePanel(): void {
    this.panelOpen = !this.panelOpen;
    if (this.panelOpen) this.unreadCount = 0;
  }
  ngOnDestroy(): void { this.stop(); }

  private load(): void {
    const email = this.email();
    if (!email) return;
    // A different signed-in user must get a fresh baseline. Otherwise the
    // previous user's records can be reported as status changes.
    if (email.toLowerCase() !== this.previousEmail.toLowerCase()) {
      this.previous.clear();
      this.previousEmail = email;
      this.initialized = false;
      for (const item of this.auth.rememberedTracking()) {
        this.previous.set(`${item.type}:${item.id}`, `${item.status}|${item.reason || ''}`);
      }
      this.initialized = this.previous.size > 0;
    }
    this.http.get<ClientTrackingItem[]>('http://localhost:5088/api/tracking', { params: { email, _t: Date.now().toString() } }).subscribe({
      next: items => {
        const changedItems = (items || []).filter(item => {
          const key = `${item.type}:${item.id}`;
          const value = `${item.status}|${item.reason || ''}`;
          const was = this.previous.get(key);
          this.previous.set(key, value);
          return this.initialized && was !== undefined && was !== value;
        });
        this.initialized = true;
        this.zone.run(() => this.changed.update(value => value + 1));
        const changed = changedItems[0];
        if (changed) {
          this.zone.run(() => {
            this.message = `${changed.title} is now ${changed.status}.${changed.reason ? ` ${changed.reason}` : ''}`;
            this.notifications.unshift({
              id: `${changed.type}:${changed.id}:${Date.now()}`,
              message: this.message,
              createdAt: new Date()
            });
            this.notifications = this.notifications.slice(0, 10);
            if (!this.panelOpen) this.unreadCount++;
          });
          if (this.dismissTimer) clearTimeout(this.dismissTimer);
          this.dismissTimer = setTimeout(() => this.zone.run(() => this.dismiss()), 5000);
        }
      }, error: () => { /* Tracking remains available when the API is temporarily offline. */ }
    });
  }
  private email(): string {
    try { return JSON.parse(localStorage.getItem('supergen_user') || '{}').email || ''; } catch { return ''; }
  }
}
