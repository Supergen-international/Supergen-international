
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
            var category = await _context.KitCategories
                .Include(c => c.Kits)
                .FirstOrDefaultAsync(c => c.Id == id);

            if (category == null)
                return NotFound("Kit category not found.");

            var kitIds = category.Kits.Select(kit => kit.Id).ToArray();
            var kitCount = category.Kits.Count;
            var purchaseRequests = kitIds.Length == 0
                ? new List<SportswearPurchaseRequest>()
                : await _context.SportswearPurchaseRequests
                    .Where(request => kitIds.Contains(request.KitId))
                    .ToListAsync();
            var orderItems = kitIds.Length == 0
                ? new List<OrderItem>()
                : await _context.OrderItems
                    .Where(item => kitIds.Contains(item.KitId))
                    .ToListAsync();

            var affectedOrderIds = orderItems
                .Select(item => item.OrderId)
                .Distinct()
                .ToArray();
            var orders = affectedOrderIds.Length == 0
                ? new List<Order>()
                : await _context.Orders
                    .Where(order => affectedOrderIds.Contains(order.Id))
                    .ToListAsync();

            foreach (var order in orders)
            {
                order.TotalAmount -= orderItems
                    .Where(item => item.OrderId == order.Id)
                    .Sum(item => item.Subtotal);
                order.UpdatedAt = DateTime.UtcNow;
            }

            _context.OrderItems.RemoveRange(orderItems);
            _context.SportswearPurchaseRequests.RemoveRange(purchaseRequests);
            _context.Kits.RemoveRange(category.Kits);
            _context.KitCategories.Remove(category);
            await _context.SaveChangesAsync();
            _catalogChangeNotifier.NotifyCatalogChanged();

            await _activityLogService.LogAsync(
                "Deleted Kit Category",
                $"Deleted kit category: {category.Name}, {kitCount} kits, and {orderItems.Count} order lines.");

            return Ok(new
            {
                message = "Kit category and assigned data deleted successfully.",
                deletedKitCount = kitCount,
                deletedOrderLineCount = orderItems.Count
            });
        }
    }
}
