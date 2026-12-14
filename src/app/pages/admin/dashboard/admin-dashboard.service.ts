
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RecentApplication {
  applicationId: number;
  candidateName: string;
  scholarshipTitle: string;
  status: string;
  submittedAt: string;
}

export interface AdminDashboardData {
  totalApplications: number;
  pendingApplications: number;
  approvedApplications: number;
  rejectedApplications: number;
  totalCandidates: number;
  totalScholarships: number;
  openScholarships: number;
  recentApplications: RecentApplication[];
}

@Injectable({
  providedIn: 'root'
})
export class AdminDashboardService {
  private http = inject(HttpClient);

  private apiUrl = 'http://localhost:5088/api/admin/dashboard';

  getDashboard(): Observable<AdminDashboardData> {
    return this.http.get<AdminDashboardData>(this.apiUrl);
  }
}
