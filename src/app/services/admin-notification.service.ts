import { Injectable, NgZone, OnDestroy, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription, timer } from 'rxjs';

export interface AdminNotification { id: number; action: string; details: string | null; timestamp: string; admin?: unknown; }

@Injectable({ providedIn: 'root' })
export class AdminNotificationService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly zone = inject(NgZone);
  private readonly apiUrl = 'http://localhost:5088/api/admin/activity-logs';
  private subscription?: Subscription;
  private latestId = 0;
  private lastToastId = 0;
  private initialized = false;
  private toastTimer?: ReturnType<typeof setTimeout>;
  notifications: AdminNotification[] = [];
  unreadCount = 0;
  unreadBySection: Record<string, number> = {};
  open = false;
  toast: AdminNotification | null = null;
  readonly changed = signal(0);

  start(): void {
    if (this.subscription) return;
    this.subscription = timer(0, 3000).subscribe(() => this.load());
  }
  stop(): void {
    this.subscription?.unsubscribe();
    this.subscription = undefined;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.initialized = false;
    this.latestId = 0;
    this.lastToastId = 0;
    this.toast = null;
    this.open = false;
    this.notifications = [];
    this.unreadCount = 0;
    this.unreadBySection = {};
  }
  toggle(): void {
    this.open = !this.open;
    if (this.open) {
      this.unreadCount = 0;
      this.unreadBySection = {};
      localStorage.setItem(this.seenKey(), String(this.latestId));
    }
  }
  markSectionRead(section: string): void {
    const latest = this.notifications.filter(item => this.sectionFor(item.action) === section).reduce((max, item) => Math.max(max, item.id), 0);
    if (latest) localStorage.setItem(this.sectionSeenKey(section), String(latest));
    this.refreshUnreadCounts();
  }
  close(): void { this.open = false; }
  dismissToast(): void { this.toast = null; if (this.toastTimer) clearTimeout(this.toastTimer); }
  ngOnDestroy(): void { this.stop(); }

  private load(): void {
    this.http.get<AdminNotification[]>(this.apiUrl, { withCredentials: true, params: { _t: Date.now().toString() } }).subscribe({
      next: entries => {
        this.zone.run(() => {
          const visible = (entries || [])
            .filter(entry => this.isAllowed(entry.action) && this.isIncoming(entry))
            .sort((a, b) => b.id - a.id)
            .slice(0, 12);
          const previousLatest = this.latestId;
          this.notifications = visible;
          this.latestId = visible[0]?.id ?? this.latestId;
          const hasSeenKey = localStorage.getItem(this.seenKey()) !== null;
          if (!this.initialized && !hasSeenKey && this.latestId > 0) {
            localStorage.setItem(this.seenKey(), String(this.latestId));
          }
          const seen = Number(localStorage.getItem(this.seenKey()) || 0);
          this.refreshUnreadCounts();
          this.changed.update(value => value + 1);
          // Load the existing activity list as the baseline. Only submissions
          // received after the admin page is already open should pop a toast.
          if (!this.initialized) {
            this.initialized = true;
            this.lastToastId = this.latestId;
            return;
          }
          const newest = visible.find(entry => entry.id > Math.max(previousLatest, seen));
          if (newest && newest.id > this.lastToastId) {
            this.lastToastId = newest.id;
            this.toast = { ...newest };
            if (this.toastTimer) clearTimeout(this.toastTimer);
            this.toastTimer = setTimeout(() => this.zone.run(() => this.dismissToast()), 5000);
          }
        });
      },
      error: () => { /* Keep management pages usable if notifications are unavailable. */ }
    });
  }
  private role(): string { try { return (JSON.parse(localStorage.getItem('admin') || '{}').role || 'Administrator').toLowerCase(); } catch { return 'administrator'; } }
  private seenKey(): string { return `adminActivityLastSeenId:${this.role()}`; }
  private sectionSeenKey(section: string): string { return `${this.seenKey()}:${section}`; }
  unreadFor(section: string): number { return this.unreadBySection[section] || 0; }

  private refreshUnreadCounts(): void {
    const globalSeen = Number(localStorage.getItem(this.seenKey()) || 0);
    const unread = this.notifications.filter(entry => {
      const section = this.sectionFor(entry.action);
      const sectionSeen = section ? Number(localStorage.getItem(this.sectionSeenKey(section)) || 0) : globalSeen;
      return entry.id > Math.max(globalSeen, sectionSeen);
    });
    this.unreadCount = unread.length;
    this.unreadBySection = unread.reduce<Record<string, number>>((counts, entry) => {
      const section = this.sectionFor(entry.action);
      if (section) counts[section] = (counts[section] || 0) + 1;
      return counts;
    }, {});
  }

  private sectionFor(action: string): string | null {
    const value = action.toLowerCase();
    if (/kit|order/.test(value)) return 'orders';
    if (/application|candidate|scholarship/.test(value)) return 'applications';
    if (/competition|match/.test(value)) return 'competitions';
    if (/team/.test(value)) return 'teams';
    if (/international/.test(value)) return 'international';
    if (/sponsor/.test(value)) return 'sponsorships';
    return null;
  }
  private isAllowed(action: string): boolean {
    const role = this.role();
    if (role === 'administrator' || role === 'admin' || role === 'super admin') return true;
    const value = action.toLowerCase();
    if (role.includes('academy') || role.includes('scholarship')) return /application|candidate|scholarship/.test(value);
    if (role.includes('operation') || role.includes('sport')) return /kit|order|competition|team|match/.test(value);
    if (role.includes('relation') || role.includes('sponsor')) return /international|sponsor/.test(value);
    return false;
  }

  private isIncoming(entry: AdminNotification): boolean {
    // Public submissions are logged without an Admin relation. Admin reviews
    // and edits carry the acting admin, regardless of their action wording.
    return entry.admin == null;
  }
}
