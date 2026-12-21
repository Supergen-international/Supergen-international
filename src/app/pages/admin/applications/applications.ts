import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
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
  }

  submitApplicationDecision(): void {
    if (!this.selectedApplication || !this.applicationAction) return;

    const id = this.selectedApplication.id;

    this.processingApplication = true;

    const operation = this.applicationAction === 'approve'
      ? this.service.approveApplication(id, this.applicationNotes)
      : this.service.rejectApplication(id, this.applicationNotes);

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
          this.errorMessage = 'Unable to load candidate video.';
          this.closeVideo();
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
  }
}
