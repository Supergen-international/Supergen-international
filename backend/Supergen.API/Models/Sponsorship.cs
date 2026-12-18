using System.ComponentModel.DataAnnotations;

namespace Supergen.API.Models;

public sealed class Sponsorship
{
    public int Id { get; set; }
    [MaxLength(150)] public string SponsorName { get; set; } = string.Empty;
    [MaxLength(150)] public string SponsorshipType { get; set; } = string.Empty;
    [MaxLength(2000)] public string Description { get; set; } = string.Empty;
    [MaxLength(500)] public string? WebsiteUrl { get; set; }
    [MaxLength(500)] public string? LogoPath { get; set; }
    public bool IsPublished { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
