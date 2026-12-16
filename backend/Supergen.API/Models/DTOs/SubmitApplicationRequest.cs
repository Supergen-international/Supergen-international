using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace Supergen.API.Models.DTOs
{
    /// <summary>Multipart form data submitted by an academy applicant.</summary>
    public sealed record SubmitApplicationRequest
    {
        [Required, StringLength(200)]
        public string FullName { get; init; } = string.Empty;

        [Required, EmailAddress, StringLength(320)]
        public string EmailAddress { get; init; } = string.Empty;

        [Required, StringLength(50)]
        public string PhoneNumber { get; init; } = string.Empty;

        [Required, StringLength(100)]
        public string CountryOfResidence { get; init; } = string.Empty;

        [Required]
        public DateOnly? DateOfBirth { get; init; }

        [Required, StringLength(40)]
        public string Gender { get; init; } = string.Empty;

        [Required, StringLength(100)]
        public string Nationality { get; init; } = string.Empty;

        [Required, StringLength(100)]
        public string City { get; init; } = string.Empty;

        [StringLength(500)]
        public string? HomeAddress { get; init; }

        [StringLength(200)]
        public string? GuardianFullName { get; init; }

        [StringLength(50)]
        public string? GuardianRelationship { get; init; }

        [StringLength(50)]
        public string? GuardianPhoneNumber { get; init; }

        [EmailAddress, StringLength(320)]
        public string? GuardianEmailAddress { get; init; }

        [StringLength(50)]
        public string? EmergencyContactNumber { get; init; }

        public bool GuardianConsent { get; init; }

        [Required, StringLength(60)]
        public string PreferredPosition { get; init; } = string.Empty;

        [StringLength(60)]
        public string? SecondaryPosition { get; init; }

        [Required, StringLength(20)]
        public string PreferredFoot { get; init; } = string.Empty;

        [StringLength(150)]
        public string? CurrentClub { get; init; }

        [StringLength(2000)]
        public string? PreviousClubs { get; init; }

        [Required, Range(0, 60)]
        public int? YearsOfExperience { get; init; }

        [StringLength(2000)]
        public string? PreviousCompetitions { get; init; }

        [StringLength(2000)]
        public string? Achievements { get; init; }

        [Url, StringLength(2048)]
        public string? HighlightVideoUrl { get; init; }

        [Required, Range(typeof(decimal), "1", "300")]
        public decimal? Height { get; init; }

        [Required, Range(typeof(decimal), "1", "300")]
        public decimal? Weight { get; init; }

        [Required, StringLength(40)]
        public string FitnessLevel { get; init; } = string.Empty;

        [StringLength(2000)]
        public string? ExistingInjuries { get; init; }

        public bool InformationAccuracy { get; init; }

        public bool AcademyRulesAgreement { get; init; }

        public bool ContactPermission { get; init; }

        public bool PhotographyConsent { get; init; }

        public bool PrivacyPolicyAgreement { get; init; }

        [Range(1, int.MaxValue)]
        public int? ScholarshipId { get; init; }

        public IFormFile? ProfilePhoto { get; init; }

        public IFormFile? ProofOfAge { get; init; }

        public IFormFile? IdentificationDocument { get; init; }

        public IFormFile? FootballCv { get; init; }

        public IFormFile? Certificates { get; init; }

        public IFormFile? RecommendationLetter { get; init; }

        public IFormFile? MedicalCertificate { get; init; }

        public IFormFile? HighlightVideo { get; init; }
    }
}
