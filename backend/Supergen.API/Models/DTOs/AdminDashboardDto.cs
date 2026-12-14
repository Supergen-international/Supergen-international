
namespace Supergen.API.Models.DTOs
{
    public class AdminDashboardDto
    {
        public int TotalApplications { get; set; }
        public int PendingApplications { get; set; }
        public int ApprovedApplications { get; set; }
        public int RejectedApplications { get; set; }

        public int TotalCandidates { get; set; }
        public int TotalScholarships { get; set; }
        public int OpenScholarships { get; set; }

        public List<RecentApplicationDto> RecentApplications { get; set; }
            = new();
    }

    public class RecentApplicationDto
    {
        public int ApplicationId { get; set; }
        public string CandidateName { get; set; } = string.Empty;
        public string ScholarshipTitle { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime SubmittedAt { get; set; }
    }
}
