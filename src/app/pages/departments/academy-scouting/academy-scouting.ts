
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { UserAuthService } from '../../../auth/user-auth.service';
import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

interface PublicScholarship {
  id: number;
  title: string;
  description: string;
  deadline: string | null;
  createdAt: string;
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
  emailConfirmed: boolean;
}

type DocumentField =
  | 'profilePhoto'
  | 'proofOfAge'
  | 'identificationDocument'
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
  private readonly userAuth = inject(UserAuthService);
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

  readonly totalSteps = 5;
  selectedVideoFile: File | null = null;
  private confirmedEmail = '';
  private editingFromReview = false;
  private catalogEventSource?: EventSource;
  private refreshTimer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.syncSignedInDetails();
    const requestedScholarshipId = Number(
      this.route.snapshot.queryParamMap.get('scholarshipId')
    );

    this.loadScholarships(requestedScholarshipId);
    this.catalogEventSource = new EventSource('http://localhost:5088/api/catalog/updates');
    this.catalogEventSource.addEventListener('scholarship-changed', () => this.loadScholarships(0, true));
    this.refreshTimer = setInterval(() => this.loadScholarships(0, true), 5000);
  }

  private loadScholarships(requestedScholarshipId = 0, silent = false): void {
    if (!silent) {
      this.scholarshipsLoading = true;
    }

    this.http.get<PublicScholarship[]>(
      'http://localhost:5088/api/scholarships',
      { params: { _t: Date.now().toString() } }
    ).subscribe({
      next: (scholarships) => {
        this.scholarships = scholarships;
        if (Number.isInteger(requestedScholarshipId) && requestedScholarshipId > 0 &&
            scholarships.some(scholarship => scholarship.id === requestedScholarshipId)) {
          this.application.scholarshipId = requestedScholarshipId;
          queueMicrotask(() => this.scrollToApplication());
        }
        this.scholarshipsLoading = false;
        this.scholarshipsError = '';
        this.changeDetectorRef.markForCheck();
      },
      error: (error) => {
        console.error('Public scholarships could not be loaded:', error);
        if (!silent || this.scholarships.length === 0) {
          this.scholarshipsError =
            'Scholarship opportunities could not be loaded. Please try again later.';
        }
        this.scholarshipsLoading = false;
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  ngOnDestroy(): void {
    this.catalogEventSource?.close();
    if (this.refreshTimer) clearInterval(this.refreshTimer);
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
    privacyPolicyAgreement: false,
    emailConfirmed: false
  };

  private syncSignedInDetails(): void {
    if (!this.application.fullName.trim()) {
      this.application.fullName = this.userAuth.currentName();
    }
  }

  onEmailChanged(email: string): void {
    if (email.trim().toLowerCase() !== this.confirmedEmail) {
      this.application.emailConfirmed = false;
    }
  }

  emailIsInvalid(value: string): boolean {
    return !!value.trim() && !this.isValidEmail(value);
  }

  phoneIsInvalid(value: string): boolean {
    if (!value) return false;
    return !this.isValidEthiopianPhone(value);
  }

  onPhoneChanged(field: 'phoneNumber' | 'guardianPhoneNumber' | 'emergencyContactNumber', event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 9);
    input.value = digits;
    this.application[field] = digits ? '+251' + digits : '';
  }


  confirmEmail(): void {
    this.confirmedEmail = this.application.emailConfirmed
      ? this.application.emailAddress.trim().toLowerCase()
      : '';
  }

  selectedFiles: Record<string, File | null> = {
    profilePhoto: null,
    proofOfAge: null,
    identificationDocument: null,
    certificates: null,
    recommendationLetter: null,
    medicalCertificate: null
  };

  selectScholarship(id: number): void {
    this.application.scholarshipId = id;
    this.scrollToApplication('/departments/academy-scouting?scholarshipId=' + id);
  }

  get selectedScholarshipTitle(): string {
    if (this.application.scholarshipId === null) {
      return 'No scholarship selected';
    }

    return this.scholarships.find(
      scholarship => scholarship.id === this.application.scholarshipId
    )?.title ?? 'Selected scholarship';
  }

  // Scroll smoothly to the academy application form.
  scrollToApplication(returnUrl = '/departments/academy-scouting'): void {
    if (!this.userAuth.requireSignIn(returnUrl)) return;
    document.getElementById('academy-application')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  scrollToScholarships(): void {
    document.getElementById('scholarships')?.scrollIntoView({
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

  private currentReturnUrl(): string {
    return this.application.scholarshipId !== null
      ? '/departments/academy-scouting?scholarshipId=' + this.application.scholarshipId
      : '/departments/academy-scouting';
  }

  nextStep(): void {
    if (!this.userAuth.requireSignIn(this.currentReturnUrl())) {
      return;
    }

    this.errorMessage.set('');

    if (!this.validateCurrentStep()) {
      return;
    }

    let next = this.currentStep() + 1;

    // Adult applicants do not need to complete the guardian step.
    if (next === 2 && !this.isMinor) {
      next = 3;
    }

    if (this.editingFromReview) {
      this.currentStep.set(this.totalSteps);
      this.editingFromReview = false;
    } else {
      this.currentStep.set(Math.min(next, this.totalSteps));
    }
    this.scrollToFormTop();
  }

  previousStep(): void {
    this.errorMessage.set('');

    let previous = this.currentStep() - 1;

    // Skip the guardian step when moving backwards for adult applicants.
    if (previous === 2 && !this.isMinor) {
      previous = 1;
    }

    this.currentStep.set(Math.max(previous, 1));
    this.scrollToFormTop();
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
      this.editingFromReview = true;
      this.currentStep.set(step);
      this.scrollToFormTop();
    }
  }

  selectAllConsents(): void {
    this.application.emailConfirmed = !!this.application.emailAddress.trim();
    if (this.application.emailConfirmed) {
      this.confirmEmail();
    }
    this.application.informationAccuracy = true;
    this.application.academyRulesAgreement = true;
    this.application.contactPermission = true;
    this.application.privacyPolicyAgreement = true;
    this.application.photographyConsent = true;
  }

  private scrollToFormTop(): void {
    queueMicrotask(() => {
      document.getElementById('academy-application')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    });
  }

  private validateCurrentStep(): boolean {
    const app = this.application;

    switch (this.currentStep()) {
      case 1:
        if (app.emailAddress.trim() && !this.isValidEmail(app.emailAddress)) {
          return this.showError('Incorrect email format.');
        }

        if (!this.isValidEthiopianPhone(app.phoneNumber)) {
          return this.showError('Enter 9 digits after +251.');
        }

        if (
          !app.fullName.trim() ||
          !app.dateOfBirth ||
          !app.gender ||
          !app.nationality.trim() ||
          !app.countryOfResidence.trim() ||
          !app.city.trim() ||
          !app.phoneNumber.trim() ||
          !app.emailAddress.trim() ||
          app.scholarshipId === null ||
          !this.isValidEmail(app.emailAddress)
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

        if (!this.isValidEthiopianPhone(app.guardianPhoneNumber)) {
          return this.showError('Guardian phone: enter 9 digits after +251.');
        }

        if (!this.isValidEthiopianPhone(app.emergencyContactNumber)) {
          return this.showError('Emergency phone: enter 9 digits after +251.');
        }

        if (app.guardianEmailAddress.trim() && !this.isValidEmail(app.guardianEmailAddress)) {
          return this.showError('Incorrect guardian email format.');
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
          app.yearsOfExperience < 0 ||
          !this.selectedVideoFile
        ) {
          return this.showError(
            'Please provide your preferred position, preferred foot, years of experience, and an uploaded highlight video.'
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

        if (this.isMinor && !this.selectedFiles['proofOfAge']) {
          return this.showError('A birth certificate or proof of age is required for applicants under 18.');
        }

        if (!this.isMinor && !this.selectedFiles['identificationDocument']) {
          return this.showError('An identification document is required for applicants 18 or older.');
        }

        return true;

      default:
        return true;
    }
  }

  submitApplication(): void {
    if (!this.userAuth.requireSignIn(this.currentReturnUrl())) return;
    if (!this.application.fullName.trim()) {
      this.application.fullName = this.userAuth.currentName();
    }
    this.errorMessage.set('');

    if (
      !this.application.informationAccuracy ||
      !this.application.academyRulesAgreement ||
      !this.application.contactPermission ||
      !this.application.privacyPolicyAgreement ||
      !this.application.emailConfirmed ||
      this.confirmedEmail !== this.application.emailAddress.trim().toLowerCase()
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

    formData.set('EmailAddress', this.application.emailAddress.trim());
    this.userAuth.updateCurrentEmail(this.application.emailAddress);

    const formFileNames: Record<DocumentField, string> = {
      profilePhoto: 'ProfilePhoto',
      proofOfAge: 'ProofOfAge',
      identificationDocument: 'IdentificationDocument',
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
        this.userAuth.rememberTracking({
          id: response.id,
          type: 'Scholarship application',
          title: this.selectedScholarshipTitle,
          status: 'Pending',
          createdAt: response.submittedAt
        });
        this.submissionId.set(response.id);
        this.submitting.set(false);
        this.submitted.set(true);
        queueMicrotask(() => {
          const successPanel = document.querySelector('.success-panel');
          successPanel?.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
          });
        });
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

  private isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  private isValidEthiopianPhone(value: string): boolean {
    return /^\+251\d{9}$/.test(value.trim());
  }
}
