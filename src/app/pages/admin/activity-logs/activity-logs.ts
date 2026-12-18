
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';

interface ActivityLog {
  id: number;
  action: string;
  details: string | null;
  timestamp: string;
  admin: {
    id: number;
    fullName: string;
    email: string;
  } | null;
}

@Component({
  selector: 'app-activity-logs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './activity-logs.html',
  styleUrl: './activity-logs.css'
})
export class ActivityLogs implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  private apiUrl = 'http://localhost:5088/api/admin/activity-logs';

  logs: ActivityLog[] = [];
  filteredLogs: ActivityLog[] = [];

  searchTerm = '';
  loading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.loadLogs();
  }

  loadLogs(): void {
    this.loading = true;
    this.errorMessage = '';

    this.http.get<ActivityLog[]>(this.apiUrl, {
      withCredentials: true
    }).pipe(
      timeout(15000),
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (response) => {
        this.logs = response.sort(
          (a, b) =>
            new Date(b.timestamp).getTime() -
            new Date(a.timestamp).getTime()
        );

        this.applySearch();
      },
      error: (error) => {
        console.error('Activity logs error:', error);
        this.errorMessage =
          'Unable to load activity logs. Please try again.';
      }
    });
  }

  applySearch(): void {
    const term = this.searchTerm.toLowerCase().trim();

    if (!term) {
      this.filteredLogs = [...this.logs];
      return;
    }

    this.filteredLogs = this.logs.filter(log =>
      log.action.toLowerCase().includes(term) ||
      (log.details || '').toLowerCase().includes(term) ||
      (log.admin?.fullName || '').toLowerCase().includes(term) ||
      (log.admin?.email || '').toLowerCase().includes(term)
    );
  }

  getInitials(name: string | undefined): string {
    if (!name) return 'AD';

    return name
      .split(' ')
      .filter(part => part.length > 0)
      .slice(0, 2)
      .map(part => part[0].toUpperCase())
      .join('');
  }
}
