import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ChangeDetectorRef, Component, inject } from '@angular/core';

interface Sponsorship {
  id: number; sponsorName: string; sponsorshipType: string; description: string;
  websiteUrl: string | null; isPublished: boolean; createdAt: string;
}

@Component({ selector: 'app-sponsorships', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './sponsorships.html', styleUrl: './sponsorships.css' })
export class Sponsorships {
  private readonly http = inject(HttpClient);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly api = 'http://localhost:5088/api/admin/sponsorships';
  items: Sponsorship[] = [];
  loading = true; saving = false; error = ''; success = '';
  editingId: number | null = null; showForm = false;
  form = { sponsorName: '', sponsorshipType: '', description: '', websiteUrl: '', isPublished: true };

  constructor() { this.load(); }

  load(): void {
    this.http.get<Sponsorship[]>(this.api, { params: { _t: Date.now().toString() } }).subscribe({
      next: items => { this.items = items; this.loading = false; this.cdr.markForCheck(); },
      error: e => { console.error(e); this.error = 'Sponsorships could not be loaded.'; this.loading = false; this.cdr.markForCheck(); }
    });
  }

  create(): void {
    this.editingId = null;
    this.form = { sponsorName: '', sponsorshipType: '', description: '', websiteUrl: '', isPublished: true };
    this.error = ''; this.success = ''; this.showForm = true;
  }

  edit(item: Sponsorship): void {
    this.editingId = item.id;
    this.form = { sponsorName: item.sponsorName, sponsorshipType: item.sponsorshipType,
      description: item.description, websiteUrl: item.websiteUrl || '', isPublished: item.isPublished };
    this.error = ''; this.success = ''; this.showForm = true;
  }

  cancel(): void { this.showForm = false; this.editingId = null; }

  private validationMessage(error: any): string {
    const validationErrors = error?.error?.errors;
    if (validationErrors && typeof validationErrors === 'object') {
      const messages = Object.values(validationErrors).flatMap(value =>
        Array.isArray(value) ? value : [String(value)]
      );
      if (messages.length) return messages.join(' ');
    }
    if (typeof error?.error === 'string' && error.error.trim()) return error.error;
    return error?.error?.detail || error?.error?.title || error?.message || 'Sponsorship could not be saved.';
  }

  save(): void {
    if (!this.form.sponsorName.trim() || !this.form.sponsorshipType.trim() || !this.form.description.trim()) {
      this.error = 'Sponsor name, sponsorship type, and description are required.'; return;
    }
    const editing = this.editingId !== null;
    const id = this.editingId;
    const payload = { ...this.form, sponsorName: this.form.sponsorName.trim(),
      sponsorshipType: this.form.sponsorshipType.trim(), description: this.form.description.trim(),
      websiteUrl: this.normalizedWebsite(this.form.websiteUrl) };
    this.saving = true; this.error = ''; this.success = '';
    const request = editing ? this.http.put<Sponsorship>(`${this.api}/${id}`, payload)
      : this.http.post<Sponsorship>(this.api, payload);
    request.subscribe({
      next: item => {
        this.items = editing ? this.items.map(old => old.id === item.id ? item : old) : [item, ...this.items];
        this.success = editing ? 'Sponsorship updated.' : 'Sponsorship created.';
        this.saving = false; this.showForm = false; this.editingId = null; this.cdr.markForCheck();
      },
      error: e => { console.error(e); this.error = this.validationMessage(e); this.saving = false; this.cdr.markForCheck(); }
    });
  }

  private normalizedWebsite(value: string): string | null {
    const website = value.trim();
    if (!website) return null;
    return /^https?:\/\//i.test(website) ? website : `https://${website}`;
  }

  delete(item: Sponsorship): void {
    if (!confirm(`Delete sponsorship “${item.sponsorName}”?`)) return;
    this.http.delete(`${this.api}/${item.id}`).subscribe({
      next: () => { this.items = this.items.filter(x => x.id !== item.id); this.success = 'Sponsorship deleted.'; this.cdr.markForCheck(); },
      error: e => { console.error(e); this.error = 'Sponsorship could not be deleted.'; this.cdr.markForCheck(); }
    });
  }
}
