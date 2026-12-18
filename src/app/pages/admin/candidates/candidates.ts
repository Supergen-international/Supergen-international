
import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { finalize, timeout } from 'rxjs';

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

  private apiUrl = 'http://localhost:5088/api/admin/candidates';

  candidates: Candidate[] = [];

  selectedCandidate: CandidateDetails | null = null;

  showDetailsModal = false;
detailsErrorMessage = '';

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

  statusOptions = [
    'Active',
    'Inactive',
    'Completed',
    'Rejected'
  ];

  statusDrafts: { [id: number]: string } = {};

  form = {
    fullName: '',
    email: '',
    phoneNumber: '',
    country: '',
    status: 'Active'
  };

  ngOnInit(): void {
    this.loadCandidates();
    this.refreshTimer = setInterval(() => this.loadCandidates(true), 5000);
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
        })
      )
      .subscribe({
        next: data => {
          this.candidates = data;
          this.errorMessage = '';

          this.candidates.forEach(candidate => {
            this.statusDrafts[candidate.id] = candidate.status;
          });
        },
        error: err => {
          this.errorMessage = err.name === 'TimeoutError'
            ? 'Candidate loading timed out. Retrying automatically.'
            : err.error?.message || 'Unable to load candidates. Retrying automatically.';
        }
      });
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = undefined;
    }
  }

  openAddForm(): void {
    this.resetForm();

    this.editingCandidate = false;
    this.showForm = true;
    this.selectedCandidate = null;
    this.clearMessages();
  }

  openEditForm(candidate: Candidate): void {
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
      status: this.form.status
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
      finalize(() => this.saving = false)
    ).subscribe({
      next: () => {
        this.successMessage = this.editingCandidate
          ? 'Candidate updated successfully.'
          : 'Candidate added successfully.';

        this.showForm = false;
        this.resetForm();
        this.loadCandidates();
      },
      error: err => {
        this.errorMessage =
          err.error?.message || 'Unable to save candidate.';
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

 
viewCandidate(candidate: Candidate): void {
  this.selectedCandidate = null;
  this.showDetailsModal = true;
  this.loadingDetails = true;
  this.detailsErrorMessage = '';
  this.clearMessages();

  this.http.get<CandidateDetails>(
    `${this.apiUrl}/${candidate.id}`,
    { withCredentials: true }
  )
    .pipe(
      timeout(15000),
      finalize(() => this.loadingDetails = false)
    )
    .subscribe({
      next: data => {
        this.selectedCandidate = data;
      },
      error: err => {
        this.detailsErrorMessage =
          err.error?.message || 'Unable to load candidate details.';
      }
    });
}

closeDetails(): void {
  this.showDetailsModal = false;
  this.selectedCandidate = null;
  this.detailsErrorMessage = '';
}

  updateStatus(candidate: Candidate): void {
    const newStatus = this.statusDrafts[candidate.id];

    if (!newStatus || newStatus === candidate.status) return;

    const previousStatus = candidate.status;

    this.http.patch(
      `${this.apiUrl}/${candidate.id}/status`,
      { status: newStatus },
      { withCredentials: true }
    )
      .pipe(timeout(15000))
      .subscribe({
        next: () => {
          candidate.status = newStatus;
          this.statusDrafts[candidate.id] = newStatus;

          if (this.selectedCandidate?.id === candidate.id) {
            this.selectedCandidate.status = newStatus;
          }

          this.successMessage = 'Candidate status updated successfully.';
          this.errorMessage = '';
        },
        error: err => {
          this.statusDrafts[candidate.id] = previousStatus;
          this.errorMessage =
            err.error?.message || 'Unable to update candidate status.';
        }
      });
  }

  private clearMessages(): void {
    this.successMessage = '';
    this.errorMessage = '';
  }

  getStatusClass(status: string): string {
    return status.toLowerCase();
  }
}
