
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';

interface AdminLoginResponse {
  message: string;
  admin: {
    id: number;
    fullName: string;
    email: string;
  };
}

interface CsrfResponse {
  token: string;
}

@Component({
  imports: [FormsModule, CommonModule],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  email = '';
  password = '';
  errorMessage = '';
  isLoading = false;

  private apiUrl = 'http://localhost:5088/api/admin/login';
  private csrfUrl = 'http://localhost:5088/api/admin/csrf';

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  login(): void {
    this.errorMessage = '';
    this.isLoading = true;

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
            localStorage.setItem('admin', JSON.stringify(response.admin));
            sessionStorage.setItem('csrfToken', csrf.token);

            this.isLoading = false;
            this.router.navigate(['/admin/dashboard']);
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
