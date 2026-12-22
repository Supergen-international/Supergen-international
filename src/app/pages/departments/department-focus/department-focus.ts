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
    subtitle: 'Comprehensive football management for professional goals',
    intro: 'SUPERGEN International provides comprehensive football management services designed to support football clubs, players, coaches, and sports organizations in achieving their professional goals. We help clients navigate the football industry through strategic player management, club representation, career development, transfer coordination, contract negotiations, and professional networking. Our approach focuses on creating opportunities, building strong football partnerships, and connecting talent with the right clubs and organizations locally and internationally.',
    commitmentTitle: 'Our commitment',
    commitment: 'We aim to create sustainable opportunities in football by providing professional management, reliable connections, and personalized support that help our clients grow and succeed in the global football industry.',
    services: [
      ['Player representation', 'Professional representation and career guidance for football players.'],
      ['Club management support', 'Strategic assistance with club operations, planning, and development.'],
      ['Transfer and recruitment services', 'Connecting players with suitable clubs and facilitating transfer opportunities.'],
      ['Contract negotiation', 'Support with player contracts, agreements, and professional arrangements.'],
      ['Career development', 'Guidance and opportunities to help players progress in their football careers.'],
      ['International networking', 'Connecting clubs, players, agents, and football organizations across borders.'],
      ['Partnership development', 'Building relationships with clubs, academies, and other football stakeholders.']
    ]
  } : {
    label: 'DEPARTMENT 04 · INNOVATION', title: 'Sports Technology',
    subtitle: 'Smarter tools for better football decisions',
    intro: 'We connect football expertise with practical technology to help clubs and athletes understand performance, discover talent and improve everyday operations.',
    commitmentTitle: 'Our commitment',
    commitment: 'We provide practical, responsible technology guidance that helps football organisations make better decisions and improve the game.',
    services: [
      ['Performance data', 'Useful reporting that turns training and match information into clear performance actions.'],
      ['Digital scouting', 'Modern workflows that help teams identify, compare and follow talent across markets.'],
      ['Match analysis', 'Video and data-led insight to support preparation, review and technical development.'],
      ['Digital operations', 'Technology guidance that makes club communication, planning and administration more efficient.']
    ]
  };
}
