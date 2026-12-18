using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;

namespace Supergen.API.Controllers;

[AllowAnonymous]
[ApiController]
[Route("api/international-partners")]
public class PublicInternationalPartnersController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public PublicInternationalPartnersController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetPublished(CancellationToken cancellationToken)
    {
        var partners = await _context.InternationalPartners
            .AsNoTracking()
            .Where(partner => partner.IsPublished)
            .OrderByDescending(partner => partner.CreatedAt)
            .Select(partner => new
            {
                partner.Id,
                partner.OrganizationName,
                partner.Country,
                partner.Description,
                partner.PartnershipType,
                partner.LogoPath,
                partner.WebsiteUrl
            })
            .ToListAsync(cancellationToken);

        return Ok(partners);
    }
}
