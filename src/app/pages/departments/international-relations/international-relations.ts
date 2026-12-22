import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

interface PublicPartner {
  id: number;
  organizationName: string;
  country: string;
  description: string;
  partnershipType: string;
  logoPath: string | null;
  websiteUrl: string | null;
}

@Component({
  selector: 'app-international-relations',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './international-relations.html',
  styleUrl: './international-relations.css'
})
export class InternationalRelations implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  private eventSource?: EventSource;
  private refreshTimer?: ReturnType<typeof setInterval>;

  partners: PublicPartner[] = [];
  partnersLoading = true;
  partnersError = false;

  ngOnInit(): void {
    this.loadPartners();
    this.eventSource = new EventSource('http://localhost:5088/api/catalog/updates');
    this.eventSource.addEventListener('partner-changed', () => this.loadPartners(true));
    this.refreshTimer = setInterval(() => this.loadPartners(true), 3000);
  }

  ngOnDestroy(): void {
    this.eventSource?.close();
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  private loadPartners(silent = false): void {
    if (!silent) this.partnersLoading = true;
    this.http.get<PublicPartner[]>('http://localhost:5088/api/international-partners', {
      params: { _t: Date.now().toString() }
    }).subscribe({
      next: partners => {
        this.partners = partners;
        this.partnersLoading = false;
        this.partnersError = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Public international partners could not be loaded:', error);
        this.partnersLoading = false;
        if (!silent || this.partners.length === 0) this.partnersError = true;
        this.cdr.markForCheck();
      }
    });
  }

  partnerLogoUrl(path: string | null): string {
    return path ? `http://localhost:5088${path}` : '';
  }

  partnerWebsiteUrl(url: string | null): string {
    const trimmed = (url ?? '').trim();
    if (!trimmed) return '';
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
    } catch {
      return '';
    }
  }
}
