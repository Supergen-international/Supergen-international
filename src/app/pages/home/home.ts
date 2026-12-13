
import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  inject,
  signal
} from '@angular/core';
import { Router } from '@angular/router';
import { Footer } from '../../components/footer/footer';
import { Navbar } from '../../components/navbar/navbar';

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

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [Navbar, Footer],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home implements AfterViewInit, OnDestroy {
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);

  private observer: IntersectionObserver | null = null;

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
      image: 'assets/images/football-management.jpg',
      accent: 'green',
      focusAreas: ['Player representation', 'Contract advisory', 'Career planning']
    },
    {
      code: '02',
      category: 'TALENT',
      name: 'Academy & Scouting',
      description: 'Discovering, developing and connecting emerging football talent.',
      image: 'assets/images/academy-scouting.jpg',
      accent: 'yellow',
      focusAreas: ['Talent identification', 'Youth pathways', 'Assessment trials']
    },
    {
      code: '03',
      category: 'CLUB OPS',
      name: 'Club Services',
      description: 'Supporting football clubs with professional services and development solutions.',
      image: 'assets/images/club-services.jpg',
      accent: 'red',
      focusAreas: ['Club operations', 'Technical support', 'Strategic growth']
    },
    {
      code: '04',
      category: 'INNOVATION',
      name: 'Sports Technology',
      description: 'Using technology and innovation to improve sports operations.',
      image: 'assets/images/sports-technology.jpg',
      accent: 'green',
      focusAreas: ['Performance data', 'Digital scouting', 'Match analysis']
    },
    {
      code: '05',
      category: 'APPAREL',
      name: 'Sportswear & Equipment',
      description: 'Providing quality sportswear and equipment for athletes and clubs.',
      image: 'assets/images/sportswear.jpg',
      accent: 'yellow',
      focusAreas: ['Team kits', 'Training gear', 'Match equipment']
    },
    {
      code: '06',
      category: 'COMMERCIAL',
      name: 'Commercial & Sponsorship',
      description: 'Building commercial partnerships and sponsorship opportunities.',
      image: 'assets/images/commercial-sponsorship.jpg',
      accent: 'red',
      focusAreas: ['Brand partnerships', 'Rights activation', 'Commercial strategy']
    },
    {
      code: '07',
      category: 'GLOBAL',
      name: 'International Relations',
      description: 'Building international connections and partnerships across football.',
      image: 'assets/images/international-relations.jpg',
      accent: 'green',
      focusAreas: ['Cross-border ties', 'Club exchanges', 'Global network']
    },
    {
      code: '08',
      category: 'EVENTS',
      name: 'Friendly Games, Events & Competitions',
      description: 'Organising football matches, sporting events and competitions.',
      image: 'assets/images/events-competitions.jpg',
      accent: 'yellow',
      focusAreas: ['Friendly tours', 'Tournaments', 'Event delivery']
    }
  ];

  private readonly brokenImages = signal<ReadonlySet<string>>(new Set());

  readonly revealEnabled = signal(false);

  ngAfterViewInit(): void {
    if (
      !isPlatformBrowser(this.platformId) ||
      typeof IntersectionObserver === 'undefined'
    ) {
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
  console.log('Department clicked:', department.name);

  if (department.name === 'Sportswear & Equipment') {
    this.router.navigateByUrl('/departments/sportswear-equipment');
    return;
  }

  if (department.name === 'Friendly Games, Events & Competitions') {
    this.router.navigateByUrl('/departments/friendly-games-events-competitions');
    return;
  }

  if (department.name === 'International Relations') {
    this.router.navigateByUrl('/departments/international-relations');
    return;
  }

  if (department.name === 'Commercial & Sponsorship') {
    this.router.navigateByUrl('/departments/commercial-sponsorship');
    return;
  }

  if (department.name === 'Club Services') {
    this.router.navigateByUrl('/departments/club-services');
    return;
  }

  if (department.name === 'Academy & Scouting') {
    this.router.navigateByUrl('/departments/academy-scouting');
    return;
  }
}



}
