namespace Supergen.API.Models.DTOs
{
    /// <summary>An active sportswear category available to the public catalog.</summary>
    public sealed record SportswearCategoryResponse(
        int Id,
        string Name,
        string Description,
        bool IsActive);

    /// <summary>An active product available for sportswear enquiries.</summary>
    public sealed record SportswearProductResponse(
        int Id,
        string Name,
        string Description,
        string ImageUrl,
        string ImagePath,
        int CategoryId,
        string CategoryName,
        bool IsActive);
}
