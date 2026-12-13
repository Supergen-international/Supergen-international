
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Route("api/admin/applications")]
    [Authorize]
    public class ApplicationController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;

        public ApplicationController(
    ApplicationDbContext context,
    ActivityLogService activityLogService)
{
    _context = context;
    _activityLogService = activityLogService;
}

        // Get all applications
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var applications = await _context.Applications
                .Include(a => a.Candidate)
                .Include(a => a.Scholarship)
                .Include(a => a.Video)
                .OrderByDescending(a => a.SubmittedAt)
                .Select(a => new
                {
                    a.Id,
                    a.Status,
                    a.AdminNotes,
                    a.SubmittedAt,

                    Candidate = a.Candidate == null ? null : new
                    {
                        a.Candidate.Id,
                        a.Candidate.FullName,
                        a.Candidate.Email,
                        a.Candidate.PhoneNumber,
                        a.Candidate.Country
                    },

                    Scholarship = a.Scholarship == null ? null : new
                    {
                        a.Scholarship.Id,
                        a.Scholarship.Title
                    },

                    Video = a.Video == null ? null : new
                    {
                        a.Video.Id,
                        a.Video.FileName,
                        a.Video.ContentType,
                        a.Video.FileSize
                    }
                })
                .ToListAsync();

            return Ok(applications);
        }

        // Get application by ID
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var application = await _context.Applications
                .Include(a => a.Candidate)
                .Include(a => a.Scholarship)
                .Include(a => a.Video)
                .FirstOrDefaultAsync(a => a.Id == id);

            if (application == null)
                return NotFound(new { message = "Application not found." });

            return Ok(application);
        }

        // Filter applications by status
        [HttpGet("status/{status}")]
        public async Task<IActionResult> GetByStatus(string status)
        {
            var allowedStatuses = new[] { "Pending", "Approved", "Rejected" };

            if (!allowedStatuses.Contains(status, StringComparer.OrdinalIgnoreCase))
                return BadRequest(new { message = "Invalid application status." });

            var applications = await _context.Applications
                .Where(a => a.Status.ToLower() == status.ToLower())
                .Include(a => a.Candidate)
                .Include(a => a.Scholarship)
                .OrderByDescending(a => a.SubmittedAt)
                .ToListAsync();

            return Ok(applications);
        }

        // Approve application
        [HttpPatch("{id:int}/approve")]
        public async Task<IActionResult> Approve(int id, [FromBody] string? adminNotes)
        {
            var application = await _context.Applications.FindAsync(id);

            if (application == null)
                return NotFound(new { message = "Application not found." });

            if (application.Status != "Pending")
                return BadRequest(new { message = "Only pending applications can be approved." });
application.Status = "Approved";
application.AdminNotes = adminNotes;

await _context.SaveChangesAsync();

await _activityLogService.LogAsync(
    "Approved Application",
    $"Approved application ID: {application.Id}"
);

return Ok(new { message = "Application approved successfully." });
        }

        // Reject application
        [HttpPatch("{id:int}/reject")]
        public async Task<IActionResult> Reject(int id, [FromBody] string? adminNotes)
        {
            var application = await _context.Applications.FindAsync(id);

            if (application == null)
                return NotFound(new { message = "Application not found." });

            if (application.Status != "Pending")
                return BadRequest(new { message = "Only pending applications can be rejected." });

            application.Status = "Rejected";
application.AdminNotes = adminNotes;

await _context.SaveChangesAsync();

await _activityLogService.LogAsync(
    "Rejected Application",
    $"Rejected application ID: {application.Id}"
);

return Ok(new { message = "Application rejected successfully." });
    }
}
}
