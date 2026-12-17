
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { finalize, switchMap, timeout } from 'rxjs';

interface CompetitionTeam {
  id: number;
  name: string;
  country: string;
}

interface Competition {
  id: number;
  name: string;
  description: string;
  competitionType: string;
  location: string;
  startDate: string;
  endDate: string;
  status: string;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string | null;
  teamIds: number[];
  teams: CompetitionTeam[];
  teamCount: number;
  matchCount: number;
}

interface Team {
  id: number;
  name: string;
  country: string;
  isActive: boolean;
}

interface CompetitionRequest {
  name: string;
  description: string;
  competitionType: string;
  location: string;
  startDate: string;
  endDate: string;
  status: string;
  isPublished: boolean;
  teamIds: number[];
}

@Component({
  selector: 'app-competitions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './competitions.html',
  styleUrl: './competitions.css'
})
export class Competitions implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  private apiUrl = 'http://localhost:5088/api/admin/competitions';
  private teamsApiUrl = 'http://localhost:5088/api/admin/teams';

  competitions: Competition[] = [];
  teams: Team[] = [];
  teamLoading = false;
  selectedTeamIds: number[] = [];

  loading = false;
  saving = false;
  showForm = false;
  editingId: number | null = null;

  successMessage = '';
  errorMessage = '';

  form = this.emptyForm();

  ngOnInit(): void {
    this.loadCompetitions();
    this.loadTeams();
  }

  private emptyForm() {
    return {
      name: '',
      description: '',
      competitionType: '',
      location: '',
      startDate: '',
      endDate: '',
      status: 'Upcoming',
      isPublished: false
    };
  }

  loadCompetitions(): void {
    this.loading = true;
    this.getCompetitions().pipe(
      timeout({ first: 15000 }),
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: data => {
        this.competitions = data;
      },
      error: error => {
        this.errorMessage = this.getError(error);
      }
    });
  }

  private getCompetitions() {
    return this.http.get<Competition[]>(this.apiUrl, {
      withCredentials: true
    });
  }

  loadTeams(): void {
    this.teamLoading = true;
    this.http.get<Team[]>(this.teamsApiUrl, {
      withCredentials: true
    }).pipe(
      timeout({ first: 15000 }),
      finalize(() => {
        this.teamLoading = false;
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

  get selectableTeams(): Team[] {
    return this.teams.filter(team =>
      team.isActive || this.selectedTeamIds.includes(team.id)
    );
  }

  toggleTeam(teamId: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedTeamIds = checked
      ? [...new Set([...this.selectedTeamIds, teamId])]
      : this.selectedTeamIds.filter(id => id !== teamId);
  }

  openCreateForm(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.selectedTeamIds = [];
    this.clearMessages();
    this.showForm = true;
  }

  editCompetition(competition: Competition): void {
    this.editingId = competition.id;

    this.form = {
      name: competition.name,
      description: competition.description,
      competitionType: competition.competitionType,
      location: competition.location,
      startDate: this.toLocalDateTime(competition.startDate),
      endDate: this.toLocalDateTime(competition.endDate),
      status: competition.status,
      isPublished: competition.isPublished
    };
    this.selectedTeamIds = [...(competition.teamIds ?? [])];

    this.clearMessages();
    this.showForm = true;
  }

  saveCompetition(): void {
    if (
      !this.form.name.trim() ||
      !this.form.description.trim() ||
      !this.form.competitionType.trim() ||
      !this.form.location.trim() ||
      !this.form.startDate ||
      !this.form.endDate
    ) {
      this.errorMessage = 'Please complete all required fields.';
      return;
    }

    const start = new Date(this.form.startDate);
    const end = new Date(this.form.endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      this.errorMessage = 'Please enter valid competition dates.';
      return;
    }

    if (end <= start) {
      this.errorMessage = 'End date must be after start date.';
      return;
    }

    const payload: CompetitionRequest = {
      name: this.form.name.trim(),
      description: this.form.description.trim(),
      competitionType: this.form.competitionType.trim(),
      location: this.form.location.trim(),
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      status: this.form.status,
      isPublished: this.form.isPublished,
      teamIds: [...this.selectedTeamIds]
    };

    const id = this.editingId;
    const isEditing = id !== null;

    this.saving = true;
    this.clearMessages();

    const request = isEditing
      ? this.http.put(`${this.apiUrl}/${id}`, payload, {
          withCredentials: true,
          responseType: 'text' as const
        })
      : this.http.post(this.apiUrl, payload, {
          withCredentials: true
        });

    request.pipe(
      switchMap(() => {
        this.loading = true;
        return this.getCompetitions().pipe(timeout({ first: 15000 }));
      }),
      timeout({ first: 15000 }),
      finalize(() => {
        this.saving = false;
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: data => {
        this.competitions = data;
        this.successMessage = isEditing
          ? 'Competition updated successfully.'
          : 'Competition created successfully.';

        this.cancelForm();
      },
      error: error => {
        this.errorMessage = this.getError(error);
      }
    });
  }

  deleteCompetition(id: number): void {
    const competition = this.competitions.find(c => c.id === id);

    if (!competition) return;

    if (!confirm(`Delete "${competition.name}"? This action cannot be undone.`)) {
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
        this.competitions = this.competitions.filter(c => c.id !== id);
        this.successMessage = 'Competition deleted successfully.';
        this.cdr.detectChanges();
      },
      error: error => {
        this.errorMessage = this.getError(error);
        this.cdr.detectChanges();
      }
    });
  }

  cancelForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.form = this.emptyForm();
    this.selectedTeamIds = [];
  }

  private toLocalDateTime(value: string): string {
    const date = new Date(value);

    if (isNaN(date.getTime())) return '';

    const local = new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 16);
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
}
