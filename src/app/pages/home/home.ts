
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  inject,
  signal
} from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Footer } from '../../components/footer/footer';
import { Navbar } from '../../components/navbar/navbar';
import { UserAuthService } from '../../auth/user-auth.service';
import { ADMIN_CONTACT } from '../../config/contact';

export type CorporateAccent = 'green' | 'yellow' | 'red';

export interface Department {
  code: string;
  category: string;
  name: string;
  description: string;
  image: string;
  accent: CorporateAccent;
  focusAreas: string[];
}

export interface CorporateHighlight {
  value: string;
  label: string;
  accent: CorporateAccent;
}

export interface CorporatePillar {
  code: string;
  title: string;
  description: string;
  accent: CorporateAccent;
}

interface PublicScholarship {
  id: number;
  title: string;
  description: string;
  deadline: string | null;
}

interface PublicPartner {
  id: number;
  organizationName: string;
  country: string;
  description: string;
  partnershipType: string;
  logoPath: string | null;
  websiteUrl: string | null;
}

interface PublicSponsorship {
  id: number;
  sponsorName: string;
  sponsorshipType: string;
  description: string;
  websiteUrl: string | null;
  logoPath: string | null;
}

interface PublicCompetition {
  id: number;
  name: string;
  description: string;
  competitionType: string;
  location: string;
  startDate: string;
  endDate: string;
  status: string;
  teams: { id: number; name: string; country: string; logoPath: string | null }[];
  matchCount: number;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, Navbar, Footer],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home implements OnInit, AfterViewInit, OnDestroy {
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly userAuth = inject(UserAuthService);

  private observer: IntersectionObserver | null = null;
  private pointerStartX: number | null = null;
  private rotationTimer: ReturnType<typeof setInterval> | null = null;
  private publicContentTimer: ReturnType<typeof setInterval> | null = null;
  private competitionEventSource: EventSource | null = null;
  private rotationPaused = false;

  readonly activeDepartmentIndex = signal(0);
  readonly revealEnabled = signal(false);
  scholarships: PublicScholarship[] = [];
  partners: PublicPartner[] = [];
  sponsorships: PublicSponsorship[] = [];
  competitions: PublicCompetition[] = [];
  competitionsLoading = true;
  competitionsError = false;
  scholarshipsLoading = true;
  partnersLoading = true;
  scholarshipsError = false;
  partnersError = false;

  readonly adminContact = ADMIN_CONTACT;
  showContactModal = false;

  ngOnInit(): void {
    this.refreshPublicContent();

    // Keep an already open landing page current after an admin publishes a
    // scholarship or partner in another tab.
    if (isPlatformBrowser(this.platformId)) {
      this.publicContentTimer = setInterval(() => this.refreshPublicContent(), 10000);
      this.competitionEventSource = new EventSource('http://localhost:5088/api/catalog/updates');
      this.competitionEventSource.addEventListener('competition-changed', () => this.refreshCompetitions());
      this.competitionEventSource.addEventListener('sponsorship-changed', () => this.refreshSponsorships());
      this.competitionEventSource.addEventListener('partner-changed', () => this.refreshPartners());
    }
  }

  private refreshPublicContent(): void {
    const cacheBust = Date.now();
    this.refreshCompetitions(cacheBust);

    this.http.get<PublicScholarship[]>(`http://localhost:5088/api/scholarships?t=${cacheBust}`)
      .subscribe({
        next: scholarships => {
          this.scholarships = scholarships;
          this.scholarshipsLoading = false;
          this.scholarshipsError = false;
        },
        error: () => {
          this.scholarshipsLoading = false;
          this.scholarshipsError = true;
        }
      });

    this.refreshPartners(cacheBust);
    this.refreshSponsorships(cacheBust);
  }

  private refreshPartners(cacheBust = Date.now()): void {
    this.http.get<PublicPartner[]>(`http://localhost:5088/api/international-partners?t=${cacheBust}`)
      .subscribe({
        next: partners => {
          this.partners = partners;
          this.partnersLoading = false;
          this.partnersError = false;
        },
        error: () => {
          this.partnersLoading = false;
          this.partnersError = true;
        }
      });
  }

  private refreshSponsorships(cacheBust = Date.now()): void {
    this.http.get<PublicSponsorship[]>(`http://localhost:5088/api/sponsorships?t=${cacheBust}`)
      .subscribe({ next: sponsorships => this.sponsorships = sponsorships,
        error: error => console.error('Public sponsorships could not be loaded:', error) });
  }

  private refreshCompetitions(cacheBust = Date.now()): void {
    this.http.get<PublicCompetition[]>(`http://localhost:5088/api/competitions?t=${cacheBust}`)
      .subscribe({
        next: competitions => {
          this.competitions = competitions;
          this.competitionsLoading = false;
          this.competitionsError = false;
        },
        error: error => {
          console.error('Public competitions could not be loaded:', error);
          this.competitionsLoading = false;
          this.competitionsError = this.competitions.length === 0;
        }
      });
  }

  applyForScholarship(id: number): void {
    if (!this.userAuth.requireSignIn('/departments/academy-scouting?scholarshipId=' + id)) return;
    this.router.navigate(['/departments/academy-scouting'], {
      queryParams: { scholarshipId: id }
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

  readonly highlights: CorporateHighlight[] = [
    { value: '08', label: 'Specialised Departments', accent: 'green' },
    { value: '360°', label: 'Integrated Sports Model', accent: 'yellow' },
    { value: 'Global', label: 'Africa & World Reach', accent: 'red' },
    { value: '100%', label: 'Performance & Integrity', accent: 'green' }
  ];

  readonly pillars: CorporatePillar[] = [
    {
      code: '01',
      title: 'Talent & Career Pathways',
      description: 'Structured scouting, academy development and trusted player representation.',
      accent: 'green'
    },
    {
      code: '02',
      title: 'Club & Commercial Growth',
      description: 'Operational advisory, sponsorship packaging and international partnerships.',
      accent: 'yellow'
    },
    {
      code: '03',
      title: 'Technology & Sportswear',
      description: 'Modern sports tech solutions paired with match-grade equipment and kits.',
      accent: 'red'
    },
    {
      code: '04',
      title: 'Events & Competitions',
      description: 'Professionally delivered friendly matches, tournaments and showcase tours.',
      accent: 'green'
    }
  ];

  readonly departments: Department[] = [
    {
      code: '01',
      category: 'MANAGEMENT',
      name: 'Football Management',
      description: 'Professional football management, representation and career development.',
      image: '',
      accent: 'green',
      focusAreas: ['Player representation', 'Contract advisory', 'Career planning']
    },
    {
      code: '02',
      category: 'TALENT',
      name: 'Academy & Scouting',
      description: 'Discovering, developing and connecting emerging football talent.',
      image: '',
      accent: 'yellow',
      focusAreas: ['Talent identification', 'Youth pathways', 'Assessment trials']
    },
    {
      code: '03',
      category: 'CLUB OPS',
      name: 'Club Services',
      description: 'Supporting football clubs with professional services and development solutions.',
      image: '',
      accent: 'red',
      focusAreas: ['Club operations', 'Technical support', 'Strategic growth']
    },
    {
      code: '04',
      category: 'INNOVATION',
      name: 'Sports Technology',
      description: 'Using technology and innovation to improve sports operations.',
      image: '',
      accent: 'green',
      focusAreas: ['Performance data', 'Digital scouting', 'Match analysis']
    },
    {
      code: '05',
      category: 'APPAREL',
      name: 'Sportswear & Equipment',
      description: 'Providing quality sportswear and equipment for athletes and clubs.',
      image: '/images/sportswear/team-kits.jfif',
      accent: 'yellow',
      focusAreas: ['Team kits', 'Training gear', 'Match equipment']
    },
    {
      code: '06',
      category: 'COMMERCIAL',
      name: 'Commercial & Sponsorship',
      description: 'Building commercial partnerships and sponsorship opportunities.',
      image: '',
      accent: 'red',
      focusAreas: ['Brand partnerships', 'Rights activation', 'Commercial strategy']
    },
    {
      code: '07',
      category: 'GLOBAL',
      name: 'International Relations',
      description: 'Building international connections and partnerships across football.',
      image: '/images/international-relations.png',
      accent: 'green',
      focusAreas: ['Cross-border ties', 'Club exchanges', 'Global network']
    },
    {
      code: '08',
      category: 'EVENTS',
      name: 'Friendly Games, Events & Competitions',
      description: 'Organising football matches, sporting events and competitions.',
      image: '',
      accent: 'yellow',
      focusAreas: ['Friendly tours', 'Tournaments', 'Event delivery']
    }
  ];

  private readonly brokenImages = signal<ReadonlySet<string>>(new Set());

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.startDepartmentRotation();

    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    const targets = this.hostRef.nativeElement.querySelectorAll('.reveal');

    if (!targets.length) {
      return;
    }

    this.revealEnabled.set(true);

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            this.observer?.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -30px 0px'
      }
    );

    targets.forEach((element: Element) => {
      this.observer?.observe(element);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();

    if (this.rotationTimer !== null) {
      clearInterval(this.rotationTimer);
      this.rotationTimer = null;
    }

    if (this.publicContentTimer !== null) {
      clearInterval(this.publicContentTimer);
      this.publicContentTimer = null;
    }

    this.competitionEventSource?.close();
    this.competitionEventSource = null;
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showContactModal) {
      this.closeContactModal();
    }
  }

  openContactModal(): void {
    this.showContactModal = true;
  }

  closeContactModal(): void {
    this.showContactModal = false;
  }

  private startDepartmentRotation(): void {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    this.rotationTimer = setInterval(() => {
      if (!this.rotationPaused) {
        this.nextDepartment();
      }
    }, 5000);
  }

  pauseDepartmentRotation(): void {
    this.rotationPaused = true;
  }

  resumeDepartmentRotation(): void {
    this.rotationPaused = false;
  }

  previousDepartment(): void {
    this.activeDepartmentIndex.update((current) =>
      (current - 1 + this.departments.length) % this.departments.length
    );
  }

  nextDepartment(): void {
    this.activeDepartmentIndex.update((current) =>
      (current + 1) % this.departments.length
    );
  }

  selectDepartment(index: number): void {
    if (index < 0 || index >= this.departments.length) {
      return;
    }

    this.activeDepartmentIndex.set(index);
  }

  isPrevious(index: number): boolean {
    return index ===
      (this.activeDepartmentIndex() - 1 + this.departments.length) %
      this.departments.length;
  }

  isNext(index: number): boolean {
    return index ===
      (this.activeDepartmentIndex() + 1) % this.departments.length;
  }

  isVisible(index: number): boolean {
    return (
      index === this.activeDepartmentIndex() ||
      this.isPrevious(index) ||
      this.isNext(index)
    );
  }

  onStagePointerDown(event: PointerEvent): void {
    const target = event.target as HTMLElement;

    if (target.closest('button, a')) {
      return;
    }

    this.pointerStartX = event.clientX;
  }

  onStagePointerUp(event: PointerEvent): void {
    if (this.pointerStartX === null) {
      return;
    }

    const difference = event.clientX - this.pointerStartX;
    this.pointerStartX = null;

    if (Math.abs(difference) < 45) {
      return;
    }

    if (difference < 0) {
      this.nextDepartment();
    } else {
      this.previousDepartment();
    }
  }

  onStagePointerCancel(): void {
    this.pointerStartX = null;
  }

  onImageError(departmentName: string): void {
    this.brokenImages.update((current) => {
      const next = new Set(current);
      next.add(departmentName);
      return next;
    });
  }

  hasImageError(departmentName: string): boolean {
    return this.brokenImages().has(departmentName);
  }

  openDepartment(department: Department): void {
    const routes: Record<string, string> = {
      'Football Management': '/departments/football-management',
      'Sports Technology': '/departments/sports-technology',
      'Sportswear & Equipment': '/departments/sportswear-equipment',
      'Friendly Games, Events & Competitions':
        '/departments/friendly-games-events-competitions',
      'International Relations': '/departments/international-relations',
      'Commercial & Sponsorship': '/departments/commercial-sponsorship',
      'Club Services': '/departments/club-services',
      'Academy & Scouting': '/departments/academy-scouting'
    };

    const route = routes[department.name];

    if (route) {
      this.router.navigateByUrl(route);
    } else {
      console.log('Department page is not available yet:', department.name);
    }
  }
}
