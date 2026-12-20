import { isPlatformBrowser } from '@angular/common';
import { Component, HostListener, PLATFORM_ID, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { UserAuthService } from '../../auth/user-auth.service';
import { ClientStatusNotificationService } from '../../services/client-status-notification.service';
import { CommonModule } from '@angular/common';

export type NavSection = 'home' | 'about' | 'departments' | 'contact';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css'
})
export class Navbar {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  readonly userAuth = inject(UserAuthService);
  readonly statusNotifications = inject(ClientStatusNotificationService);

  readonly menuOpen = signal(false);
  readonly isScrolled = signal(false);
  readonly activeSection = signal<NavSection>('home');

  constructor() { this.statusNotifications.start(); }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.isScrolled.set(window.scrollY > 18);
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  selectSection(section: NavSection): void {
    this.activeSection.set(section);
    this.menuOpen.set(false);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  openTrackingNotifications(): void {
    this.statusNotifications.togglePanel();
    this.router.navigate(['/tracking']);
    this.closeMenu();
  }

  logout(): void {
    this.userAuth.signOut();
    this.closeMenu();
    this.router.navigate(['/']);
  }
}
