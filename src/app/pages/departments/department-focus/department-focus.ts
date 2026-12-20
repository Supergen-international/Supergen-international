import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-department-focus',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './department-focus.html',
  styleUrl: './department-focus.css'
})
export class DepartmentFocus {
  private readonly route = inject(ActivatedRoute);
  readonly type = this.route.snapshot.data['type'] as 'management' | 'technology';

  readonly content = this.type === 'management' ? {
    label: 'DEPARTMENT 01 · MANAGEMENT', title: 'Football Management',
    subtitle: 'Professional representation for the next stage of your career',
    intro: 'We help players, coaches and football organisations make confident decisions through trusted representation, practical advice and long-term career planning.',
    services: [
      ['Player representation', 'Personalised support across contracts, opportunities and professional relationships.'],
      ['Contract advisory', 'Clear guidance during negotiations so every decision protects your sporting and professional interests.'],
      ['Career planning', 'A structured pathway built around your ambitions, development and the right next opportunity.'],
      ['Club and coach support', 'Management solutions for clubs and technical staff who want to grow sustainably.']
    ]
  } : {
    label: 'DEPARTMENT 04 · INNOVATION', title: 'Sports Technology',
    subtitle: 'Smarter tools for better football decisions',
    intro: 'We connect football expertise with practical technology to help clubs and athletes understand performance, discover talent and improve everyday operations.',
    services: [
      ['Performance data', 'Useful reporting that turns training and match information into clear performance actions.'],
      ['Digital scouting', 'Modern workflows that help teams identify, compare and follow talent across markets.'],
      ['Match analysis', 'Video and data-led insight to support preparation, review and technical development.'],
      ['Digital operations', 'Technology guidance that makes club communication, planning and administration more efficient.']
    ]
  };
}
