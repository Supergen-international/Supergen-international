
import { Component, HostListener, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { finalize, timeout } from 'rxjs';
import { ScholarshipService } from '../scholarships/scholarship.service';

interface Candidate {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  country: string;
  status: string;
  createdAt: string;
  totalApplications: number;
}

interface CandidateApplication {
  id: number;
  status: string;
  adminNotes: string | null;
  submittedAt: string;
  dateOfBirth: string | null;
  gender: string | null;
  nationality: string | null;
  countryOfResidence: string | null;
  city: string | null;
  homeAddress: string | null;
  guardianFullName: string | null;
  guardianRelationship: string | null;
  guardianPhoneNumber: string | null;
  guardianEmailAddress: string | null;
  emergencyContactNumber: string | null;
  guardianConsent: boolean;
  preferredPosition: string | null;
  secondaryPosition: string | null;
  preferredFoot: string | null;
  currentClub: string | null;
  previousClubs: string | null;
  yearsOfExperience: number | null;
  previousCompetitions: string | null;
  achievements: string | null;
  highlightVideoUrl: string | null;
  height: number | null;
  weight: number | null;
  fitnessLevel: string | null;
  existingInjuries: string | null;
  informationAccuracy: boolean;
  academyRulesAgreement: boolean;
  contactPermission: boolean;
  photographyConsent: boolean;
  privacyPolicyAgreement: boolean;
  scholarship: {
    id: number;
    title: string;
  } | null;
  video: {
    id: number;
    fileName: string;
    contentType: string;
    fileSize: number;
    uploadedAt: string;
  } | null;
  documents: {
    id: number;
    documentType: string;
    originalFileName: string;
    contentType: string;
    fileSize: number;
    uploadedAt: string;
  }[];
}

interface CandidateDetails extends Candidate {
  applications: CandidateApplication[];
}

@Component({
  selector: 'app-candidates',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './candidates.html',
  styleUrl: './candidates.css'
})
export class Candidates implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);
  private scholarshipService = inject(ScholarshipService);

  private apiUrl = 'http://localhost:5088/api/admin/candidates';

  candidates: Candidate[] = [];
  selectedCandidate: CandidateDetails | null = null;

  showDetailsModal = false;
  detailsErrorMessage = '';
  modalStatusMessage = '';
  modalStatusError = '';
  modalUpdatingStatus = false;

  activeVideoAppId: number | null = null;
  modalVideoUrl: SafeUrl | null = null;
  private modalVideoObjectUrl: string | null = null;
  modalVideoLoading = false;
  modalVideoError = '';

  decisionAppId: number | null = null;
  decisionAction: 'approve' | 'reject' | null = null;
  decisionNotes = '';
  processingAppDecision = false;

  loading = false;
  loadingDetails = false;
  saving = false;

  showForm = false;
  editingCandidate = false;

  searchTerm = '';

  successMessage = '';
  errorMessage = '';

  private refreshTimer: ReturnType<typeof setInterval> | undefined;
  private candidatesRequestInFlight = false;

  statusOptions = ['Active', 'Inactive', 'Completed', 'Rejected'];

  statusDrafts: { [id: number]: string } = {};
  readonly updatingStatusIds = new Set<number>();
  private readonly dirtyStatusDraftIds = new Set<number>();

  form = {
    fullName: '',
    email: '',
    phoneNumber: '',
    country: '',
    status: 'Active'
  };

  ngOnInit(): void {
    this.loadCandidates();

    // Automatically check for newly approved candidates.
    this.refreshTimer = setInterval(() => {
      this.loadCandidates(true);
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = undefined;
    }
    this.closeModalVideo();
  }

  get filteredCandidates(): Candidate[] {
    const search = this.searchTerm.trim().toLowerCase();

    if (!search) return this.candidates;

    return this.candidates.filter(candidate =>
      candidate.fullName.toLowerCase().includes(search) ||
      candidate.email.toLowerCase().includes(search) ||
      candidate.country.toLowerCase().includes(search) ||
      candidate.status.toLowerCase().includes(search)
    );
  }

  get activeCount(): number {
    return this.candidates.filter(c => c.status === 'Active').length;
  }

  get inactiveCount(): number {
    return this.candidates.filter(c => c.status === 'Inactive').length;
  }

  get completedCount(): number {
    return this.candidates.filter(c => c.status === 'Completed').length;
  }

  get rejectedCount(): number {
    return this.candidates.filter(c => c.status === 'Rejected').length;
  }

  loadCandidates(silent = false): void {
    if (this.candidatesRequestInFlight) return;

    this.candidatesRequestInFlight = true;

    if (!silent) {
      this.loading = true;
      this.errorMessage = '';
    }

    this.http.get<Candidate[]>(this.apiUrl, {
      withCredentials: true
    })
    .pipe(
      timeout(10000),
      finalize(() => {
        this.loading = false;
        this.candidatesRequestInFlight = false;
        this.cdr.markForCheck();
      })
    )
    .subscribe({
      next: (data: Candidate[]) => {
        // The table represents candidates, so one candidate ID can only occupy
        // one row. Their applications remain available in the details view.
        this.candidates = Array.from(
          new Map((data || []).map(candidate => [candidate.id, candidate])).values()
        );

        this.candidates.forEach(candidate => {
          if (!this.dirtyStatusDraftIds.has(candidate.id)) {
            this.statusDrafts[candidate.id] = candidate.status;
          }
        });

        this.errorMessage = '';
        this.cdr.markForCheck();
      },
      error: err => {
        if (!silent) {
          this.errorMessage =
            err.name === 'TimeoutError'
              ? 'The server took too long to respond.'
              : err.error?.message || 'Unable to load candidates.';
        }

        this.cdr.markForCheck();
      }
    });
  }

  openAddForm(): void {
    this.resetForm();
    this.editingCandidate = false;
    this.showForm = true;
    this.selectedCandidate = null;
    this.clearMessages();
  }

  openEditForm(candidate: Candidate): void {
    this.lockedEditStatus = candidate.status;
    this.form = {
      fullName: candidate.fullName,
      email: candidate.email,
      phoneNumber: candidate.phoneNumber,
      country: candidate.country,
      status: candidate.status
    };

    this.editingCandidate = true;
    this.showForm = true;
    this.selectedCandidate = null;
    this.clearMessages();
  }

  private lockedEditStatus = 'Active';

  saveCandidate(): void {
    if (
      !this.form.fullName.trim() ||
      !this.form.email.trim() ||
      !this.form.phoneNumber.trim() ||
      !this.form.country.trim()
    ) {
      this.errorMessage = 'Please complete all candidate fields.';
      return;
    }

    const payload = {
      fullName: this.form.fullName.trim(),
      email: this.form.email.trim(),
      phoneNumber: this.form.phoneNumber.trim(),
      country: this.form.country.trim(),
      status: this.editingCandidate ? this.lockedEditStatus : this.form.status
    };

    this.saving = true;
    this.clearMessages();

    const request = this.editingCandidate
      ? this.http.put(
          `${this.apiUrl}/${this.editingCandidateId}`,
          payload,
          { withCredentials: true }
        )
      : this.http.post(
          this.apiUrl,
          payload,
          { withCredentials: true }
        );

    request.pipe(
      timeout(15000),
      finalize(() => {
        this.saving = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.successMessage = this.editingCandidate
          ? 'Candidate updated successfully.'
          : 'Candidate added successfully.';

        this.showForm = false;
        this.resetForm();
        this.loadCandidates();
        this.cdr.markForCheck();
      },
      error: err => {
        this.errorMessage =
          err.error?.message || 'Unable to save candidate.';
        this.cdr.markForCheck();
      }
    });
  }

  private get editingCandidateId(): number {
    return this.editingId;
  }

  private editingId = 0;

  private resetForm(): void {
    this.form = {
      fullName: '',
      email: '',
      phoneNumber: '',
      country: '',
      status: 'Active'
    };

    this.editingId = 0;
    this.lockedEditStatus = 'Active';
  }

  cancelForm(): void {
    this.showForm = false;
    this.resetForm();
    this.clearMessages();
  }

  editCandidate(candidate: Candidate): void {
    this.editingId = candidate.id;
    this.openEditForm(candidate);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showDetailsModal && !this.modalUpdatingStatus && !this.processingAppDecision) {
      this.closeDetails();
    }
  }

  viewCandidate(candidate: Candidate): void {
    this.closeModalVideo();
    this.cancelAppDecision();
    this.selectedCandidate = null;
    this.showDetailsModal = true;
    this.loadingDetails = true;
    this.detailsErrorMessage = '';
    this.modalStatusMessage = '';
    this.modalStatusError = '';
    this.clearMessages();

    this.http.get<CandidateDetails>(
      `${this.apiUrl}/${candidate.id}`,
      { withCredentials: true }
    )
    .pipe(
      timeout(15000),
      finalize(() => {
        this.loadingDetails = false;
        this.cdr.markForCheck();
      })
    )
    .subscribe({
      next: data => {
        this.selectedCandidate = data;
        this.cdr.markForCheck();
      },
      error: err => {
        this.detailsErrorMessage =
          err.error?.message || 'Unable to load candidate details.';
        this.cdr.markForCheck();
      }
    });
  }

  closeDetails(): void {
    if (this.modalUpdatingStatus || this.processingAppDecision) return;
    this.closeModalVideo();
    this.cancelAppDecision();
    this.showDetailsModal = false;
    this.selectedCandidate = null;
    this.detailsErrorMessage = '';
    this.modalStatusMessage = '';
    this.modalStatusError = '';
  }

  documentDownloadUrl(applicationId: number, documentId: number): string {
    return this.scholarshipService.getDocumentDownloadUrl(applicationId, documentId);
  }

  watchModalVideo(application: CandidateApplication): void {
    if (!application.video) return;

    this.closeModalVideo();
    this.activeVideoAppId = application.id;
    this.modalVideoLoading = true;
    this.modalVideoError = '';

    this.scholarshipService.getVideoStream(application.video.id)
      .pipe(
        finalize(() => {
          this.modalVideoLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: blob => {
          this.modalVideoObjectUrl = URL.createObjectURL(blob);
          this.modalVideoUrl = this.sanitizer.bypassSecurityTrustUrl(
            this.modalVideoObjectUrl
          );
          this.cdr.markForCheck();
        },
        error: err => {
          console.error('Candidate video loading failed:', err);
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

    this.activeVideoAppId = null;
    this.modalVideoUrl = null;
    this.modalVideoLoading = false;
    this.modalVideoError = '';
  }

  updateCandidateStatusFromModal(candidate: CandidateDetails, newStatus: 'Active' | 'Rejected'): void {
    if (this.modalUpdatingStatus || candidate.status === newStatus) return;

    this.modalUpdatingStatus = true;
    this.modalStatusMessage = '';
    this.modalStatusError = '';

    this.http.patch<{ status: string }>(
      `${this.apiUrl}/${candidate.id}/status`,
      { status: newStatus },
      { withCredentials: true }
    )
    .pipe(
      timeout(15000),
      finalize(() => {
        this.modalUpdatingStatus = false;
        this.cdr.markForCheck();
      })
    )
    .subscribe({
      next: response => {
        const savedStatus = response.status || newStatus;
        candidate.status = savedStatus;
        this.statusDrafts[candidate.id] = savedStatus;
        this.dirtyStatusDraftIds.delete(candidate.id);

        const row = this.candidates.find(item => item.id === candidate.id);
        if (row) {
          row.status = savedStatus;
        }

        this.modalStatusMessage = `Candidate status updated to ${savedStatus}.`;
        this.successMessage = `Candidate status updated to ${savedStatus}.`;
        this.cdr.markForCheck();
      },
      error: err => {
        this.modalStatusError =
          err.error?.message || 'Unable to update candidate status.';
        this.cdr.markForCheck();
      }
    });
  }

  startAppDecision(application: CandidateApplication, action: 'approve' | 'reject'): void {
    if (application.status !== 'Pending') return;
    this.decisionAppId = application.id;
    this.decisionAction = action;
    this.decisionNotes = '';
    this.modalStatusMessage = '';
    this.modalStatusError = '';
    this.cdr.detectChanges();

    setTimeout(() => {
      const section = document.getElementById(`appDecisionSection-${application.id}`);
      section?.scrollIntoView({ behavior: 'smooth', block: 'center' });

      const notes = document.getElementById(`appNotes-${application.id}`);
      notes?.focus({ preventScroll: true });
    }, 50);
  }

  cancelAppDecision(): void {
    this.decisionAppId = null;
    this.decisionAction = null;
    this.decisionNotes = '';
  }

  submitAppDecision(application: CandidateApplication): void {
    if (this.decisionAppId !== application.id || !this.decisionAction) return;

    const action = this.decisionAction;
    const reason = this.decisionNotes.trim();
    if (!reason) {
      this.modalStatusError = `Please enter a reason before ${action === 'approve' ? 'approving' : 'rejecting'} this application.`;
      document.getElementById(`appNotes-${application.id}`)?.focus();
      return;
    }

    this.processingAppDecision = true;
    this.modalStatusMessage = '';
    this.modalStatusError = '';

    const request = action === 'approve'
      ? this.scholarshipService.approveApplication(application.id, reason)
      : this.scholarshipService.rejectApplication(application.id, reason);

    request.pipe(
      timeout(15000),
      finalize(() => {
        this.processingAppDecision = false;
        this.cdr.markForCheck();
      })
    )
    .subscribe({
      next: () => {
        application.status = action === 'approve' ? 'Approved' : 'Rejected';
        application.adminNotes = reason;
        this.modalStatusMessage = `Application #${application.id} ${action}d successfully.`;
        this.cancelAppDecision();
        this.loadCandidates(true);
        this.cdr.markForCheck();
      },
      error: err => {
        this.modalStatusError =
          err.error?.message || err.error?.title || 'Unable to process application decision.';
        this.cdr.markForCheck();
      }
    });
  }

  updateStatus(candidate: Candidate): void {
    const newStatus = this.statusDrafts[candidate.id];

    if (!newStatus || newStatus === candidate.status || this.updatingStatusIds.has(candidate.id)) return;

    const previousStatus = candidate.status;
    this.updatingStatusIds.add(candidate.id);
    this.errorMessage = '';

    this.http.patch<{ status: string }>(
      `${this.apiUrl}/${candidate.id}/status`,
      { status: newStatus },
      { withCredentials: true }
    )
    .pipe(
      timeout(15000),
      finalize(() => {
        this.updatingStatusIds.delete(candidate.id);
        this.cdr.markForCheck();
      })
    )
    .subscribe({
      next: response => {
        const savedStatus = response.status || newStatus;
        candidate.status = savedStatus;
        this.statusDrafts[candidate.id] = savedStatus;
        this.dirtyStatusDraftIds.delete(candidate.id);

        const currentCandidate = this.candidates.find(item => item.id === candidate.id);
        if (currentCandidate) {
          currentCandidate.status = savedStatus;
        }

        if (this.selectedCandidate?.id === candidate.id) {
          this.selectedCandidate.status = savedStatus;
        }

        this.successMessage = 'Candidate status updated successfully.';
        this.errorMessage = '';
        this.cdr.markForCheck();
      },
      error: err => {
        this.statusDrafts[candidate.id] = previousStatus;
        this.dirtyStatusDraftIds.delete(candidate.id);
        this.errorMessage =
          err.error?.message || 'Unable to update candidate status.';
        this.cdr.markForCheck();
      }
    });
  }

  setStatusDraft(candidate: Candidate, status: string): void {
    this.statusDrafts[candidate.id] = status;

    if (status === candidate.status) {
      this.dirtyStatusDraftIds.delete(candidate.id);
    } else {
      this.dirtyStatusDraftIds.add(candidate.id);
    }
  }

  private clearMessages(): void {
    this.successMessage = '';
    this.errorMessage = '';
  }

  getStatusClass(status: string): string {
    return status.toLowerCase();
  }
}
