import {
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  ElementRef,
  ViewChild,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';

import {
  ScholarshipService,
  Application
} from '../scholarships/scholarship.service';

import { finalize } from 'rxjs';

@Component({
  selector: 'app-applications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './applications.html',
  styleUrl: './applications.css'
})
export class Applications implements OnInit, OnDestroy {

  private service = inject(ScholarshipService);
  private sanitizer = inject(DomSanitizer);
  private cdr = inject(ChangeDetectorRef);
  get pendingCount(): number {
  return this.applications.filter(a => a.status === 'Pending').length;
}

get approvedCount(): number {
  return this.applications.filter(a => a.status === 'Approved').length;
}

get rejectedCount(): number {
  return this.applications.filter(a => a.status === 'Rejected').length;
}

@ViewChild('reviewSection')
reviewSection?: ElementRef<HTMLElement>;

  applications: Application[] = [];

  loading = false;
  errorMessage = '';
  successMessage = '';

  selectedApplication: Application | null = null;
  applicationAction: 'approve' | 'reject' | null = null;
  applicationNotes = '';
  processingApplication = false;

  selectedVideoApplication: Application | null = null;
  videoPlaybackUrl: SafeUrl | null = null;
  private videoObjectUrl: string | null = null;
  private refreshTimer: ReturnType<typeof setInterval> | undefined;
  private applicationsRequestInFlight = false;
  videoLoading = false;
  videoError = '';

  detailsApplication: Application | null = null;
  modalDecisionAction: 'approve' | 'reject' | null = null;
  modalDecisionNotes = '';
  modalDecisionError = '';
  modalVideoUrl: SafeUrl | null = null;
  private modalVideoObjectUrl: string | null = null;
  modalVideoLoading = false;
  modalVideoError = '';

  ngOnInit(): void {
    this.loadApplications();
    this.refreshTimer = setInterval(() => this.loadApplications(true), 5000);
  }

  loadApplications(silent = false): void {
    if (this.applicationsRequestInFlight) return;
    this.applicationsRequestInFlight = true;
    if (!silent) {
      this.loading = true;
      this.errorMessage = '';
    }

    this.service.getApplications()
      .pipe(
        finalize(() => {
          this.applicationsRequestInFlight = false;
          this.loading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (data) => {
          this.applications = [...(data || [])].sort((a, b) =>
            this.createdAtValue(b.submittedAt) - this.createdAtValue(a.submittedAt));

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

          this.cdr.markForCheck();
        },
        error: (error) => {
          console.error('Applications loading failed:', error);
          this.errorMessage = this.getError(error);
        }
      });
  }

  private createdAtValue(value: string): number {
    const timestamp = Date.parse(value);
    return Number.isNaN(timestamp) ? 0 : timestamp;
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

  setTimeout(() => {
    this.reviewSection?.nativeElement.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });

    document.getElementById('applicationNotes')?.focus({
      preventScroll: true
    });
  }, 150);
}

  submitApplicationDecision(): void {
    if (!this.selectedApplication || !this.applicationAction) return;

    const reason = this.applicationNotes.trim();
    if (!reason) {
      this.errorMessage = `Please enter a reason before ${this.applicationAction === 'approve' ? 'approving' : 'rejecting'} this application.`;
      document.getElementById('applicationNotes')?.focus();
      return;
    }

    const id = this.selectedApplication.id;

    this.processingApplication = true;
    this.errorMessage = '';

    const operation = this.applicationAction === 'approve'
      ? this.service.approveApplication(id, reason)
      : this.service.rejectApplication(id, reason);

    operation.pipe(
      finalize(() => {
        this.processingApplication = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.successMessage =
          `Application ${this.applicationAction}d successfully.`;

        this.cancelApplicationReview();
        this.loadApplications();
      },
      error: (error) => {
        console.error('Application review failed:', error);
        this.errorMessage = this.getError(error);
      }
    });
  }

  cancelApplicationReview(): void {
    this.selectedApplication = null;
    this.applicationAction = null;
    this.applicationNotes = '';
  }

  watchVideo(application: Application): void {
    if (!application.video) return;

    this.closeVideo();

    this.selectedVideoApplication = application;
    this.videoLoading = true;
    this.videoError = '';
    this.errorMessage = '';

    this.service.getVideoStream(application.video.id)
      .pipe(
        finalize(() => {
          this.videoLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (blob) => {
          this.videoObjectUrl = URL.createObjectURL(blob);

          this.videoPlaybackUrl =
            this.sanitizer.bypassSecurityTrustUrl(
              this.videoObjectUrl
            );

          this.cdr.markForCheck();
        },
        error: (error) => {
          console.error('Video loading failed:', error);
          this.videoError = 'Unable to load candidate video. Please try again.';
          this.cdr.markForCheck();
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

  documentDownloadUrl(applicationId: number, documentId: number): string {
    return this.service.getDocumentDownloadUrl(applicationId, documentId);
  }

  watchModalVideo(application: Application): void {
    if (!application.video) return;

    this.closeModalVideo();
    this.modalVideoLoading = true;
    this.modalVideoError = '';

    this.service.getVideoStream(application.video.id)
      .pipe(
        finalize(() => {
          this.modalVideoLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (blob) => {
          this.modalVideoObjectUrl = URL.createObjectURL(blob);
          this.modalVideoUrl = this.sanitizer.bypassSecurityTrustUrl(
            this.modalVideoObjectUrl
          );
          this.cdr.markForCheck();
        },
        error: (error) => {
          console.error('Modal video loading failed:', error);
          this.modalVideoError = 'Unable to load candidate video.';
          this.cdr.markForCheck();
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
    this.cdr.detectChanges();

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

    const reason = this.modalDecisionNotes.trim();
    const action = this.modalDecisionAction;
    if (!reason) {
      this.modalDecisionError = `Please enter a reason before ${action === 'approve' ? 'approving' : 'rejecting'} this application.`;
      document.getElementById('modalDecisionNotes')?.focus();
      return;
    }

    const id = this.detailsApplication.id;

    this.processingApplication = true;
    this.modalDecisionError = '';

    const operation = action === 'approve'
      ? this.service.approveApplication(id, reason)
      : this.service.rejectApplication(id, reason);

    operation.pipe(
      finalize(() => {
        this.processingApplication = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.successMessage = `Application ${action}d successfully.`;
        this.closeModalVideo();
        this.cancelModalDecision();
        this.detailsApplication = null;
        this.loadApplications();
      },
      error: (error) => {
        console.error('Application review failed:', error);
        this.modalDecisionError = this.getError(error);
        this.cdr.markForCheck();
      }
    });
  }

  clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  private getError(error: any): string {
    return error.error?.message
      || error.error?.title
      || 'Something went wrong. Please try again.';
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = undefined;
    }
    this.closeVideo();
    this.closeModalVideo();
  }
}
