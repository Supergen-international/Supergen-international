import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, NgZone, OnDestroy, OnInit, inject } from '@angular/core';
import { UserAuthService } from '../../auth/user-auth.service';
import { finalize, timeout } from 'rxjs';
import { Router } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';

interface TrackingItem { id: number; type: string; title: string; status: string; reason?: string | null; createdAt: string; quantity?: number | null; }

@Component({ selector: 'app-tracking', standalone: true, imports: [CommonModule, Navbar], templateUrl: './tracking.html', styleUrl: './tracking.css' })
export class Tracking implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient); private readonly auth = inject(UserAuthService); private readonly zone = inject(NgZone); private readonly cdr = inject(ChangeDetectorRef);
  items: TrackingItem[] = []; loading = true; error = ''; private timer?: ReturnType<typeof setInterval>;
  statusNotification = '';
  private notificationTimer?: ReturnType<typeof setTimeout>;
  private hasLoadedOnce = false;
  private requestInFlight = false;
  ngOnInit(): void {
    this.items = this.auth.rememberedTracking().sort((a, b) => this.createdAtValue(b) - this.createdAtValue(a));
    // Use remembered records as the baseline when returning to this page, so
    // a status changed while the page was closed is shown immediately.
    this.hasLoadedOnce = this.items.length > 0;
    this.loading = false;
    this.load(true);
    this.timer = setInterval(() => this.load(true), 3000);
  }
  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.notificationTimer) clearTimeout(this.notificationTimer);
  }
  load(silent = false): void {
    if (this.requestInFlight) return;
    let user: { email?: string } | null = null;
    try { const raw = localStorage.getItem('supergen_user'); user = raw ? JSON.parse(raw) : null; } catch { user = null; }
    if (!user?.email) { this.error = 'Sign in to view your orders and applications.'; this.loading = false; return; }
    this.requestInFlight = true;
    if (!silent && this.items.length === 0) this.loading = true;
    const failSafe = setTimeout(() => {
      if (this.loading) {
        this.loading = false;
        this.error = 'Tracking server is unavailable. Please start the backend and try again.';
      }
    }, 9000);
    this.http.get<TrackingItem[]>('http://localhost:5088/api/tracking', { params: { email: user.email, _t: Date.now().toString() } }).pipe(timeout(8000), finalize(() => {
      clearTimeout(failSafe);
      this.requestInFlight = false;
      this.cdr.markForCheck();
    })).subscribe({ next: items => {
      const nextItems = [...(items || [])].sort((a, b) => this.createdAtValue(b) - this.createdAtValue(a));
      this.zone.run(() => {
        if (this.hasLoadedOnce) this.showStatusChanges(this.items, nextItems);
        this.items = nextItems;
        this.items.forEach(item => this.auth.rememberTracking(item));
        this.hasLoadedOnce = true;
        this.loading = false;
        this.error = '';
        this.cdr.markForCheck();
      });
    }, error: () => { this.loading = false; if (this.items.length === 0) this.error = 'No tracking records are available yet.'; this.cdr.markForCheck(); } });

  }
  goToDashboard(): void {
  this.router.navigate(['/dashboard']);
}
  private createdAtValue(item: TrackingItem): number { const value = Date.parse(item.createdAt); return Number.isNaN(value) ? 0 : value; }
  private showStatusChanges(previous: TrackingItem[], current: TrackingItem[]): void {
    const changes = current.filter(next => {
      const old = previous.find(item => item.type === next.type && item.id === next.id);
      return old && (old.status !== next.status || old.reason !== next.reason);
    });
    if (!changes.length) return;
    const latest = changes[0];
    this.statusNotification = `${latest.title} is now ${latest.status}.${latest.reason ? ` ${latest.reason}` : ''}`;
    if (this.notificationTimer) clearTimeout(this.notificationTimer);
    this.notificationTimer = setTimeout(() => this.zone.run(() => this.statusNotification = ''), 5000);
  }
  private readonly router = inject(Router);
  statusClass(status: string): string { return status.toLowerCase().replace(/\s+/g, '-'); }
}
