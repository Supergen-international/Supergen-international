import { Routes } from '@angular/router';

import { Home } from './pages/home/home';
import { adminAuthGuard } from './auth/admin-auth-guard';
import { PublicLayout } from './layouts/public-layout/public-layout';

export const routes: Routes = [
  {
    path: 'admin/login',
    loadComponent: () => import('./pages/admin/login/login').then(m => m.Login)
  },
  {
    path: 'admin',
    redirectTo: '/admin/dashboard',
    pathMatch: 'full'
  },
  {
    path: 'admin',
    canActivate: [adminAuthGuard],
    loadComponent: () => import('./layouts/admin-layout/admin-layout').then(m => m.AdminLayout),
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/admin/dashboard/dashboard').then(m => m.Dashboard)
      },
      {
        path: 'scholarships',
        loadComponent: () => import('./pages/admin/scholarships/scholarships').then(m => m.Scholarships)
      },
      {
        path: 'applications',
        loadComponent: () => import('./pages/admin/applications/applications').then(m => m.Applications)
      },
      {
        path: 'kits',
        loadComponent: () => import('./pages/admin/kits/kits').then(m => m.Kits)
      },
      {
        path: 'teams',
        loadComponent: () => import('./pages/admin/teams/teams').then(m => m.Teams)
      },
      {
        path: 'international-relations',
        loadComponent: () => import('./pages/admin/international-relations/internationalrelations').then(m => m.InternationalRelations)
      },
      {
        path: 'competitions',
        loadComponent: () => import('./pages/admin/competitions/competitions').then(m => m.Competitions)
      },
      {
        path: 'activity-logs',
        loadComponent: () => import('./pages/admin/activity-logs/activity-logs').then(m => m.ActivityLogs)
      },
      {
        path: 'candidates',
        loadComponent: () => import('./pages/admin/candidates/candidates').then(m => m.Candidates)
      },
      {
        path: 'orders',
        loadComponent: () => import('./pages/admin/orders/orders').then(m => m.AdminOrders)
      },
      {
        path: 'sponsorships',
        loadComponent: () => import('./pages/admin/sponsorships/sponsorships').then(m => m.Sponsorships)
      }
    ]
  },
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Home, pathMatch: 'full' },
      {
        path: 'login',
        loadComponent: () => import('./pages/login/login').then(m => m.UserLogin)
      },
      {
        path: 'tracking',
        loadComponent: () => import('./pages/tracking/tracking').then(m => m.Tracking)
      },
      {
        path: 'departments/sportswear-equipment',
        loadComponent: () => import('./pages/departments/sportswear-equipment/sportswear-equipment').then(m => m.SportswearEquipment)
      },
      {
        path: 'departments/friendly-games-events-competitions',
        loadComponent: () => import('./pages/departments/friendly-games-events-competitions/friendly-games-events-competitions').then(m => m.FriendlyGamesEventsCompetitions)
      },
      {
        path: 'departments/international-relations',
        loadComponent: () => import('./pages/departments/international-relations/international-relations').then(m => m.InternationalRelations)
      },
      {
        path: 'departments/commercial-sponsorship',
        loadComponent: () => import('./pages/departments/commercial-sponsorship/commercial-sponsorship').then(m => m.CommercialSponsorship)
      },
      {
        path: 'departments/club-services',
        loadComponent: () => import('./pages/departments/club-services/club-services').then(m => m.ClubServices)
      },
      {
        path: 'departments/football-management',
        loadComponent: () => import('./pages/departments/department-focus/department-focus').then(m => m.DepartmentFocus),
        data: { type: 'management' }
      },
      {
        path: 'departments/sports-technology',
        loadComponent: () => import('./pages/departments/department-focus/department-focus').then(m => m.DepartmentFocus),
        data: { type: 'technology' }
      },
      {
        path: 'departments/academy-scouting',
        loadComponent: () => import('./pages/departments/academy-scouting/academy-scouting').then(m => m.AcademyScouting)
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
