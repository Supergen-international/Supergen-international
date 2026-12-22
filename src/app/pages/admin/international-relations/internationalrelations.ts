
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { finalize, timeout } from 'rxjs';

interface InternationalPartner {
  id: number;
  organizationName: string;
  country: string;
  description: string;
  partnershipType: string;
  logoPath: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string | null;
}

@Component({
  selector: 'app-international-relations',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './international-relations.html',
  styleUrl: './international-relations.css'
})
export class InternationalRelations implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  private apiUrl = 'http://localhost:5088/api/admin/international-partners';

  partners: InternationalPartner[] = [];

  loading = false;
  saving = false;

  showForm = false;
  editingId: number | null = null;

  selectedLogo: File | null = null;
  selectedLogoName = '';

  errorMessage = '';
  successMessage = '';

  form = {
    organizationName: '',
    country: '',
    description: '',
    partnershipType: '',
    websiteUrl: '',
    contactEmail: '',
    contactPhone: '',
    isPublished: false
  };

  get publishedCount(): number {
    return this.partners.filter(p => p.isPublished).length;
  }

  ngOnInit(): void {
    this.loadPartners();
  }

  loadPartners(): void {
    this.loading = true;

    this.http.get<InternationalPartner[]>(this.apiUrl, {
      withCredentials: true,
      params: { _t: Date.now().toString() }
    }).pipe(
      timeout({ first: 15000 }),
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: partners => {
        this.partners = partners;
        this.cdr.detectChanges();
      },
      error: error => {
        this.errorMessage = this.getError(error);
        this.cdr.detectChanges();
      }
    });
  }

  openCreate(): void {
    this.editingId = null;

    this.form = {
      organizationName: '',
      country: '',
      description: '',
      partnershipType: '',
      websiteUrl: '',
      contactEmail: '',
      contactPhone: '',
      isPublished: false
    };

    this.selectedLogo = null;
    this.selectedLogoName = '';
    this.showForm = true;
    this.clearMessages();
  }

  editPartner(partner: InternationalPartner): void {
    this.editingId = partner.id;

    this.form = {
      organizationName: partner.organizationName,
      country: partner.country,
      description: partner.description,
      partnershipType: partner.partnershipType,
      websiteUrl: partner.websiteUrl ?? '',
      contactEmail: partner.contactEmail ?? '',
      contactPhone: partner.contactPhone ?? '',
      isPublished: partner.isPublished
    };

    this.selectedLogo = null;
    this.selectedLogoName = '';
    this.showForm = true;
    this.clearMessages();
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      this.errorMessage = 'Only JPG, PNG and WEBP images are allowed.';
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.errorMessage = 'Logo must not exceed 5 MB.';
      input.value = '';
      return;
    }

    this.selectedLogo = file;
    this.selectedLogoName = file.name;
    this.errorMessage = '';
  }

savePartner(): void {
  if (
    !this.form.organizationName.trim() ||
    !this.form.country.trim() ||
    !this.form.description.trim() ||
    !this.form.partnershipType.trim()
  ) {
    this.errorMessage = 'Please complete all required fields.';
    return;
  }

  const rawWebsite = this.form.websiteUrl.trim();
  const normalizedWebsite = rawWebsite ? this.normalizeWebsiteUrl(rawWebsite) : null;
  if (rawWebsite && !normalizedWebsite) {
    this.errorMessage = 'Please enter a valid website URL (e.g. https://example.com).';
    return;
  }

  const payload = {
    organizationName: this.form.organizationName.trim(),
    country: this.form.country.trim(),
    description: this.form.description.trim(),
    partnershipType: this.form.partnershipType.trim(),
    websiteUrl: normalizedWebsite,
    contactEmail: this.form.contactEmail.trim() || null,
    contactPhone: this.form.contactPhone.trim() || null,
    isPublished: this.form.isPublished
  };

  const id = this.editingId;
  const isEditing = id !== null;

  this.saving = true;
  this.clearMessages();

  const request = isEditing
    ? this.http.put<InternationalPartner>(
        `${this.apiUrl}/${id}`,
        payload,
        { withCredentials: true }
      )
    : this.http.post<InternationalPartner>(
        this.apiUrl,
        payload,
        { withCredentials: true }
      );

  request.pipe(
    timeout({ first: 15000 })
  ).subscribe({
    next: partner => {
      const partnerId = id ?? partner.id;

      if (this.selectedLogo) {
        this.uploadLogoAfterSave(partnerId, isEditing);
      } else {
        this.upsertPartner(partner, isEditing);
        this.finishSave(isEditing, false);
      }
    },
    error: error => {
      this.saving = false;
      this.errorMessage = this.getError(error);
      this.cdr.detectChanges();
    }
  });
}

private uploadLogoAfterSave(
  partnerId: number,
  isEditing: boolean
): void {
  const file = this.selectedLogo;

  if (!file) {
    this.finishSave(isEditing);
    return;
  }

  const data = new FormData();
  data.append('file', file);

  this.http.post(
    `${this.apiUrl}/${partnerId}/logo`,
    data,
    { withCredentials: true }
  ).pipe(
    timeout({ first: 15000 })
  ).subscribe({
    next: () => {
      this.finishSave(isEditing);
    },
    error: error => {
      this.saving = false;
      this.cancelForm();

      this.successMessage =
        'Partner details saved, but logo upload failed.';

      this.errorMessage = this.getError(error);

      this.loadPartners();
      this.cdr.detectChanges();
    }
  });
}

private upsertPartner(partner: InternationalPartner, isEditing: boolean): void {
  const index = this.partners.findIndex(item => item.id === partner.id);
  this.partners = index >= 0
    ? this.partners.map((item, itemIndex) => itemIndex === index ? partner : item)
    : [partner, ...this.partners];
}

private finishSave(isEditing: boolean, reload = true): void {
  this.successMessage = isEditing
    ? 'International partner updated successfully.'
    : 'International partner created successfully.';

  this.saving = false;

  this.cancelForm();
  if (reload) {
    this.loadPartners();
  }

  this.cdr.detectChanges();
}

deletePartner(id: number): void {
  if (!confirm('Are you sure you want to delete this partner?')) {
    return;
  }

 this.http.delete(`${this.apiUrl}/${id}`, {
  withCredentials: true,
  responseType: 'text' as const
}).subscribe({
  next: () => {
    this.partners = this.partners.filter(partner => partner.id !== id);
    this.successMessage = 'International partner deleted successfully.';
    this.cdr.detectChanges();
  },
  error: error => {
    this.errorMessage = this.getError(error);
    this.cdr.detectChanges();
  }
});
}

  deleteLogo(partner: InternationalPartner): void {
    if (!confirm('Are you sure you want to delete this partner logo?')) {
      return;
    }

    this.http.delete(`${this.apiUrl}/${partner.id}/logo`, {
      withCredentials: true
    }).pipe(
      timeout({ first: 15000 })
    ).subscribe({
      next: () => {
        partner.logoPath = null;
        this.successMessage = 'Partner logo deleted successfully.';
        this.cdr.detectChanges();
      },
      error: error => {
        this.errorMessage = this.getError(error);
        this.cdr.detectChanges();
      }
    });
  }

  getLogoUrl(path: string | null): string {
    if (!path) return '';
    return `http://localhost:5088${path}`;
  }

  getWebsiteUrl(url: string | null): string {
    return this.normalizeWebsiteUrl(url ?? '');
  }

  getWebsiteDisplay(url: string | null): string {
    const normalized = this.normalizeWebsiteUrl(url ?? '');
    if (!normalized) return '';
    try {
      return new URL(normalized).hostname.replace(/^www\./, '');
    } catch {
      return normalized;
    }
  }

  private normalizeWebsiteUrl(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      if (!parsed.hostname || !parsed.hostname.includes('.')) return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  cancelForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.selectedLogo = null;
    this.selectedLogoName = '';
  }

  clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  private getError(error: any): string {
    if (error?.name === 'TimeoutError') {
      return 'The request timed out. Check the API connection and try again.';
    }

    if (typeof error.error === 'string') {
      return error.error;
    }

    return error.error?.message ||
      error.error?.title ||
      'Something went wrong. Please try again.';
  }
}
