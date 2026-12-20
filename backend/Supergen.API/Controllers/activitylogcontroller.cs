
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using System.Security.Claims;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Route("api/admin/activity-logs")]
    [Authorize]
    public class ActivityLogController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public ActivityLogController(ApplicationDbContext context)
        {
            _context = context;
        }

        // Get all activity logs
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            Response.Headers.CacheControl = "no-store, no-cache, must-revalidate";
            Response.Headers.Pragma = "no-cache";
            var query = _context.ActivityLogs.AsQueryable();
            var role = User.FindFirstValue(ClaimTypes.Role)?.ToLowerInvariant() ?? "administrator";
            if (role.Contains("academy") || role.Contains("scholarship"))
                query = query.Where(log => log.Action.Contains("Application") || log.Action.Contains("Candidate") || log.Action.Contains("Scholarship"));
            else if (role.Contains("operation") || role.Contains("sport"))
                query = query.Where(log => log.Action.Contains("Kit") || log.Action.Contains("Order") || log.Action.Contains("Competition") || log.Action.Contains("Team") || log.Action.Contains("Match"));
            else if (role.Contains("relation") || role.Contains("sponsor"))
                query = query.Where(log => log.Action.Contains("International") || log.Action.Contains("Sponsor"));
            else if (role != "administrator" && role != "admin" && role != "super admin")
                query = query.Where(log => false);

            var logs = await query
                .Include(log => log.Admin)
                .OrderByDescending(log => log.Timestamp)
                .Select(log => new
                {
                    log.Id,
                    log.Action,
                    log.Details,
                    log.Timestamp,

                    Admin = log.Admin == null ? null : new
                    {
                        log.Admin.Id,
                        log.Admin.FullName,
                        log.Admin.Email
                    }
                })
                .ToListAsync();

            return Ok(logs);
        }

        // Get activity log by ID
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var log = await _context.ActivityLogs
                .Include(log => log.Admin)
                .Where(log => log.Id == id)
                .Select(log => new
                {
                    log.Id,
                    log.Action,
                    log.Details,
                    log.Timestamp,

                    Admin = log.Admin == null ? null : new
                    {
                        log.Admin.Id,
                        log.Admin.FullName,
                        log.Admin.Email
                    }
                })
                .FirstOrDefaultAsync();

            if (log == null)
                return NotFound(new { message = "Activity log not found." });

            return Ok(log);
        }
    }
}
