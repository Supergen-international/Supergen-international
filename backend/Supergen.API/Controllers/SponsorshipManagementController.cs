using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers;

[ApiController, Authorize, AutoValidateAntiforgeryToken]
[Route("api/admin/sponsorships")]
public sealed class SponsorshipManagementController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly ActivityLogService _activityLog;
    private readonly CatalogChangeNotifier _notifier;

    public SponsorshipManagementController(ApplicationDbContext context, ActivityLogService activityLog, CatalogChangeNotifier notifier)
    {
        _context = context;
        _activityLog = activityLog;
        _notifier = notifier;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken) =>
        Ok(await _context.Sponsorships.AsNoTracking().OrderByDescending(x => x.CreatedAt).ToListAsync(cancellationToken));

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] SponsorshipRequest request, CancellationToken cancellationToken)
    {
        var item = new Sponsorship
        {
            SponsorName = request.SponsorName.Trim(), SponsorshipType = request.SponsorshipType.Trim(),
            Description = request.Description.Trim(), WebsiteUrl = Clean(request.WebsiteUrl),
            IsPublished = request.IsPublished, CreatedAt = DateTime.UtcNow
        };
        _context.Sponsorships.Add(item);
        await _context.SaveChangesAsync(cancellationToken);
        await _activityLog.LogAsync("Created Sponsorship", $"Created sponsorship: {item.SponsorName}", cancellationToken);
        _notifier.NotifySponsorshipChanged();
        return Ok(item);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] SponsorshipRequest request, CancellationToken cancellationToken)
    {
        var item = await _context.Sponsorships.FindAsync([id], cancellationToken);
        if (item is null) return NotFound();
        item.SponsorName = request.SponsorName.Trim(); item.SponsorshipType = request.SponsorshipType.Trim();
        item.Description = request.Description.Trim(); item.WebsiteUrl = Clean(request.WebsiteUrl);
        item.IsPublished = request.IsPublished; item.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
        await _activityLog.LogAsync("Updated Sponsorship", $"Updated sponsorship: {item.SponsorName}", cancellationToken);
        _notifier.NotifySponsorshipChanged();
        return Ok(item);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var item = await _context.Sponsorships.FindAsync([id], cancellationToken);
        if (item is null) return NotFound();
        _context.Sponsorships.Remove(item);
        await _context.SaveChangesAsync(cancellationToken);
        await _activityLog.LogAsync("Deleted Sponsorship", $"Deleted sponsorship: {item.SponsorName}", cancellationToken);
        _notifier.NotifySponsorshipChanged();
        return NoContent();
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
