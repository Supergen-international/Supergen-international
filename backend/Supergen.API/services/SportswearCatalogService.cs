using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;

namespace Supergen.API.Services
{
    public sealed class SportswearCatalogService : ISportswearCatalogService
    {
        private readonly ApplicationDbContext _context;

        public SportswearCatalogService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IReadOnlyList<SportswearCategoryResponse>> GetCategoriesAsync(
            CancellationToken cancellationToken)
        {
            return await _context.KitCategories
                .AsNoTracking()
                .Where(category => category.IsActive)
                .OrderBy(category => category.Name)
                .Select(category => new SportswearCategoryResponse(
                    category.Id,
                    category.Name,
                    category.Description ?? string.Empty,
                    category.IsActive))
                .ToListAsync(cancellationToken);
        }

        public async Task<IReadOnlyList<SportswearProductResponse>> GetProductsAsync(
            int? categoryId,
            CancellationToken cancellationToken)
        {
            var query = GetActiveProductsQuery();
            if (categoryId.HasValue)
            {
                query = query.Where(product => product.CategoryId == categoryId.Value);
            }

            var products = await query
                .OrderBy(product => product.Name)
                .ToListAsync(cancellationToken);

            return products.Select(MapProduct).ToList();
        }

        public async Task<SportswearProductResponse?> GetProductByIdAsync(
            int id,
            CancellationToken cancellationToken)
        {
            var product = await GetActiveProductsQuery()
                .FirstOrDefaultAsync(product => product.Id == id, cancellationToken);

            if (product is null)
            {
                return null;
            }

            return MapProduct(product);
        }

        private IQueryable<Kit> GetActiveProductsQuery()
        {
            return _context.Kits
                .AsNoTracking()
                .Include(product => product.Category)
                .Where(product =>
                    product.IsAvailable &&
                    product.IsPublished &&
                    product.Category != null &&
                    product.Category.IsActive);
        }

        private static SportswearProductResponse MapProduct(Kit product)
        {
            return new SportswearProductResponse(
                product.Id,
                product.Name,
                product.Description,
                product.ImagePath ?? string.Empty,
                product.ImagePath ?? string.Empty,
                product.CategoryId,
                product.Category!.Name,
                true);
        }
    }
}
