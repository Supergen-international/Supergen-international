
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [Route("api/admin/kits")]
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Authorize]
    public class KitController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IWebHostEnvironment _environment;
        private readonly ActivityLogService _activityLogService;
        private readonly CatalogChangeNotifier _catalogChangeNotifier;

        public KitController(
            ApplicationDbContext context,
            ActivityLogService activityLogService,
            IWebHostEnvironment environment,
            CatalogChangeNotifier catalogChangeNotifier)
        {
            _context = context;
            _activityLogService = activityLogService;
            _environment = environment;
            _catalogChangeNotifier = catalogChangeNotifier;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var kits = await _context.Kits
                .AsNoTracking()
                .Include(k => k.Category)
                .OrderByDescending(k => k.CreatedAt)
                .Select(k => new
                {
                    k.Id,
                    k.Name,
                    k.Description,
                    k.Price,
                    k.StockQuantity,
                    k.ImagePath,
                    k.IsAvailable,
                    k.IsPublished,
                    k.CategoryId,
                    CategoryName = k.Category!.Name,
                    k.CreatedAt,
                    k.UpdatedAt
                })
                .ToListAsync();

            return Ok(kits);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var kit = await _context.Kits
                .AsNoTracking()
                .Where(k => k.Id == id)
                .Select(k => new
                {
                    k.Id,
                    k.Name,
                    k.Description,
                    k.Price,
                    k.StockQuantity,
                    k.ImagePath,
                    k.IsAvailable,
                    k.IsPublished,
                    k.CategoryId,
                    CategoryName = k.Category!.Name,
                    k.CreatedAt,
                    k.UpdatedAt
                })
                .FirstOrDefaultAsync();

            if (kit == null)
                return NotFound("Kit not found.");

            return Ok(kit);
        }

        [HttpPost]
        public async Task<IActionResult> Create(KitRequest request)
        {
            var categoryExists = await _context.KitCategories
                .AnyAsync(c => c.Id == request.CategoryId);

            if (!categoryExists)
                return BadRequest("Selected category does not exist.");

            var kit = new Kit
            {
                Name = request.Name.Trim(),
                Description = request.Description.Trim(),
                Price = request.Price,
                StockQuantity = request.StockQuantity,
                CategoryId = request.CategoryId,
                IsAvailable = request.IsAvailable,
                IsPublished = request.IsPublished,
                CreatedAt = DateTime.UtcNow
            };

            _context.Kits.Add(kit);
            await _context.SaveChangesAsync();

            _catalogChangeNotifier.NotifyCatalogChanged();

            await _activityLogService.LogAsync(
                "Created Kit",
                $"Created kit: {kit.Name}");

            return Ok(kit);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, KitRequest request)
        {
            var kit = await _context.Kits.FindAsync(id);

            if (kit == null)
                return NotFound("Kit not found.");

            var categoryExists = await _context.KitCategories
                .AnyAsync(c => c.Id == request.CategoryId);

            if (!categoryExists)
                return BadRequest("Selected category does not exist.");

            kit.Name = request.Name.Trim();
            kit.Description = request.Description.Trim();
            kit.Price = request.Price;
            kit.StockQuantity = request.StockQuantity;
            kit.CategoryId = request.CategoryId;
            kit.IsAvailable = request.IsAvailable;
            kit.IsPublished = request.IsPublished;
            kit.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            _catalogChangeNotifier.NotifyCatalogChanged();

            await _activityLogService.LogAsync(
                "Updated Kit",
                $"Updated kit: {kit.Name}");

            return Ok(kit);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var kit = await _context.Kits.FindAsync(id);

            if (kit == null)
                return NotFound("Kit not found.");

            var orderItems = await _context.OrderItems
                .Where(item => item.KitId == id)
                .ToListAsync();

            var affectedOrderIds = orderItems
                .Select(item => item.OrderId)
                .Distinct()
                .ToList();

            var purchaseRequests = await _context.SportswearPurchaseRequests
                .Where(request => request.KitId == id)
                .ToListAsync();

            await using var transaction =
                await _context.Database.BeginTransactionAsync();

            _context.OrderItems.RemoveRange(orderItems);
            _context.SportswearPurchaseRequests.RemoveRange(purchaseRequests);
            _context.Kits.Remove(kit);

            await _context.SaveChangesAsync();

            if (affectedOrderIds.Count > 0)
            {
                var remainingTotals = await _context.OrderItems
                    .Where(item => affectedOrderIds.Contains(item.OrderId))
                    .GroupBy(item => item.OrderId)
                    .Select(group => new
                    {
                        OrderId = group.Key,
                        TotalAmount = group.Sum(item => item.Subtotal)
                    })
                    .ToDictionaryAsync(
                        item => item.OrderId,
                        item => item.TotalAmount);

                var affectedOrders = await _context.Orders
                    .Where(order => affectedOrderIds.Contains(order.Id))
                    .ToListAsync();

                foreach (var order in affectedOrders)
                {
                    order.TotalAmount = remainingTotals.TryGetValue(
                        order.Id, out var total) ? total : 0;

                    order.UpdatedAt = DateTime.UtcNow;
                }

                await _context.SaveChangesAsync();
            }

            await transaction.CommitAsync();

            _catalogChangeNotifier.NotifyCatalogChanged();

            await _activityLogService.LogAsync(
                "Deleted Kit",
                $"Permanently deleted kit: {kit.Name}");

            return Ok(new
            {
                message = "Kit and its dependent order data were permanently deleted. Remaining order totals were updated."
            });
        }

        [HttpPost("{id}/image")]
        [Consumes("multipart/form-data")]
        public async Task<IActionResult> UploadImage(int id, IFormFile file)
        {
            var kit = await _context.Kits.FindAsync(id);

            if (kit == null)
                return NotFound("Kit not found.");

            if (file == null || file.Length == 0)
                return BadRequest("Please select an image.");

            const long maxFileSize = 5 * 1024 * 1024;

            if (file.Length > maxFileSize)
                return BadRequest("Image must not exceed 5 MB.");

            var allowedTypes = new Dictionary<string, string>
            {
                { ".jpg", "image/jpeg" },
                { ".jpeg", "image/jpeg" },
                { ".png", "image/png" },
                { ".webp", "image/webp" }
            };

            var extension = Path.GetExtension(file.FileName)
                .ToLowerInvariant();

            if (!allowedTypes.TryGetValue(extension, out var contentType) ||
                file.ContentType != contentType)
            {
                return BadRequest("Only JPG, PNG and WEBP images are allowed.");
            }

            var uploadsFolder = Path.Combine(
                _environment.WebRootPath ??
                Path.Combine(_environment.ContentRootPath, "wwwroot"),
                "uploads",
                "kits");

            Directory.CreateDirectory(uploadsFolder);

            var fileName = $"{Guid.NewGuid()}{extension}";
            var filePath = Path.Combine(uploadsFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            kit.ImagePath = $"/uploads/kits/{fileName}";
            kit.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            _catalogChangeNotifier.NotifyCatalogChanged();

            await _activityLogService.LogAsync(
                "Uploaded Kit Image",
                $"Uploaded image for kit: {kit.Name}");

            return Ok(new
            {
                message = "Kit image uploaded successfully.",
                imagePath = kit.ImagePath
            });
        }

        [HttpDelete("{id}/image")]
        public async Task<IActionResult> DeleteImage(int id)
        {
            var kit = await _context.Kits.FindAsync(id);

            if (kit == null)
                return NotFound("Kit not found.");

            if (string.IsNullOrWhiteSpace(kit.ImagePath))
                return BadRequest("This kit has no image.");

            var imagePath = kit.ImagePath;

            var uploadsFolder = Path.Combine(
                _environment.WebRootPath ??
                Path.Combine(_environment.ContentRootPath, "wwwroot"),
                "uploads",
                "kits");

            var fileName = Path.GetFileName(imagePath);

            if (imagePath.StartsWith(
                "/uploads/kits/",
                StringComparison.OrdinalIgnoreCase))
            {
                var fullPath = Path.Combine(uploadsFolder, fileName);

                if (System.IO.File.Exists(fullPath))
                    System.IO.File.Delete(fullPath);
            }

            kit.ImagePath = null;
            kit.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            _catalogChangeNotifier.NotifyCatalogChanged();

            await _activityLogService.LogAsync(
                "Deleted Kit Image",
                $"Deleted image for kit: {kit.Name}");

            return Ok(new
            {
                message = "Kit image deleted successfully."
            });
        }
    }
}
