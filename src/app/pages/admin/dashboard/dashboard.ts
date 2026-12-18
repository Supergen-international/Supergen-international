
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AdminDashboardService,
  AdminDashboardData
} from './admin-dashboard.service';

interface ActivityNotification {
  id: number;
  action: string;
  details: string | null;
  timestamp: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit, OnDestroy {

  private dashboardService = inject(AdminDashboardService);
  private changeDetectorRef = inject(ChangeDetectorRef);
  private http = inject(HttpClient);
  private readonly activityApiUrl = 'http://localhost:5088/api/admin/activity-logs';
  private readonly lastSeenStorageKey = 'adminActivityLastSeenId';
  private activityRefreshTimer: ReturnType<typeof setInterval> | undefined;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private latestFetchedActivityId: number | null = null;

  dashboard: AdminDashboardData | null = null;
  today = new Date();

  loading = true;
  errorMessage = '';
  notifications: ActivityNotification[] = [];
  notificationsOpen = false;
  notificationsLoading = false;
  lastSeenActivityId = 0;
  bellRinging = false;
  importantActivityMessage = '';

  ngOnInit(): void {
    this.loadDashboard();
    this.loadNotifications();
    this.activityRefreshTimer = setInterval(() => this.loadNotifications(), 10000);
  }

  ngOnDestroy(): void {
    if (this.activityRefreshTimer) {
      clearInterval(this.activityRefreshTimer);
    }
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
  }

  get unreadNotificationCount(): number {
    return this.notifications.filter(item => item.id > this.lastSeenActivityId).length;
  }

  loadNotifications(): void {
    this.notificationsLoading = true;
    this.http.get<ActivityNotification[]>(this.activityApiUrl).pipe(
      finalize(() => {
        this.notificationsLoading = false;
        this.changeDetectorRef.markForCheck();
      })
    ).subscribe({
      next: entries => {
        const orderedEntries = entries.sort((a, b) => b.id - a.id);
        const latestId = orderedEntries[0]?.id ?? 0;

        if (this.latestFetchedActivityId === null) {
          this.latestFetchedActivityId = latestId;
        } else {
          const importantEntries = orderedEntries.filter(entry =>
            entry.id > this.latestFetchedActivityId! && this.isImportantActivity(entry)
          );

          if (importantEntries.length > 0) {
            this.showImportantActivity(importantEntries);
          }

          this.latestFetchedActivityId = Math.max(this.latestFetchedActivityId, latestId);
        }

        this.notifications = orderedEntries
          .slice(0, 8);

        const storedLastSeenId = Number(localStorage.getItem(this.lastSeenStorageKey));
        if (Number.isFinite(storedLastSeenId) && storedLastSeenId > 0) {
          this.lastSeenActivityId = storedLastSeenId;
        } else if (this.notifications.length > 0) {
          this.lastSeenActivityId = Math.max(...this.notifications.map(item => item.id));
          localStorage.setItem(this.lastSeenStorageKey, String(this.lastSeenActivityId));
        }
      },
      error: error => console.error('Dashboard notifications failed:', error)
    });
  }

  toggleNotifications(): void {
    this.notificationsOpen = !this.notificationsOpen;
    if (this.notificationsOpen) {
      this.lastSeenActivityId = Math.max(
        this.lastSeenActivityId,
        ...this.notifications.map(item => item.id),
        0
      );
      localStorage.setItem(this.lastSeenStorageKey, String(this.lastSeenActivityId));
    }
  }

  closeNotifications(): void {
    this.notificationsOpen = false;
  }

  private isImportantActivity(entry: ActivityNotification): boolean {
    return entry.action === 'New Scholarship Application' ||
      entry.action === 'New Kit Order';
  }

  private showImportantActivity(entries: ActivityNotification[]): void {
    const latest = entries[0];
    const kind = latest.action === 'New Kit Order' ? 'kit order' : 'scholarship application';
    this.importantActivityMessage = entries.length > 1
      ? `${entries.length} new important updates need your attention.`
      : `${latest.details || `A new ${kind} was received.`}`;
    this.bellRinging = true;

    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }

    this.toastTimer = setTimeout(() => {
      this.importantActivityMessage = '';
      this.bellRinging = false;
      this.changeDetectorRef.markForCheck();
    }, 7000);
  }

  openImportantActivity(): void {
    this.notificationsOpen = true;
    this.importantActivityMessage = '';
    this.bellRinging = false;
    this.lastSeenActivityId = Math.max(
      this.lastSeenActivityId,
      ...this.notifications.map(item => item.id),
      0
    );
    localStorage.setItem(this.lastSeenStorageKey, String(this.lastSeenActivityId));
  }

  loadDashboard(): void {
    this.loading = true;
    this.errorMessage = '';

    this.dashboardService.getDashboard().subscribe({
      next: (data) => {
        this.dashboard = data;
        this.loading = false;
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        console.error('Dashboard loading failed:', error);

        this.errorMessage =
          error.status === 401
            ? 'Your session has expired. Please log in again.'
            : 'Unable to load dashboard data. Please try again.';

        this.loading = false;
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  applicationPercent(value: number): number {
    const total = this.dashboard?.totalApplications ?? 0;
    return total > 0 ? Math.round((value / total) * 100) : 0;
  }
}
