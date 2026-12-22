
import { Routes } from '@angular/router';

import { Home } from './pages/home/home';
import { AcademyScouting } from './pages/departments/academy-scouting/academy-scouting';
import { SportswearEquipment } from './pages/departments/sportswear-equipment/sportswear-equipment';
import { FriendlyGamesEventsCompetitions } from './pages/departments/friendly-games-events-competitions/friendly-games-events-competitions';
import { InternationalRelations } from './pages/departments/international-relations/international-relations';
import { CommercialSponsorship } from './pages/departments/commercial-sponsorship/commercial-sponsorship';
import { ClubServices } from './pages/departments/club-services/club-services';
import { DepartmentFocus } from './pages/departments/department-focus/department-focus';

import { adminAuthGuard } from './auth/admin-auth-guard';
import { Applications } from './pages/admin/applications/applications';
import { Login } from './pages/admin/login/login';
import { Dashboard } from './pages/admin/dashboard/dashboard';
import { AdminLayout } from './layouts/admin-layout/admin-layout';
import { Scholarships } from './pages/admin/scholarships/scholarships';
import { Kits } from './pages/admin/kits/kits';
import { Competitions } from './pages/admin/competitions/competitions';
import { InternationalRelations as AdminInternationalRelations } from './pages/admin/international-relations/internationalrelations';
import { Teams } from './pages/admin/teams/teams';
import { ActivityLogs } from './pages/admin/activity-logs/activity-logs';
import { Candidates } from './pages/admin/candidates/candidates';
import { AdminOrders } from './pages/admin/orders/orders';
import { Sponsorships } from './pages/admin/sponsorships/sponsorships';
import { UserLogin } from './pages/login/login';
import { Tracking } from './pages/tracking/tracking';
import { PublicLayout } from './layouts/public-layout/public-layout';

export const routes: Routes = [
  {
    path: 'admin/login',
    component: Login
  },
  {
    path: 'admin',
    canActivate: [adminAuthGuard],
    component: AdminLayout,
    children: [
      {
        path: 'dashboard',
        component: Dashboard
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: 'scholarships',
        component: Scholarships
      },
      {
        path: 'applications',
        component: Applications
      },
      {
        path: 'kits',
        component: Kits
      },
      {
        path: 'teams',
        component: Teams
      },
      {
        path: 'international-relations',
        component: AdminInternationalRelations
      },
      {
        path: 'competitions',
        component: Competitions
      },
      {
        path: 'activity-logs',
        component: ActivityLogs
      },
      { path: 'candidates', component: Candidates },
      { path: 'orders', component: AdminOrders },
      { path: 'sponsorships', component: Sponsorships },
    ]
  },
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Home, pathMatch: 'full' },
      { path: 'login', component: UserLogin },
      { path: 'tracking', component: Tracking },
      { path: 'departments/sportswear-equipment', component: SportswearEquipment },
      { path: 'departments/friendly-games-events-competitions', component: FriendlyGamesEventsCompetitions },
      { path: 'departments/international-relations', component: InternationalRelations },
      { path: 'departments/commercial-sponsorship', component: CommercialSponsorship },
      { path: 'departments/club-services', component: ClubServices },
      {
        path: 'departments/football-management',
        component: DepartmentFocus,
        data: { type: 'management' }
      },
      {
        path: 'departments/sports-technology',
        component: DepartmentFocus,
        data: { type: 'technology' }
      },
      { path: 'departments/academy-scouting', component: AcademyScouting }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
