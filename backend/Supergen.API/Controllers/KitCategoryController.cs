
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [Route("api/admin/kit-categories")]
    [ApiController]
    [Authorize]
    [AutoValidateAntiforgeryToken]
    public class KitCategoryController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;
        private readonly CatalogChangeNotifier _catalogChangeNotifier;

        public KitCategoryController(
            ApplicationDbContext context,
            ActivityLogService activityLogService,
            CatalogChangeNotifier catalogChangeNotifier)
        {
            _context = context;
            _activityLogService = activityLogService;
            _catalogChangeNotifier = catalogChangeNotifier;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var categories = await _context.KitCategories
                .AsNoTracking()
                .OrderBy(c => c.Name)
                .ToListAsync();

            return Ok(categories);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var category = await _context.KitCategories
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == id);

            if (category == null)
                return NotFound("Kit category not found.");

            return Ok(category);
        }

        [HttpPost]
        public async Task<IActionResult> Create(
            KitCategoryRequest request)
        {
            var name = request.Name.Trim();

            if (await _context.KitCategories
                .AnyAsync(c => c.Name.ToLower() == name.ToLower()))
            {
                return Conflict("This category already exists.");
            }

            var category = new KitCategory
            {
                Name = name,
                Description = request.Description,
                IsActive = request.IsActive ?? true
            };

            _context.KitCategories.Add(category);
            await _context.SaveChangesAsync();
            _catalogChangeNotifier.NotifyCatalogChanged();

            await _activityLogService.LogAsync(
                "Created Kit Category",
                $"Created kit category: {category.Name}");

            return Ok(category);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(
            int id, KitCategoryRequest request)
        {
            var category = await _context.KitCategories
                .FindAsync(id);

            if (category == null)
                return NotFound("Kit category not found.");

            var name = request.Name.Trim();

            if (await _context.KitCategories.AnyAsync(c =>
                c.Id != id &&
                c.Name.ToLower() == name.ToLower()))
            {
                return Conflict("This category already exists.");
            }

            category.Name = name;
            category.Description = request.Description;
            if (request.IsActive.HasValue)
            {
                category.IsActive = request.IsActive.Value;
            }

            await _context.SaveChangesAsync();
            _catalogChangeNotifier.NotifyCatalogChanged();

            await _activityLogService.LogAsync(
                "Updated Kit Category",
                $"Updated kit category: {category.Name}");

            return Ok(category);
        }

       [HttpDelete("{id}")]
public async Task<IActionResult> Delete(int id)
{
    await using var transaction =
        await _context.Database.BeginTransactionAsync();

    try
    {
        var category = await _context.KitCategories
            .Include(c => c.Kits)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (category == null)
            return NotFound("Kit category not found.");

        var kitIds = category.Kits
            .Select(k => k.Id)
            .ToArray();

        var kitCount = kitIds.Length;

        if (kitCount > 0)
        {
            // Preserve order history and disconnect deleted kits.
            var orderItems = await _context.OrderItems
                .Where(item => item.KitId.HasValue &&
                               kitIds.Contains(item.KitId.Value))
                .ToListAsync();

            foreach (var item in orderItems)
            {
                if (string.IsNullOrWhiteSpace(item.KitName))
                {
                    item.KitName = category.Kits
                        .First(k => k.Id == item.KitId)
                        .Name;
                }

                item.KitId = null;
            }

            // Preserve customer purchase requests.
            var purchaseRequests =
                await _context.SportswearPurchaseRequests
                    .Where(request =>
                        request.KitId.HasValue &&
                        kitIds.Contains(request.KitId.Value))
                    .ToListAsync();

            foreach (var request in purchaseRequests)
            {
                var kit = category.Kits
                    .First(k => k.Id == request.KitId);

                request.KitName = kit.Name;
                request.KitId = null;
            }

            // Delete the kits.
            _context.Kits.RemoveRange(category.Kits);
        }

        // Delete the category.
        _context.KitCategories.Remove(category);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        _catalogChangeNotifier.NotifyCatalogChanged();

        await _activityLogService.LogAsync(
            "Deleted Kit Category",
            $"Deleted category: {category.Name}, " +
            $"{kitCount} kits. Historical orders and purchase requests preserved.");

        return Ok(new
        {
            message = "Category and assigned kits deleted successfully. Historical records were preserved.",
            deletedKitCount = kitCount
        });
    }
    catch (Exception)
    {
        await transaction.RollbackAsync();
        throw;
    }
}
        }
    }

