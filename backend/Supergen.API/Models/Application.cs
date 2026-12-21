namespace Supergen.API.Models
{
    public class Application
    {
        public int Id { get; set; }

        public int CandidateId { get; set; }

        public string Status { get; set; } = "Pending";

        public string? AdminNotes { get; set; }

        public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;

        public DateOnly? DateOfBirth { get; set; }

        public string? Gender { get; set; }

        public string? Nationality { get; set; }

        public string? CountryOfResidence { get; set; }

        public string? City { get; set; }

        public string? HomeAddress { get; set; }

        public string? GuardianFullName { get; set; }

        public string? GuardianRelationship { get; set; }

        public string? GuardianPhoneNumber { get; set; }

        public string? GuardianEmailAddress { get; set; }

        public string? EmergencyContactNumber { get; set; }

        public bool GuardianConsent { get; set; }

        public string? PreferredPosition { get; set; }

        public string? SecondaryPosition { get; set; }

        public string? PreferredFoot { get; set; }

        public string? CurrentClub { get; set; }

        public string? PreviousClubs { get; set; }

        public int? YearsOfExperience { get; set; }

        public string? PreviousCompetitions { get; set; }

        public string? Achievements { get; set; }

        public string? HighlightVideoUrl { get; set; }

        public decimal? Height { get; set; }

        public decimal? Weight { get; set; }

        public string? FitnessLevel { get; set; }

        public string? ExistingInjuries { get; set; }

        public bool InformationAccuracy { get; set; }

        public bool AcademyRulesAgreement { get; set; }

        public bool ContactPermission { get; set; }

        public bool PhotographyConsent { get; set; }

        public bool PrivacyPolicyAgreement { get; set; }

        public Candidate? Candidate { get; set; }

        public Video? Video { get; set; }

        public int? ScholarshipId { get; set; }

        public Scholarship? Scholarship { get; set; }

        public ICollection<ApplicationDocument> Documents { get; set; }
            = new List<ApplicationDocument>();
    }
}
