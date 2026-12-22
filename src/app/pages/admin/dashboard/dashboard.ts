import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  AdminDashboardService,
  OperationsOverview
} from './admin-dashboard.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private dashboardService = inject(AdminDashboardService);
  private changeDetectorRef = inject(ChangeDetectorRef);

  overview: OperationsOverview | null = null;
  today = new Date();
  adminName = 'Administrator';

  loading = true;
  refreshing = false;
  errorMessage = '';

  ngOnInit(): void {
    this.loadAdminName();
    this.loadDashboard();
  }

  private loadAdminName(): void {
    try {
      const raw = localStorage.getItem('admin');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { fullName?: string };
      if (parsed.fullName?.trim()) {
        this.adminName = parsed.fullName.trim();
      }
    } catch {
      // Ignore invalid localStorage payload.
    }
  }

  loadDashboard(isRefresh = false): void {
    if (isRefresh) {
      this.refreshing = true;
    } else {
      this.loading = true;
    }
    this.errorMessage = '';

    this.dashboardService.getOperationsOverview().subscribe({
      next: (data) => {
        this.overview = data;
        this.loading = false;
        this.refreshing = false;
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        console.error('Dashboard loading failed:', error);

        this.errorMessage =
          error.status === 401
            ? 'Your session has expired. Please log in again.'
            : 'Unable to load dashboard data. Please try again.';

        this.loading = false;
        this.refreshing = false;
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  applicationPercent(value: number): number {
    const total = this.overview?.dashboard.totalApplications ?? 0;
    return total > 0 ? Math.round((value / total) * 100) : 0;
  }

  approvalRate(): number {
    const data = this.overview?.dashboard;
    if (!data) return 0;
    const decided = data.approvedApplications + data.rejectedApplications;
    return decided > 0 ? Math.round((data.approvedApplications / decided) * 100) : 0;
  }

  readonly ringRadius = 44;
  readonly ringCircumference = 2 * Math.PI * 44;

  ringDashArray(percent: number): string {
    const clamped = Math.max(0, Math.min(100, percent));
    const filled = (clamped / 100) * this.ringCircumference;
    return `${filled.toFixed(2)} ${this.ringCircumference.toFixed(2)}`;
  }

  ringSegmentOffset(precedingPercent: number): number {
    const clamped = Math.max(0, Math.min(100, precedingPercent));
    return -((clamped / 100) * this.ringCircumference);
  }

  orderFulfillmentRate(): number {
    const orders = this.overview?.orders;
    if (!orders || orders.total === 0) return 0;
    return Math.round((orders.completed / orders.total) * 100);
  }

  kitHealthRate(): number {
    const kits = this.overview?.kits;
    if (!kits || kits.total === 0) return 100;
    const healthy = Math.max(0, kits.total - kits.lowStock);
    return Math.round((healthy / kits.total) * 100);
  }

  publishReadinessRate(): number {
    const data = this.overview;
    if (!data) return 0;
    const total = data.competitions.total + data.partners.total + data.sponsorships.total;
    if (total === 0) return 0;
    const published = data.competitions.published + data.partners.published + data.sponsorships.published;
    return Math.round((published / total) * 100);
  }

  orderStatusClass(status: string): string {
    const normalized = (status || '').toLowerCase();
    if (normalized.includes('complete') || normalized.includes('deliver') || normalized.includes('approv')) {
      return 'approved';
    }
    if (normalized.includes('cancel') || normalized.includes('reject')) {
      return 'rejected';
    }
    return 'pending';
  }
}
