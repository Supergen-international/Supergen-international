using System.ComponentModel.DataAnnotations;

namespace Supergen.API.Models.DTOs;

public sealed class SponsorshipRequest
{
    [Required, StringLength(150)] public string SponsorName { get; set; } = string.Empty;
    [Required, StringLength(150)] public string SponsorshipType { get; set; } = string.Empty;
    [Required, StringLength(2000)] public string Description { get; set; } = string.Empty;
    [Url, StringLength(500)] public string? WebsiteUrl { get; set; }
    public bool IsPublished { get; set; }
}
