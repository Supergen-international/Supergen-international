
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  OnDestroy,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';

import {
  ScholarshipService,
  Scholarship,
  Application,
  ScholarshipRequest
} from './scholarship.service';

@Component({
  selector: 'app-scholarships',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './scholarships.html',
  styleUrl: './scholarships.css'
})
export class Scholarships implements OnInit,OnDestroy {

  private scholarshipService = inject(ScholarshipService);
  private changeDetectorRef = inject(ChangeDetectorRef);

  private sanitizer = inject(DomSanitizer);

selectedVideoApplication: Application | null = null;
videoPlaybackUrl: SafeUrl | null = null;
private videoObjectUrl: string | null = null;
private refreshTimer: ReturnType<typeof setInterval> | undefined;

videoLoading = false;
watchVideo(application: Application): void {
  if (!application.video) return;

  this.closeVideo();

  this.selectedVideoApplication = application;
  this.videoLoading = true;
  this.errorMessage = '';

  this.scholarshipService
    .getVideoStream(application.video.id)
    .subscribe({
      next: (blob) => {
        this.videoObjectUrl = URL.createObjectURL(blob);

        this.videoPlaybackUrl =
          this.sanitizer.bypassSecurityTrustUrl(
            this.videoObjectUrl
          );

        this.videoLoading = false;
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        console.error('Video loading failed:', error);

        this.errorMessage =
          'Unable to load candidate video. Please try again.';

        this.videoLoading = false;
        this.changeDetectorRef.markForCheck();
      }
    });
}

closeVideo(): void {
  if (this.videoObjectUrl) {
    URL.revokeObjectURL(this.videoObjectUrl);
    this.videoObjectUrl = null;
  }

  this.videoPlaybackUrl = null;
  this.selectedVideoApplication = null;
  this.videoLoading = false;
}

ngOnDestroy(): void {
  if (this.refreshTimer) {
    clearInterval(this.refreshTimer);
    this.refreshTimer = undefined;
  }
  this.closeVideo();
}

  scholarships: Scholarship[] = [];
  applications: Application[] = [];

  loading = false;
  saving = false;
  errorMessage = '';
  successMessage = '';

  showForm = false;
  editingId: number | null = null;

  form = {
    title: '',
    description: '',
    deadline: '',
    isOpen: true
  };

  selectedApplication: Application | null = null;
  applicationNotes = '';
  applicationAction: 'approve' | 'reject' | null = null;
  processingApplication = false;

  documentDownloadUrl(applicationId: number, documentId: number): string {
    return `http://localhost:5088/api/admin/applications/${applicationId}/documents/${documentId}/download`;
  }

  videoStreamUrl(videoId: number): string {
    return `http://localhost:5088/api/admin/videos/${videoId}/stream`;
  }

  ngOnInit(): void {
    this.loadData();
    this.refreshTimer = setInterval(() => this.loadData(true), 5000);
  }

  loadData(silent = false): void {
    if (!silent) {
      this.loading = true;
      this.errorMessage = '';
    }

    this.scholarshipService.getScholarships().subscribe({
      next: (data) => {
        this.scholarships = data;
        this.loading = false;
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        console.error('Scholarship loading failed:', error);
        this.errorMessage = this.getError(error);
        this.loading = false;
        this.changeDetectorRef.markForCheck();
      }
    });

    this.scholarshipService.getApplications().subscribe({
      next: (data) => {
        this.applications = data;
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        console.error('Application loading failed:', error);
        this.errorMessage = this.getError(error);
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  openCreateForm(): void {
    this.resetForm();
    this.editingId = null;
    this.showForm = true;
    this.clearMessages();
  }

  editScholarship(scholarship: Scholarship): void {
    this.editingId = scholarship.id;

    this.form = {
      title: scholarship.title,
      description: scholarship.description,
      deadline: this.toLocalDateTime(scholarship.deadline),
      isOpen: scholarship.isOpen
    };

    this.showForm = true;
    this.clearMessages();
  }

  saveScholarship(): void {
  if (!this.form.title.trim() || !this.form.description.trim()) {
    this.errorMessage = 'Title and description are required.';
    return;
  }

  const request: ScholarshipRequest = {
    title: this.form.title.trim(),
    description: this.form.description.trim(),
    isOpen: this.form.isOpen,
    deadline: this.form.deadline
      ? new Date(this.form.deadline).toISOString()
      : null
  };

  this.saving = true;
  this.clearMessages();

  const operation = this.editingId !== null
    ? this.scholarshipService.updateScholarship(this.editingId, request)
    : this.scholarshipService.createScholarship(request);

  operation.pipe(
    finalize(() => {
      this.saving = false;
      this.changeDetectorRef.markForCheck();
    })
  ).subscribe({
    next: (scholarship) => {
      const savedScholarship = scholarship as Scholarship;
      const existingIndex = this.scholarships.findIndex(
        item => item.id === savedScholarship.id
      );

      if (existingIndex >= 0) {
        this.scholarships = this.scholarships.map((item, index) =>
          index === existingIndex ? savedScholarship : item
        );
      } else {
        this.scholarships = [savedScholarship, ...this.scholarships];
      }

      this.successMessage = this.editingId !== null
        ? 'Scholarship updated successfully.'
        : 'Scholarship saved successfully.';

      this.showForm = false;
      this.resetForm();
      this.changeDetectorRef.markForCheck();
    },
    error: (error) => {
      console.error('Scholarship save failed:', error);
      this.errorMessage = this.getError(error);
      this.changeDetectorRef.markForCheck();
    }
  });
}
  deleteScholarship(scholarship: Scholarship): void {
    const confirmed = confirm(
      `Are you sure you want to delete "${scholarship.title}"?`
    );

    if (!confirmed) return;

    this.clearMessages();

    this.scholarshipService.deleteScholarship(scholarship.id)
      .subscribe({
        next: (response) => {
          this.successMessage = response.message;
          this.scholarships = this.scholarships.filter(item => item.id !== scholarship.id);
          this.changeDetectorRef.markForCheck();
        },
        error: (error) => {
          this.errorMessage = this.getError(error);
          this.changeDetectorRef.markForCheck();
        }
      });
  }

  toggleScholarship(scholarship: Scholarship): void {
    this.clearMessages();

    const operation = scholarship.isOpen
      ? this.scholarshipService.closeScholarship(scholarship.id)
      : this.scholarshipService.openScholarship(scholarship.id);

    operation.subscribe({
      next: () => {
        this.successMessage = scholarship.isOpen
          ? 'Scholarship closed successfully.'
          : 'Scholarship opened successfully.';

        this.scholarships = this.scholarships.map(item =>
          item.id === scholarship.id
            ? { ...item, isOpen: !scholarship.isOpen }
            : item
        );
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getError(error);
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  reviewApplication(
    application: Application,
    action: 'approve' | 'reject'
  ): void {
    if (application.status !== 'Pending') {
      this.errorMessage = 'Only pending applications can be reviewed.';
      return;
    }

    this.selectedApplication = application;
    this.applicationAction = action;
    this.applicationNotes = '';
    this.clearMessages();
  }

  submitApplicationDecision(): void {
    if (!this.selectedApplication || !this.applicationAction) return;

    this.processingApplication = true;

    const id = this.selectedApplication.id;

    const operation = this.applicationAction === 'approve'
      ? this.scholarshipService.approveApplication(
          id,
          this.applicationNotes
        )
      : this.scholarshipService.rejectApplication(
          id,
          this.applicationNotes
        );

    operation.subscribe({
      next: () => {
        this.successMessage =
          `Application ${this.applicationAction}d successfully.`;

        this.cancelApplicationReview();
        this.loadData();
        this.processingApplication = false;
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        this.errorMessage = this.getError(error);
        this.processingApplication = false;
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  cancelApplicationReview(): void {
    this.selectedApplication = null;
    this.applicationAction = null;
    this.applicationNotes = '';
  }

  cancelForm(): void {
    this.showForm = false;
    this.resetForm();
  }

  private resetForm(): void {
    this.form = {
      title: '',
      description: '',
      deadline: '',
      isOpen: true
    };
  }

  private clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  private toLocalDateTime(value: string | null): string {
    if (!value) return '';

    const date = new Date(value);

    const offset = date.getTimezoneOffset() * 60000;

    return new Date(date.getTime() - offset)
      .toISOString()
      .slice(0, 16);
  }

  private getError(error: any): string {
    return error.error?.message
      || error.error?.title
      || 'Something went wrong. Please try again.';
  }
}
