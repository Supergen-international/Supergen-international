
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;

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
            var logs = await _context.ActivityLogs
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
