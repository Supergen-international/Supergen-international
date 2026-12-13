
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Services;
using Microsoft.AspNetCore.Authorization;

namespace Supergen.API.Controllers
{
    [Authorize]
    [AutoValidateAntiforgeryToken]
    [ApiController]
    [Route("api/admin/scholarships")]
    public class ScholarshipController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;

        public ScholarshipController(
    ApplicationDbContext context,
    ActivityLogService activityLogService)
{
    _context = context;
    _activityLogService = activityLogService;
}
        // Get all scholarships
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var scholarships = await _context.Scholarships
                .OrderByDescending(s => s.CreatedAt)
                .ToListAsync();

            return Ok(scholarships);
        }

        // Get scholarship by ID
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var scholarship = await _context.Scholarships.FindAsync(id);

            if (scholarship == null)
                return NotFound(new { message = "Scholarship not found." });

            return Ok(scholarship);
        }

        // Create scholarship
        [HttpPost]
        public async Task<IActionResult> Create(Scholarship scholarship)
        {
            scholarship.Id = 0;
            scholarship.CreatedAt = DateTime.UtcNow;

            _context.Scholarships.Add(scholarship);
            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
    "Created Scholarship",
    $"Created scholarship: {scholarship.Title}"
);
await _activityLogService.LogAsync(
    "Updated Scholarship",
    $"Updated scholarship: {scholarship.Title}"
);
await _activityLogService.LogAsync(
    "Deleted Scholarship",
    $"Deleted scholarship: {scholarship.Title}"
);
await _activityLogService.LogAsync(
    "Opened Scholarship",
    $"Opened scholarship: {scholarship.Title}"
);
await _activityLogService.LogAsync(
    "Closed Scholarship",
    $"Closed scholarship: {scholarship.Title}"
);

            return CreatedAtAction(
                nameof(GetById),
                new { id = scholarship.Id },
                scholarship
            );
        }

        // Update scholarship
        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, Scholarship updatedScholarship)
        {
            var scholarship = await _context.Scholarships.FindAsync(id);

            if (scholarship == null)
                return NotFound(new { message = "Scholarship not found." });

            scholarship.Title = updatedScholarship.Title;
            scholarship.Description = updatedScholarship.Description;
            scholarship.Deadline = updatedScholarship.Deadline;
            scholarship.IsOpen = updatedScholarship.IsOpen;

            await _context.SaveChangesAsync();

            return Ok(scholarship);
        }

        // Delete scholarship
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var scholarship = await _context.Scholarships
                .Include(s => s.Applications)
                .FirstOrDefaultAsync(s => s.Id == id);

            if (scholarship == null)
                return NotFound(new { message = "Scholarship not found." });

            if (scholarship.Applications.Any())
                return BadRequest(new
                {
                    message = "Cannot delete a scholarship that has applications. Close it instead."
                });

            _context.Scholarships.Remove(scholarship);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Scholarship deleted successfully." });
        }

        // Open scholarship
        [HttpPatch("{id:int}/open")]
        public async Task<IActionResult> Open(int id)
        {
            var scholarship = await _context.Scholarships.FindAsync(id);

            if (scholarship == null)
                return NotFound(new { message = "Scholarship not found." });

            scholarship.IsOpen = true;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Scholarship opened successfully." });
        }

        // Close scholarship
        [HttpPatch("{id:int}/close")]
        public async Task<IActionResult> Close(int id)
        {
            var scholarship = await _context.Scholarships.FindAsync(id);

            if (scholarship == null)
                return NotFound(new { message = "Scholarship not found." });

            scholarship.IsOpen = false;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Scholarship closed successfully." });
        }
    }
}
