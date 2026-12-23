
import {
  ChangeDetectorRef,
  Component,
  HostListener,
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
videoError = '';
watchVideo(application: Application): void {
  if (!application.video) return;

  this.closeVideo();

  this.selectedVideoApplication = application;
  this.videoLoading = true;
  this.videoError = '';
  this.errorMessage = '';

  this.scholarshipService
    .getVideoStream(application.video.id)
    .pipe(
      finalize(() => {
        this.videoLoading = false;
        this.changeDetectorRef.markForCheck();
      })
    )
    .subscribe({
      next: (blob) => {
        this.videoObjectUrl = URL.createObjectURL(blob);

        this.videoPlaybackUrl =
          this.sanitizer.bypassSecurityTrustUrl(
            this.videoObjectUrl
          );

        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        console.error('Video loading failed:', error);

        this.videoError =
          'Unable to load candidate video. Please try again.';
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
  this.videoError = '';
}

ngOnDestroy(): void {
  if (this.refreshTimer) {
    clearInterval(this.refreshTimer);
    this.refreshTimer = undefined;
  }
  this.closeVideo();
  this.closeModalVideo();
}

  detailsApplication: Application | null = null;
  modalDecisionAction: 'approve' | 'reject' | null = null;
  modalDecisionNotes = '';
  modalDecisionError = '';
  modalVideoUrl: SafeUrl | null = null;
  private modalVideoObjectUrl: string | null = null;
  modalVideoLoading = false;
  modalVideoError = '';

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.selectedVideoApplication) {
      this.closeVideo();
      return;
    }
    if (this.detailsApplication && !this.processingApplication) {
      this.closeDetails();
    }
  }

  viewDetails(application: Application): void {
    this.closeModalVideo();
    this.cancelModalDecision();
    this.detailsApplication = application;
    this.clearMessages();
  }

  closeDetails(): void {
    if (this.processingApplication) return;
    this.closeModalVideo();
    this.cancelModalDecision();
    this.detailsApplication = null;
  }

  watchModalVideo(application: Application): void {
    if (!application.video) return;

    this.closeModalVideo();
    this.modalVideoLoading = true;
    this.modalVideoError = '';

    this.scholarshipService
      .getVideoStream(application.video.id)
      .pipe(
        finalize(() => {
          this.modalVideoLoading = false;
          this.changeDetectorRef.markForCheck();
        })
      )
      .subscribe({
        next: (blob) => {
          this.modalVideoObjectUrl = URL.createObjectURL(blob);
          this.modalVideoUrl = this.sanitizer.bypassSecurityTrustUrl(
            this.modalVideoObjectUrl
          );
          this.changeDetectorRef.markForCheck();
        },
        error: (error) => {
          console.error('Modal video loading failed:', error);
          this.modalVideoError = 'Unable to load candidate video.';
          this.changeDetectorRef.markForCheck();
        }
      });
  }

  closeModalVideo(): void {
    if (this.modalVideoObjectUrl) {
      URL.revokeObjectURL(this.modalVideoObjectUrl);
      this.modalVideoObjectUrl = null;
    }

    this.modalVideoUrl = null;
    this.modalVideoLoading = false;
    this.modalVideoError = '';
  }

  startModalDecision(action: 'approve' | 'reject'): void {
    if (!this.detailsApplication || this.detailsApplication.status !== 'Pending') {
      return;
    }

    this.modalDecisionAction = action;
    this.modalDecisionNotes = '';
    this.modalDecisionError = '';
    this.changeDetectorRef.detectChanges();

    setTimeout(() => {
      const section = document.getElementById('modalDecisionSection');
      section?.scrollIntoView({ behavior: 'smooth', block: 'end' });

      const notes = document.getElementById('modalDecisionNotes');
      notes?.focus({ preventScroll: true });
    }, 50);
  }

  cancelModalDecision(): void {
    this.modalDecisionAction = null;
    this.modalDecisionNotes = '';
    this.modalDecisionError = '';
  }

  submitModalDecision(): void {
    if (!this.detailsApplication || !this.modalDecisionAction) return;

    const action = this.modalDecisionAction;
    const reason = this.modalDecisionNotes.trim();
    if (!reason) {
      this.modalDecisionError = `Please enter a reason before ${action === 'approve' ? 'approving' : 'rejecting'} this application.`;
      document.getElementById('modalDecisionNotes')?.focus();
      return;
    }

    const id = this.detailsApplication.id;
    this.processingApplication = true;
    this.modalDecisionError = '';

    const operation = action === 'approve'
      ? this.scholarshipService.approveApplication(id, reason)
      : this.scholarshipService.rejectApplication(id, reason);

    operation.pipe(
      finalize(() => {
        this.processingApplication = false;
        this.changeDetectorRef.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.successMessage = `Application ${action}d successfully.`;
        this.closeModalVideo();
        this.cancelModalDecision();
        this.detailsApplication = null;
        this.loadData();
      },
      error: (error) => {
        this.modalDecisionError = this.getError(error);
        this.changeDetectorRef.markForCheck();
      }
    });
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
    return this.scholarshipService.getDocumentDownloadUrl(applicationId, documentId);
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
        if (this.detailsApplication) {
          const refreshed = this.applications.find(
            a => a.id === this.detailsApplication?.id
          );
          if (refreshed) {
            this.detailsApplication = refreshed;
            if (refreshed.status !== 'Pending') {
              this.cancelModalDecision();
            }
          }
        }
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

    const reason = this.applicationNotes.trim();
    if (!reason) {
      this.errorMessage = `Please enter a reason before ${this.applicationAction === 'approve' ? 'approving' : 'rejecting'} this application.`;
      document.getElementById('adminNotes')?.focus();
      return;
    }

    this.processingApplication = true;
    this.errorMessage = '';

    const id = this.selectedApplication.id;

    const operation = this.applicationAction === 'approve'
      ? this.scholarshipService.approveApplication(
          id,
          reason
        )
      : this.scholarshipService.rejectApplication(
          id,
          reason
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
