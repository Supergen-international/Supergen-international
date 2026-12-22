import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';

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

export interface DashboardOrderItem {
  id: number;
  customerName: string;
  organization: string;
  productName: string;
  quantity: number;
  status: string;
  createdAtUtc: string;
}

export interface DashboardKitItem {
  id: number;
  name: string;
  stockQuantity: number;
  isAvailable: boolean;
  isPublished: boolean;
}

export interface DashboardCompetitionItem {
  id: number;
  name: string;
  status: string;
  isPublished: boolean;
  matchCount: number;
  teamCount: number;
}

export interface DashboardTeamItem {
  id: number;
  name: string;
  isActive: boolean;
}

export interface DashboardPartnerItem {
  id: number;
  organizationName: string;
  country: string;
  isPublished: boolean;
}

export interface DashboardSponsorshipItem {
  id: number;
  sponsorName: string;
  isPublished: boolean;
}

export interface DashboardActivityItem {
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

export interface OperationsOverview {
  dashboard: AdminDashboardData;
  orders: {
    total: number;
    pending: number;
    completed: number;
    recent: DashboardOrderItem[];
  };
  kits: {
    total: number;
    published: number;
    lowStock: number;
  };
  competitions: {
    total: number;
    published: number;
    liveOrUpcoming: number;
    totalMatches: number;
  };
  teams: {
    total: number;
    active: number;
  };
  partners: {
    total: number;
    published: number;
    countries: number;
  };
  sponsorships: {
    total: number;
    published: number;
  };
  recentLogs: DashboardActivityItem[];
}

@Injectable({
  providedIn: 'root'
})
export class AdminDashboardService {
  private http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:5088/api';

  getDashboard(): Observable<AdminDashboardData> {
    return this.http.get<AdminDashboardData>(`${this.baseUrl}/admin/dashboard`);
  }

  getOperationsOverview(): Observable<OperationsOverview> {
    const cacheBust = Date.now().toString();

    return forkJoin({
      dashboard: this.getDashboard(),
      orders: this.http.get<DashboardOrderItem[]>(`${this.baseUrl}/purchaserequests`, { params: { _t: cacheBust } })
        .pipe(catchError(() => of([]))),
      kits: this.http.get<DashboardKitItem[]>(`${this.baseUrl}/admin/kits`, { params: { _t: cacheBust } })
        .pipe(catchError(() => of([]))),
      competitions: this.http.get<DashboardCompetitionItem[]>(`${this.baseUrl}/admin/competitions`, { params: { _t: cacheBust } })
        .pipe(catchError(() => of([]))),
      teams: this.http.get<DashboardTeamItem[]>(`${this.baseUrl}/admin/teams`, { params: { _t: cacheBust } })
        .pipe(catchError(() => of([]))),
      partners: this.http.get<DashboardPartnerItem[]>(`${this.baseUrl}/admin/international-partners`, { params: { _t: cacheBust } })
        .pipe(catchError(() => of([]))),
      sponsorships: this.http.get<DashboardSponsorshipItem[]>(`${this.baseUrl}/admin/sponsorships`, { params: { _t: cacheBust } })
        .pipe(catchError(() => of([]))),
      logs: this.http.get<DashboardActivityItem[]>(`${this.baseUrl}/admin/activity-logs`, { params: { _t: cacheBust } })
        .pipe(catchError(() => of([])))
    }).pipe(
      map(({ dashboard, orders, kits, competitions, teams, partners, sponsorships, logs }) => {
        const pendingStatuses = new Set(['pending', 'new', 'processing', 'submitted']);
        const completedStatuses = new Set(['completed', 'delivered', 'fulfilled', 'approved']);

        const pendingOrders = orders.filter(o => pendingStatuses.has((o.status || '').toLowerCase())).length;
        const completedOrders = orders.filter(o => completedStatuses.has((o.status || '').toLowerCase())).length;

        const uniqueCountries = new Set(
          partners.map(p => (p.country || '').trim().toLowerCase()).filter(Boolean)
        ).size;

        return {
          dashboard,
          orders: {
            total: orders.length,
            pending: pendingOrders,
            completed: completedOrders,
            recent: orders.slice(0, 5)
          },
          kits: {
            total: kits.length,
            published: kits.filter(k => k.isPublished).length,
            lowStock: kits.filter(k => !k.isAvailable || k.stockQuantity <= 5).length
          },
          competitions: {
            total: competitions.length,
            published: competitions.filter(c => c.isPublished).length,
            liveOrUpcoming: competitions.filter(c => {
              const s = (c.status || '').toLowerCase();
              return s === 'upcoming' || s === 'ongoing' || s === 'live' || s === 'active';
            }).length,
            totalMatches: competitions.reduce((sum, c) => sum + (c.matchCount || 0), 0)
          },
          teams: {
            total: teams.length,
            active: teams.filter(t => t.isActive).length
          },
          partners: {
            total: partners.length,
            published: partners.filter(p => p.isPublished).length,
            countries: uniqueCountries
          },
          sponsorships: {
            total: sponsorships.length,
            published: sponsorships.filter(s => s.isPublished).length
          },
          recentLogs: logs.slice(0, 5)
        };
      })
    );
  }
}
