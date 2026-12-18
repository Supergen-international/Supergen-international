using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;

namespace Supergen.API.Controllers;

[ApiController, AllowAnonymous, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[Route("api/sponsorships")]
public sealed class PublicSponsorshipsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    public PublicSponsorshipsController(ApplicationDbContext context) => _context = context;

    [HttpGet]
    public async Task<IActionResult> GetPublished(CancellationToken cancellationToken) =>
        Ok(await _context.Sponsorships.AsNoTracking().Where(x => x.IsPublished)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new { x.Id, x.SponsorName, x.SponsorshipType, x.Description, x.WebsiteUrl, x.LogoPath })
            .ToListAsync(cancellationToken));
}
