using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;

namespace Supergen.API.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/tracking")]
public sealed class CustomerTrackingController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    public CustomerTrackingController(ApplicationDbContext context) => _context = context;

    [HttpGet]
    public async Task<IActionResult> Get([FromQuery] string email, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(email)) return BadRequest(new { message = "Email is required." });
        var normalized = email.Trim();
        Response.Headers.CacheControl = "no-store, no-cache";
        var orders = await _context.SportswearPurchaseRequests.AsNoTracking()
            .Where(o => o.Email != null && o.Email.ToLower() == normalized.ToLower()).OrderByDescending(o => o.CreatedAtUtc)
            .Select(o => new TrackingItem(o.Id, "Order", o.Kit != null ? o.Kit.Name : "Sportswear order", o.Status, null, o.CreatedAtUtc, o.Quantity)).ToListAsync(cancellationToken);
        var applications = await _context.Applications.AsNoTracking().Include(a => a.Candidate).Include(a => a.Scholarship)
            .Where(a => a.Candidate != null && a.Candidate.Email != null && a.Candidate.Email.ToLower() == normalized.ToLower()).OrderByDescending(a => a.SubmittedAt)
            .Select(a => new TrackingItem(a.Id, "Scholarship application", a.Scholarship != null ? a.Scholarship.Title : "Academy application", a.Status, a.AdminNotes, a.SubmittedAt, null)).ToListAsync(cancellationToken);
        return Ok(orders.Concat(applications).OrderByDescending(x => x.CreatedAt));
    }

    private sealed record TrackingItem(int Id, string Type, string Title, string Status, string? Reason, DateTime CreatedAt, int? Quantity);
}
