
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Scholarship {
  id: number;
  title: string;
  description: string;
  isOpen: boolean;
  deadline: string | null;
  createdAt: string;
}

export interface Candidate {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  country: string;
}

export interface Application {
  id: number;
  status: string;
  adminNotes: string | null;
  submittedAt: string;
  candidate: Candidate | null;
  profile: {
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
  };
  scholarship: {
    id: number;
    title: string;
  } | null;
  video: {
    id: number;
    fileName: string;
    contentType: string;
    fileSize: number;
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

export interface ScholarshipRequest {
  title: string;
  description: string;
  isOpen: boolean;
  deadline: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class ScholarshipService {

  private http = inject(HttpClient);

  private scholarshipUrl =
    'http://localhost:5088/api/admin/scholarships';

  private applicationUrl =
    'http://localhost:5088/api/admin/applications';

  getScholarships(): Observable<Scholarship[]> {
    return this.http.get<Scholarship[]>(this.scholarshipUrl, {
      params: { _t: Date.now().toString() },
      withCredentials: true
    });
  }

  getScholarship(id: number): Observable<Scholarship> {
    return this.http.get<Scholarship>(`${this.scholarshipUrl}/${id}`);
  }

  createScholarship(data: ScholarshipRequest): Observable<Scholarship> {
    return this.http.post<Scholarship>(this.scholarshipUrl, data);
  }

  updateScholarship(
    id: number,
    data: ScholarshipRequest
  ): Observable<Scholarship> {
    return this.http.put<Scholarship>(
      `${this.scholarshipUrl}/${id}`,
      data
    );
  }

  deleteScholarship(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.scholarshipUrl}/${id}`
    );
  }

  openScholarship(id: number): Observable<any> {
    return this.http.patch(
      `${this.scholarshipUrl}/${id}/open`,
      {}
    );
  }

  closeScholarship(id: number): Observable<any> {
    return this.http.patch(
      `${this.scholarshipUrl}/${id}/close`,
      {}
    );
  }

  getApplications(): Observable<Application[]> {
    return this.http.get<Application[]>(this.applicationUrl, {
      params: { _t: Date.now().toString() },
      withCredentials: true
    });
  }

  approveApplication(id: number, notes: string): Observable<any> {
    return this.http.patch(
      `${this.applicationUrl}/${id}/approve`,
      JSON.stringify(notes),
      {
        headers: new HttpHeaders({
          'Content-Type': 'application/json'
        })
      }
    );
  }

  rejectApplication(id: number, notes: string): Observable<any> {
    return this.http.patch(
      `${this.applicationUrl}/${id}/reject`,
      JSON.stringify(notes),
      {
        headers: new HttpHeaders({
          'Content-Type': 'application/json'
        })
      }
    );
  }
  getVideoStream(id: number): Observable<Blob> {
    return this.http.get(
      `http://localhost:5088/api/admin/videos/${id}/stream`,
      {
        responseType: 'blob',
        withCredentials: true
      }
    );
  }

  getDocumentDownloadUrl(applicationId: number, documentId: number): string {
    return `${this.applicationUrl}/${applicationId}/documents/${documentId}/download`;
  }
}
