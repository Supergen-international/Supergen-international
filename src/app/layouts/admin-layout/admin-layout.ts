import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { switchMap } from 'rxjs';
import { AdminNotificationService } from '../../services/admin-notification.service';

interface StoredAdmin {
  id?: number;
  fullName?: string;
  email?: string;
  role?: string;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout implements OnInit, OnDestroy {
  mobileMenuOpen = false;
  isDarkMode = false;
  adminName = 'Administrator';
  adminEmail = 'admin@supergen2020.com';
  adminRole = 'Admin';
  adminInitials = 'SG';

  constructor(
    private router: Router,
    private http: HttpClient,
    public notifications: AdminNotificationService
  ) {}

  ngOnInit(): void {
    this.notifications.start();
    this.loadAdminProfile();
    this.loadTheme();
  }

  private loadTheme(): void {
    try {
      this.isDarkMode = localStorage.getItem('adminTheme') === 'dark';
    } catch {
      this.isDarkMode = false;
    }
  }

  toggleTheme(): void {
    this.isDarkMode = !this.isDarkMode;
    try {
      localStorage.setItem('adminTheme', this.isDarkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors.
    }
  }

  ngOnDestroy(): void {
    this.notifications.stop();
  }

  private loadAdminProfile(): void {
    try {
      const raw = localStorage.getItem('admin');
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredAdmin;
      if (parsed.fullName?.trim()) {
        this.adminName = parsed.fullName.trim();
        const parts = this.adminName.split(/\s+/).filter(Boolean);
        this.adminInitials = parts.length >= 2
          ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
          : this.adminName.slice(0, 2).toUpperCase();
      }
      if (parsed.email?.trim()) {
        this.adminEmail = parsed.email.trim();
      }
      if (parsed.role?.trim()) {
        this.adminRole = parsed.role.trim();
      }
    } catch {
      // Keep safe defaults if localStorage cannot be parsed.
    }
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }

  logout(): void {
    this.http.get<{ token: string }>('http://localhost:5088/api/admin/csrf')
      .pipe(
        switchMap(({ token }) => {
          sessionStorage.setItem('csrfToken', token);
          return this.http.post('http://localhost:5088/api/admin/logout', {});
        })
      )
      .subscribe({
        next: () => {
          localStorage.removeItem('admin');
          sessionStorage.removeItem('csrfToken');
          this.router.navigate(['/admin/login']);
        },
        error: (error) => {
          console.error('Logout failed:', error);
          alert('Unable to log out. Please try again.');
        }
      });
  }
}
