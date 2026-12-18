using System.ComponentModel.DataAnnotations;

namespace Supergen.API.Models.DTOs
{
    /// <summary>Customer details and product selection for a sportswear enquiry.</summary>
    public sealed record CreateSportswearPurchaseRequest
    {
        [Required, StringLength(100)]
        public string CustomerName { get; init; } = string.Empty;

        [Required, EmailAddress, StringLength(320)]
        public string Email { get; init; } = string.Empty;

        [Required, Phone, StringLength(30)]
        public string Phone { get; init; } = string.Empty;

        [StringLength(150)]
        public string? Organization { get; init; }

        [Range(1, int.MaxValue)]
        public int ProductId { get; init; }

        [Range(1, 10000)]
        public int Quantity { get; init; }

        [StringLength(50)]
        public string? PreferredSize { get; init; }

        [StringLength(1000)]
        public string? AdditionalRequirements { get; init; }
    }

    /// <summary>Receipt returned after a sportswear purchase enquiry is saved.</summary>
    public sealed record SportswearPurchaseRequestResponse(
        int Id,
        string Status,
        DateTimeOffset CreatedAtUtc);

    /// <summary>Purchase enquiry details available to authenticated administrators.</summary>
    public sealed record AdminSportswearPurchaseRequestResponse(
        int Id,
        string CustomerName,
        string Email,
        string Phone,
        string Organization,
        int ProductId,
        string ProductName,
        int Quantity,
        string PreferredSize,
        string AdditionalRequirements,
        string Status,
        DateTimeOffset CreatedAtUtc);

    public sealed record UpdateSportswearPurchaseRequest(
        string Status,
        string? Organization,
        int Quantity,
        string? PreferredSize,
        string? AdditionalRequirements);
}
