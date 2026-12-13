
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

        public KitCategoryController(
            ApplicationDbContext context,
            ActivityLogService activityLogService)
        {
            _context = context;
            _activityLogService = activityLogService;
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
                Description = request.Description
            };

            _context.KitCategories.Add(category);
            await _context.SaveChangesAsync();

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

            await _context.SaveChangesAsync();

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

            if (category.Kits.Any())
                return BadRequest(
                    "Cannot delete a category that contains kits.");

            _context.KitCategories.Remove(category);
            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Deleted Kit Category",
                $"Deleted kit category: {category.Name}");

            return Ok("Kit category deleted successfully.");
        }
    }
}
