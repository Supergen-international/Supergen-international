
import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { switchMap } from 'rxjs';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout {
constructor(
  private router: Router,
  private http: HttpClient
) {}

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
