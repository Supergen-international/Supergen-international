
using System.Security.Claims;
using Supergen.API.Data;
using Supergen.API.Models;

namespace Supergen.API.Services
{
    public class ActivityLogService
    {
        private readonly ApplicationDbContext _context;
        private readonly IHttpContextAccessor _httpContextAccessor;

        public ActivityLogService(
            ApplicationDbContext context,
            IHttpContextAccessor httpContextAccessor)
        {
            _context = context;
            _httpContextAccessor = httpContextAccessor;
        }

        public async Task LogAsync(
            string action,
            string? details = null,
            CancellationToken cancellationToken = default)
        {
            var adminIdValue = _httpContextAccessor.HttpContext?
                .User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (!int.TryParse(adminIdValue, out var adminId))
                return;

            var log = new ActivityLog
            {
                AdminId = adminId,
                Action = action,
                Details = details,
                Timestamp = DateTime.UtcNow
            };

            _context.ActivityLogs.Add(log);
            await _context.SaveChangesAsync(cancellationToken);
        }
    }
}
