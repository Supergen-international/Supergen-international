import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

interface PublicSponsorship {
  id: number; sponsorName: string; sponsorshipType: string; description: string;
  websiteUrl: string | null; logoPath: string | null;
}

@Component({
  selector: 'app-commercial-sponsorship', standalone: true,
  imports: [CommonModule, RouterLink], templateUrl: './commercial-sponsorship.html',
  styleUrl: './commercial-sponsorship.css'
})
export class CommercialSponsorship implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  private eventSource?: EventSource;
  private timer?: ReturnType<typeof setInterval>;
  sponsorships: PublicSponsorship[] = [];

  ngOnInit(): void {
    this.loadSponsorships();
    this.eventSource = new EventSource('http://localhost:5088/api/catalog/updates');
    this.eventSource.addEventListener('sponsorship-changed', () => this.loadSponsorships());
    this.timer = setInterval(() => this.loadSponsorships(), 3000);
  }

  ngOnDestroy(): void {
    this.eventSource?.close();
    if (this.timer) clearInterval(this.timer);
  }

  private loadSponsorships(): void {
    this.http.get<PublicSponsorship[]>('http://localhost:5088/api/sponsorships', {
      params: { _t: Date.now().toString() }
    }).subscribe({
      next: items => { this.sponsorships = items; this.cdr.markForCheck(); },
      error: error => console.error('Public sponsorships could not be loaded:', error)
    });
  }
}
