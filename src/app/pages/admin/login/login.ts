
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';

interface AdminLoginResponse {
  message: string;
  admin: {
    id: number;
    fullName: string;
    email: string;
    role: string;
  };
}

interface CsrfResponse {
  token: string;
}

@Component({
  imports: [FormsModule, CommonModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  email = '';
  password = '';
  errorMessage = '';
  isLoading = false;
  showPassword = false;

  togglePassword(): void { this.showPassword = !this.showPassword; }

  unlockInput(event: FocusEvent): void {
    (event.target as HTMLInputElement).removeAttribute('readonly');
  }

  private apiUrl = 'http://localhost:5088/api/admin/login';
  private csrfUrl = 'http://localhost:5088/api/admin/csrf';

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  login(): void {
    this.errorMessage = '';
    this.isLoading = true;

    // Remove any old CSRF token.
    sessionStorage.removeItem('csrfToken');

    // Get a token for the anonymous login request.
    this.http.get<CsrfResponse>(this.csrfUrl, {
      withCredentials: true
    }).subscribe({
      next: (csrf) => {
        this.http.post<AdminLoginResponse>(
          this.apiUrl,
          {
            email: this.email,
            password: this.password
          },
          {
            withCredentials: true,
            headers: {
              'X-CSRF-TOKEN': csrf.token
            }
          }
        ).subscribe({
          next: (response) => {

            // Login succeeded. Now request a NEW authenticated CSRF token.
            this.http.get<CsrfResponse>(this.csrfUrl, {
              withCredentials: true
            }).subscribe({
              next: (authenticatedCsrf) => {
                localStorage.setItem(
                  'admin',
                  JSON.stringify(response.admin)
                );

                sessionStorage.setItem(
                  'csrfToken',
                  authenticatedCsrf.token
                );

                this.isLoading = false;
                this.router.navigate(['/admin/dashboard']);
              },
              error: () => {
                this.isLoading = false;
                this.errorMessage =
                  'Login succeeded, but secure session initialization failed. Please log in again.';
              }
            });
          },
          error: (error) => {
            this.isLoading = false;
            this.errorMessage =
              error.error?.message || 'Unable to log in. Please try again.';
          }
        });
      },
      error: () => {
        this.isLoading = false;
        this.errorMessage =
          'Unable to initialize secure login. Please try again.';
      }
    });
  }
}
