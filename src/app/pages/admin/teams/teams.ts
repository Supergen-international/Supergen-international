
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { finalize, timeout } from 'rxjs';

interface Team {
  id: number;
  name: string;
  country: string;
  description: string | null;
  logoPath: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string | null;
  competitionCount: number;
}

interface TeamRequest {
  name: string;
  country: string;
  description: string;
  isActive: boolean;
}

@Component({
  selector: 'app-teams',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './teams.html',
  styleUrl: './teams.css'
})
export class Teams implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  private apiUrl = 'http://localhost:5088/api/admin/teams';
  private backendUrl = 'http://localhost:5088';

  teams: Team[] = [];

  loading = false;
  saving = false;
  showForm = false;
  editingId: number | null = null;

  successMessage = '';
  errorMessage = '';

  selectedLogo: File | null = null;
  logoPreview: string | null = null;

  form = this.emptyForm();

  ngOnInit(): void {
    this.loadTeams();
  }

  private emptyForm() {
    return {
      name: '',
      country: '',
      description: '',
      isActive: true
    };
  }

  loadTeams(): void {
    this.loading = true;

    this.http.get<Team[]>(this.apiUrl, {
      withCredentials: true
    }).pipe(
      timeout({ first: 15000 }),
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: data => {
        this.teams = data;
      },
      error: error => {
        this.errorMessage = this.getError(error);
      }
    });
  }

  openCreateForm(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.selectedLogo = null;
    this.logoPreview = null;
    this.clearMessages();
    this.showForm = true;
  }

  editTeam(team: Team): void {
    this.editingId = team.id;

    this.form = {
      name: team.name,
      country: team.country,
      description: team.description || '',
      isActive: team.isActive
    };

    this.selectedLogo = null;
    this.logoPreview = team.logoPath
      ? this.backendUrl + team.logoPath
      : null;

    this.clearMessages();
    this.showForm = true;
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      this.errorMessage = 'Only JPG, PNG and WEBP images are allowed.';
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.errorMessage = 'Logo size cannot exceed 5MB.';
      input.value = '';
      return;
    }

    this.selectedLogo = file;
    this.logoPreview = URL.createObjectURL(file);
    this.errorMessage = '';
  }

  saveTeam(): void {
    if (
      !this.form.name.trim() ||
      !this.form.country.trim()
    ) {
      this.errorMessage = 'Team name and country are required.';
      return;
    }

    const payload: TeamRequest = {
      name: this.form.name.trim(),
      country: this.form.country.trim(),
      description: this.form.description.trim(),
      isActive: this.form.isActive
    };

    const id = this.editingId;

    this.saving = true;
    this.clearMessages();

    if (id !== null) {
      this.http.put(`${this.apiUrl}/${id}`, payload, {
        withCredentials: true,
        responseType: 'text' as const
      }).pipe(
        timeout({ first: 15000 }),
        finalize(() => {
          this.saving = false;
          this.cdr.detectChanges();
        })
      ).subscribe({
        next: () => {
          this.finishSave(id);
        },
        error: error => {
          this.errorMessage = this.getError(error);
        }
      });
    } else {
      this.http.post<Team>(this.apiUrl, payload, {
        withCredentials: true
      }).pipe(
        timeout({ first: 15000 }),
        finalize(() => {
          this.saving = false;
          this.cdr.detectChanges();
        })
      ).subscribe({
        next: team => {
          this.finishSave(team.id);
        },
        error: error => {
          this.errorMessage = this.getError(error);
        }
      });
    }
  }

  private finishSave(teamId: number): void {
    if (this.selectedLogo) {
      this.uploadLogo(teamId);
      return;
    }

    this.successMessage = this.editingId !== null
      ? 'Team updated successfully.'
      : 'Team created successfully.';

    this.cancelForm();
    this.loadTeams();
  }

  private uploadLogo(teamId: number): void {
    if (!this.selectedLogo) return;

    const formData = new FormData();
    formData.append('file', this.selectedLogo);

    this.saving = true;

    this.http.post(`${this.apiUrl}/${teamId}/logo`, formData, {
      withCredentials: true
    }).pipe(
      timeout({ first: 15000 }),
      finalize(() => {
        this.saving = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: () => {
        this.successMessage = 'Team saved and logo uploaded successfully.';
        this.cancelForm();
        this.loadTeams();
      },
      error: error => {
        this.errorMessage = 'Team was saved, but logo upload failed: ' +
          this.getError(error);
        this.cancelForm();
        this.loadTeams();
      }
    });
  }

  deleteTeam(id: number): void {
    const team = this.teams.find(t => t.id === id);

    if (!team) return;

    if (!confirm(
      `Delete "${team.name}"? This action cannot be undone.`
    )) {
      return;
    }

    this.clearMessages();

    this.http.delete(`${this.apiUrl}/${id}`, {
      withCredentials: true,
      responseType: 'text' as const
    }).pipe(
      timeout({ first: 15000 })
    ).subscribe({
      next: () => {
        this.teams = this.teams.filter(t => t.id !== id);
        this.successMessage = 'Team deleted successfully.';
        this.cdr.detectChanges();
      },
      error: error => {
        this.errorMessage = this.getError(error);
        this.cdr.detectChanges();
      }
    });
  }

  deleteLogo(team: Team): void {
    if (!team.logoPath) return;

    if (!confirm(`Remove the logo for "${team.name}"?`)) {
      return;
    }

    this.clearMessages();

    this.http.delete(`${this.apiUrl}/${team.id}/logo`, {
      withCredentials: true,
      responseType: 'text' as const
    }).pipe(
      timeout({ first: 15000 })
    ).subscribe({
      next: () => {
        this.successMessage = 'Team logo removed successfully.';
        this.loadTeams();
      },
      error: error => {
        this.errorMessage = this.getError(error);
        this.cdr.detectChanges();
      }
    });
  }

  getLogoUrl(path: string | null): string {
    return path ? this.backendUrl + path : '';
  }

  cancelForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.form = this.emptyForm();
    this.selectedLogo = null;
    this.logoPreview = null;
  }

  private clearMessages(): void {
    this.successMessage = '';
    this.errorMessage = '';
  }

  private getError(error: any): string {
    if (typeof error.error === 'string' && error.error) {
      return error.error;
    }

    if (error.error?.message) {
      return error.error.message;
    }

    if (error.error?.errors) {
      return Object.values(error.error.errors).flat().join(' ');
    }

    if (error.status === 0) {
      return 'Cannot connect to the backend. Check that the API is running.';
    }

    return error.error?.title || error.message || 'Something went wrong.';
  }
  get activeTeamCount(): number {
  return this.teams.filter(t => t.isActive).length;
}

get inactiveTeamCount(): number {
  return this.teams.filter(t => !t.isActive).length;
}
}
