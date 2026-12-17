using Supergen.API.Models.DTOs;

namespace Supergen.API.Services
{
    public interface ISportswearCatalogService
    {
        Task<IReadOnlyList<SportswearCategoryResponse>> GetCategoriesAsync(
            CancellationToken cancellationToken);

        Task<IReadOnlyList<SportswearProductResponse>> GetProductsAsync(
            int? categoryId,
            CancellationToken cancellationToken);

        Task<SportswearProductResponse?> GetProductByIdAsync(
            int id,
            CancellationToken cancellationToken);
    }
}
