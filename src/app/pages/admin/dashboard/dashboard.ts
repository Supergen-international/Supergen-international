
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  AdminDashboardService,
  AdminDashboardData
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

  dashboard: AdminDashboardData | null = null;
  today = new Date();

  loading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.loadDashboard();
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
