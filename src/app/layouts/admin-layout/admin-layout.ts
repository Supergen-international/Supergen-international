
import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { switchMap } from 'rxjs';
import { AdminNotificationService } from '../../services/admin-notification.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout implements OnInit, OnDestroy {
constructor(
  private router: Router,
  private http: HttpClient,
  public notifications: AdminNotificationService
) {}

ngOnInit(): void { this.notifications.start(); }
ngOnDestroy(): void { this.notifications.stop(); }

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
