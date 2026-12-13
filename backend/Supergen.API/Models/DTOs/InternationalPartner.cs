
namespace Supergen.API.Models
{
    public class InternationalPartner
    {
        public int Id { get; set; }

        public string OrganizationName { get; set; } = string.Empty;

        public string Country { get; set; } = string.Empty;

        public string Description { get; set; } = string.Empty;

        public string PartnershipType { get; set; } = string.Empty;

        public string? LogoPath { get; set; }

        public string? WebsiteUrl { get; set; }

        public string? ContactEmail { get; set; }

        public string? ContactPhone { get; set; }

        public bool IsPublished { get; set; } = false;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedAt { get; set; }
    }
}
