
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { RouterLink } from '@angular/router';

interface PublicScholarship {
  id: number;
  title: string;
  description: string;
  deadline: string | null;
  createdAt: string;
}

interface PublicKitCategory {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
}

interface PlayerApplication {
  scholarshipId: number | null;
  // Step 1: Player information
  fullName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  countryOfResidence: string;
  city: string;
  homeAddress: string;
  phoneNumber: string;
  emailAddress: string;

  // Step 2: Parent / guardian information
  guardianFullName: string;
  guardianRelationship: string;
  guardianPhoneNumber: string;
  guardianEmailAddress: string;
  emergencyContactNumber: string;
  guardianConsent: boolean;

  // Step 3: Football background and talent profile
  preferredPosition: string;
  secondaryPosition: string;
  preferredFoot: string;
  currentClub: string;
  previousClubs: string;
  yearsOfExperience: number | null;
  previousCompetitions: string;
  achievements: string;
  highlightVideoUrl: string;

  // Step 4: Physical information
  height: number | null;
  weight: number | null;
  fitnessLevel: string;
  existingInjuries: string;

  // Step 5: Consent
  informationAccuracy: boolean;
  academyRulesAgreement: boolean;
  contactPermission: boolean;
  photographyConsent: boolean;
  privacyPolicyAgreement: boolean;
}

type DocumentField =
  | 'profilePhoto'
  | 'proofOfAge'
  | 'identificationDocument'
  | 'footballCV'
  | 'certificates'
  | 'recommendationLetter'
  | 'medicalCertificate';

interface ApplicationSubmissionResponse {
  id: number;
  status: string;
  submittedAt: string;
}

@Component({
  selector: 'app-academy-scouting',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './academy-scouting.html',
  styleUrl: './academy-scouting.css'
})
export class AcademyScouting implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly route = inject(ActivatedRoute);

  currentStep = signal(1);
  submitted = signal(false);
  errorMessage = signal('');
  submitting = signal(false);
  submissionId = signal<number | null>(null);
  scholarships: PublicScholarship[] = [];
  scholarshipsLoading = true;
  scholarshipsError = '';
  kitCategories: PublicKitCategory[] = [];
  kitCategoriesLoading = true;
  kitCategoriesError = '';
  private kitCategoryRefreshTimer: ReturnType<typeof setInterval> | undefined;
  private kitCategoryRequestInFlight = false;
  private catalogEventSource: EventSource | undefined;

  readonly totalSteps = 5;
  selectedVideoFile: File | null = null;

  ngOnInit(): void {
    const requestedScholarshipId = Number(
      this.route.snapshot.queryParamMap.get('scholarshipId')
    );

    this.http.get<PublicScholarship[]>(
      'http://localhost:5088/api/scholarships'
    ).subscribe({
      next: (scholarships) => {
        this.scholarships = scholarships;
        if (Number.isInteger(requestedScholarshipId) && requestedScholarshipId > 0 &&
            scholarships.some(scholarship => scholarship.id === requestedScholarshipId)) {
          this.application.scholarshipId = requestedScholarshipId;
          queueMicrotask(() => this.scrollToApplication());
        }
        this.scholarshipsLoading = false;
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        console.error('Public scholarships could not be loaded:', error);
        this.scholarshipsError =
          'Scholarship opportunities could not be loaded. Please try again later.';
        this.scholarshipsLoading = false;
        this.changeDetectorRef.markForCheck();
      }
    });

    this.loadKitCategories();
    this.connectCatalogEvents();
    this.kitCategoryRefreshTimer = setInterval(
      () => this.loadKitCategories(true),
      30000
    );
  }

  ngOnDestroy(): void {
    if (this.kitCategoryRefreshTimer) {
      clearInterval(this.kitCategoryRefreshTimer);
      this.kitCategoryRefreshTimer = undefined;
    }
    this.catalogEventSource?.close();
    this.catalogEventSource = undefined;
  }

  private connectCatalogEvents(): void {
    this.catalogEventSource = new EventSource('http://localhost:5088/api/catalog/updates');
    this.catalogEventSource.addEventListener('catalog-changed', () => {
      this.loadKitCategories(true);
    });
  }

  private loadKitCategories(silent = false): void {
    if (this.kitCategoryRequestInFlight) return;
    this.kitCategoryRequestInFlight = true;

    this.http.get<PublicKitCategory[]>(
      'http://localhost:5088/api/categories',
      { params: { _t: Date.now().toString() } }
    ).subscribe({
      next: categories => {
        this.kitCategoryRequestInFlight = false;
        this.kitCategories = categories.filter(category => category.isActive);
        this.kitCategoriesError = '';
        this.kitCategoriesLoading = false;
        this.changeDetectorRef.markForCheck();
      },
      error: error => {
        this.kitCategoryRequestInFlight = false;
        console.error('Public kit categories could not be loaded:', error);
        if (!silent || this.kitCategories.length === 0) {
          this.kitCategoriesError = 'Kit categories are temporarily unavailable.';
        }
        this.kitCategoriesLoading = false;
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  application: PlayerApplication = {
    scholarshipId: null,
    fullName: '',
    dateOfBirth: '',
    gender: '',
    nationality: '',
    countryOfResidence: '',
    city: '',
    homeAddress: '',
    phoneNumber: '',
    emailAddress: '',

    guardianFullName: '',
    guardianRelationship: '',
    guardianPhoneNumber: '',
    guardianEmailAddress: '',
    emergencyContactNumber: '',
    guardianConsent: false,

    preferredPosition: '',
    secondaryPosition: '',
    preferredFoot: '',
    currentClub: '',
    previousClubs: '',
    yearsOfExperience: null,
    previousCompetitions: '',
    achievements: '',
    highlightVideoUrl: '',

    height: null,
    weight: null,
    fitnessLevel: '',
    existingInjuries: '',

    informationAccuracy: false,
    academyRulesAgreement: false,
    contactPermission: false,
    photographyConsent: false,
    privacyPolicyAgreement: false
  };

  selectedFiles: Record<string, File | null> = {
    profilePhoto: null,
    proofOfAge: null,
    identificationDocument: null,
    footballCV: null,
    certificates: null,
    recommendationLetter: null,
    medicalCertificate: null
  };

  selectScholarship(id: number): void {
    this.application.scholarshipId = id;
    this.scrollToApplication();
  }

  get selectedScholarshipTitle(): string {
    if (this.application.scholarshipId === null) {
      return 'General academy application';
    }

    return this.scholarships.find(
      scholarship => scholarship.id === this.application.scholarshipId
    )?.title ?? 'Selected scholarship';
  }

  // Scroll smoothly to the academy application form.
  scrollToApplication(): void {
    document.getElementById('academy-application')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  get isMinor(): boolean {
    if (!this.application.dateOfBirth) {
      return false;
    }

    const birthDate = new Date(this.application.dateOfBirth);
    const today = new Date();

    if (Number.isNaN(birthDate.getTime()) || birthDate > today) {
      return false;
    }

    let age = today.getFullYear() - birthDate.getFullYear();

    const birthdayHasNotOccurred =
      today.getMonth() < birthDate.getMonth() ||
      (today.getMonth() === birthDate.getMonth() &&
        today.getDate() < birthDate.getDate());

    if (birthdayHasNotOccurred) {
      age--;
    }

    return age < 18;
  }

  get progressPercentage(): number {
    return (this.currentStep() / this.totalSteps) * 100;
  }

  selectFile(event: Event, field: DocumentField): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (!file) {
      this.selectedFiles[field] = null;
      return;
    }

    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      this.showError('Each supporting document must be no larger than 10 MB.');
      input.value = '';
      this.selectedFiles[field] = null;
      return;
    }

    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    const allowedExtensions: Record<DocumentField, string[]> = {
      profilePhoto: ['.jpg', '.jpeg', '.png', '.webp'],
      proofOfAge: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
      identificationDocument: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
      footballCV: ['.pdf', '.doc', '.docx'],
      certificates: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
      recommendationLetter: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
      medicalCertificate: ['.pdf', '.jpg', '.jpeg', '.png', '.webp']
    };

    if (!allowedExtensions[field].includes(extension)) {
      this.showError('That document type is not supported.');
      input.value = '';
      this.selectedFiles[field] = null;
      return;
    }

    this.selectedFiles[field] = file;
    this.errorMessage.set('');
  }

  selectVideoFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (!file) {
      this.selectedVideoFile = null;
      return;
    }

    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (
      file.size === 0 ||
      file.size > 100 * 1024 * 1024 ||
      !['.mp4', '.mov', '.webm'].includes(extension)
    ) {
      this.showError('Choose an MP4, MOV, or WebM video no larger than 100 MB.');
      input.value = '';
      this.selectedVideoFile = null;
      return;
    }

    this.selectedVideoFile = file;
    this.errorMessage.set('');
  }

  nextStep(): void {
    this.errorMessage.set('');

    if (!this.validateCurrentStep()) {
      return;
    }

    let next = this.currentStep() + 1;

    // Adult applicants do not need to complete the guardian step.
    if (next === 2 && !this.isMinor) {
      next = 3;
    }

    this.currentStep.set(Math.min(next, this.totalSteps));
  }

  previousStep(): void {
    this.errorMessage.set('');

    let previous = this.currentStep() - 1;

    // Skip the guardian step when moving backwards for adult applicants.
    if (previous === 2 && !this.isMinor) {
      previous = 1;
    }

    this.currentStep.set(Math.max(previous, 1));
  }

  goToStep(step: number): void {
    if (step < 1 || step > this.totalSteps) {
      return;
    }

    if (step === 2 && !this.isMinor) {
      return;
    }

    if (step < this.currentStep()) {
      this.errorMessage.set('');
      this.currentStep.set(step);
    }
  }

  private validateCurrentStep(): boolean {
    const app = this.application;

    switch (this.currentStep()) {
      case 1:
        if (
          !app.fullName.trim() ||
          !app.dateOfBirth ||
          !app.gender ||
          !app.nationality.trim() ||
          !app.countryOfResidence.trim() ||
          !app.city.trim() ||
          !app.phoneNumber.trim() ||
          !app.emailAddress.trim()
        ) {
          return this.showError(
            'Please complete all required player information fields.'
          );
        }

        if (new Date(app.dateOfBirth) > new Date()) {
          return this.showError('Date of birth cannot be in the future.');
        }

        return true;

      case 2:
        if (!this.isMinor) {
          return true;
        }

        if (
          !app.guardianFullName.trim() ||
          !app.guardianRelationship ||
          !app.guardianPhoneNumber.trim() ||
          !app.emergencyContactNumber.trim() ||
          !app.guardianConsent
        ) {
          return this.showError(
            'Please complete the guardian information and provide guardian consent.'
          );
        }

        return true;

      case 3:
        if (
          !app.preferredPosition ||
          !app.preferredFoot ||
          app.yearsOfExperience === null ||
          app.yearsOfExperience < 0
        ) {
          return this.showError(
            'Please provide your preferred position, preferred foot, and years of experience.'
          );
        }

        if (
          app.highlightVideoUrl.trim() &&
          !this.isValidUrl(app.highlightVideoUrl)
        ) {
          return this.showError(
            'Please enter a valid link for your football highlight video.'
          );
        }

        return true;

      case 4:
        if (
          app.height === null ||
          app.height <= 0 ||
          app.weight === null ||
          app.weight <= 0 ||
          !app.fitnessLevel
        ) {
          return this.showError(
            'Please complete your height, weight, and fitness level.'
          );
        }

        return true;

      default:
        return true;
    }
  }

  submitApplication(): void {
    this.errorMessage.set('');

    if (
      !this.application.informationAccuracy ||
      !this.application.academyRulesAgreement ||
      !this.application.contactPermission ||
      !this.application.privacyPolicyAgreement
    ) {
      this.showError(
        'Please accept all required declarations and the privacy policy before submitting.'
      );
      return;
    }

    if (this.isMinor && !this.application.guardianConsent) {
      this.showError(
        'Parent or guardian consent is required for applicants under 18.'
      );
      return;
    }

    const formData = new FormData();
    for (const [key, value] of Object.entries(this.application)) {
      if (value !== null) {
        const fieldName = key[0].toUpperCase() + key.slice(1);
        formData.append(fieldName, String(value));
      }
    }

    const formFileNames: Record<DocumentField, string> = {
      profilePhoto: 'ProfilePhoto',
      proofOfAge: 'ProofOfAge',
      identificationDocument: 'IdentificationDocument',
      footballCV: 'FootballCv',
      certificates: 'Certificates',
      recommendationLetter: 'RecommendationLetter',
      medicalCertificate: 'MedicalCertificate'
    };

    for (const field of Object.keys(formFileNames) as DocumentField[]) {
      const file = this.selectedFiles[field];
      if (file) {
        formData.append(formFileNames[field], file, file.name);
      }
    }

    if (this.selectedVideoFile) {
      formData.append(
        'HighlightVideo',
        this.selectedVideoFile,
        this.selectedVideoFile.name
      );
    }

    this.submitting.set(true);
    this.http.post<ApplicationSubmissionResponse>(
      'http://localhost:5088/api/applications',
      formData
    ).subscribe({
      next: (response) => {
        this.submissionId.set(response.id);
        this.submitting.set(false);
        this.submitted.set(true);
      },
      error: (error) => {
        console.error('Application submission failed:', error);
        this.submitting.set(false);
        this.showError(
          error.error?.detail ||
          error.error?.title ||
          'Your application could not be submitted. Please try again.'
        );
      }
    });
  }

  private showError(message: string): false {
    this.errorMessage.set(message);
    return false;
  }

  private isValidUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  }
}
