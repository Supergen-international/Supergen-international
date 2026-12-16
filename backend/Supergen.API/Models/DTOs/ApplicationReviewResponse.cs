namespace Supergen.API.Models.DTOs
{
    /// <summary>Application information exposed to authenticated reviewers.</summary>
    public sealed record ApplicationReviewResponse(
        int Id,
        string Status,
        string? AdminNotes,
        DateTimeOffset SubmittedAt,
        CandidateSummaryResponse? Candidate,
        ScholarshipSummaryResponse? Scholarship,
        ApplicationProfileResponse Profile,
        VideoSummaryResponse? Video,
        IReadOnlyList<ApplicationDocumentResponse> Documents);

    /// <summary>Candidate identity information shown to reviewers.</summary>
    public sealed record CandidateSummaryResponse(
        int Id,
        string FullName,
        string Email,
        string PhoneNumber,
        string Country);

    /// <summary>Scholarship associated with an application, when selected.</summary>
    public sealed record ScholarshipSummaryResponse(int Id, string Title);

    /// <summary>Applicant-specific profile and consent details for one submission.</summary>
    public sealed record ApplicationProfileResponse(
        DateOnly? DateOfBirth,
        string? Gender,
        string? Nationality,
        string? CountryOfResidence,
        string? City,
        string? HomeAddress,
        string? GuardianFullName,
        string? GuardianRelationship,
        string? GuardianPhoneNumber,
        string? GuardianEmailAddress,
        string? EmergencyContactNumber,
        bool GuardianConsent,
        string? PreferredPosition,
        string? SecondaryPosition,
        string? PreferredFoot,
        string? CurrentClub,
        string? PreviousClubs,
        int? YearsOfExperience,
        string? PreviousCompetitions,
        string? Achievements,
        string? HighlightVideoUrl,
        decimal? Height,
        decimal? Weight,
        string? FitnessLevel,
        string? ExistingInjuries,
        bool InformationAccuracy,
        bool AcademyRulesAgreement,
        bool ContactPermission,
        bool PhotographyConsent,
        bool PrivacyPolicyAgreement);

    /// <summary>Uploaded highlight video metadata shown to reviewers.</summary>
    public sealed record VideoSummaryResponse(
        int Id,
        string FileName,
        string ContentType,
        long FileSize,
        DateTimeOffset UploadedAt);

    /// <summary>Private applicant document metadata shown to reviewers.</summary>
    public sealed record ApplicationDocumentResponse(
        int Id,
        string DocumentType,
        string OriginalFileName,
        string ContentType,
        long FileSize,
        DateTimeOffset UploadedAt);

    /// <summary>Receipt returned when an application is accepted for review.</summary>
    public sealed record ApplicationSubmissionResponse(
        int Id,
        string Status,
        DateTimeOffset SubmittedAt);
}
