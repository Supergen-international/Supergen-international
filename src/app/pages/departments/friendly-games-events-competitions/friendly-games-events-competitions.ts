
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

interface PublicCompetition {
  id: number;
  name: string;
  description: string;
  competitionType: string;
  location: string;
  startDate: string;
  endDate: string;
  status: 'Upcoming' | 'Ongoing' | 'Completed' | 'Cancelled' | string;
  teams: { id: number; name: string; country: string; logoPath: string | null }[];
  matchCount: number;
}

@Component({
  selector: 'app-friendly-games-events-competitions',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './friendly-games-events-competitions.html',
  styleUrl: './friendly-games-events-competitions.css'
})
export class FriendlyGamesEventsCompetitions implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  private catalogEventSource: EventSource | undefined;
  private refreshTimer: ReturnType<typeof setInterval> | undefined;

  competitions: PublicCompetition[] = [];
  competitionsLoading = true;
  competitionsError = '';

  ngOnInit(): void {
    this.loadCompetitions();
    this.catalogEventSource = new EventSource('http://localhost:5088/api/catalog/updates');
    this.catalogEventSource.addEventListener('competition-changed', () => {
      this.loadCompetitions(true);
    });
    this.refreshTimer = setInterval(() => this.loadCompetitions(true), 30000);
  }

  ngOnDestroy(): void {
    this.catalogEventSource?.close();
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  loadCompetitions(silent = false): void {
    if (!silent) this.competitionsLoading = true;

    this.http.get<PublicCompetition[]>('http://localhost:5088/api/competitions', {
      params: { _t: Date.now().toString() }
    }).subscribe({
      next: competitions => {
        this.competitions = competitions;
        this.competitionsError = '';
        this.competitionsLoading = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Public competitions could not be loaded:', error);
        if (!silent || this.competitions.length === 0) {
          this.competitionsError = 'Competitions are temporarily unavailable.';
        }
        this.competitionsLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  get liveCompetitionCount(): number {
    return this.competitions.filter(item => item.status === 'Ongoing').length;
  }

  competitionStatusClass(status: string): string {
    return status.toLowerCase();
  }

  teamPreview(teams: PublicCompetition['teams']): string {
    return teams.slice(0, 2).map(team => team.name).join(' · ');
  }

  remainingTeams(teams: PublicCompetition['teams']): number {
    return Math.max(0, teams.length - 2);
  }

}
