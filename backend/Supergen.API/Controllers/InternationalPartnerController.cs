
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [Route("api/admin/international-partners")]
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Authorize]
    public class InternationalPartnerController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;
        private readonly IWebHostEnvironment _environment;
        private readonly CatalogChangeNotifier _catalogChangeNotifier;

        public InternationalPartnerController(
            ApplicationDbContext context,
            ActivityLogService activityLogService,
             IWebHostEnvironment environment,
             CatalogChangeNotifier catalogChangeNotifier)
        {
            _context = context;
            _activityLogService = activityLogService;
            _environment = environment;
            _catalogChangeNotifier = catalogChangeNotifier;

        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var partners = await _context.InternationalPartners
                .AsNoTracking()
                .OrderByDescending(p => p.CreatedAt)
                .ToListAsync();

            return Ok(partners);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var partner = await _context.InternationalPartners
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.Id == id);

            if (partner == null)
                return NotFound("International partner not found.");

            return Ok(partner);
        }

        [HttpPost]
        public async Task<IActionResult> Create(
            InternationalPartnerRequest request)
        {
            var organizationName = request.OrganizationName.Trim();
            var country = request.Country.Trim();

            var exists = await _context.InternationalPartners
                .AnyAsync(p =>
                    p.OrganizationName.ToLower() == organizationName.ToLower() &&
                    p.Country.ToLower() == country.ToLower());

            if (exists)
                return Conflict("This partner already exists for this country.");

            var partner = new InternationalPartner
            {
                OrganizationName = organizationName,
                Country = country,
                Description = request.Description.Trim(),
                PartnershipType = request.PartnershipType.Trim(),
                WebsiteUrl = request.WebsiteUrl,
                ContactEmail = request.ContactEmail,
                ContactPhone = request.ContactPhone,
                IsPublished = request.IsPublished,
                CreatedAt = DateTime.UtcNow
            };

            _context.InternationalPartners.Add(partner);
            await _context.SaveChangesAsync();
            _catalogChangeNotifier.NotifyPartnerChanged();

            await _activityLogService.LogAsync(
                "Created International Partner",
                $"Created partner: {partner.OrganizationName}");

            return Ok(partner);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(
            int id, InternationalPartnerRequest request)
        {
            var partner = await _context.InternationalPartners.FindAsync(id);

            if (partner == null)
                return NotFound("International partner not found.");

            var organizationName = request.OrganizationName.Trim();
            var country = request.Country.Trim();

            var exists = await _context.InternationalPartners
                .AnyAsync(p =>
                    p.Id != id &&
                    p.OrganizationName.ToLower() == organizationName.ToLower() &&
                    p.Country.ToLower() == country.ToLower());

            if (exists)
                return Conflict("This partner already exists for this country.");

            partner.OrganizationName = organizationName;
            partner.Country = country;
            partner.Description = request.Description.Trim();
            partner.PartnershipType = request.PartnershipType.Trim();
            partner.WebsiteUrl = request.WebsiteUrl;
            partner.ContactEmail = request.ContactEmail;
            partner.ContactPhone = request.ContactPhone;
            partner.IsPublished = request.IsPublished;
            partner.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            _catalogChangeNotifier.NotifyPartnerChanged();

            await _activityLogService.LogAsync(
                "Updated International Partner",
                $"Updated partner: {partner.OrganizationName}");

            return Ok(partner);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var partner = await _context.InternationalPartners.FindAsync(id);

            if (partner == null)
                return NotFound("International partner not found.");

            _context.InternationalPartners.Remove(partner);
            await _context.SaveChangesAsync();
            _catalogChangeNotifier.NotifyPartnerChanged();

            await _activityLogService.LogAsync(
                "Deleted International Partner",
                $"Deleted partner: {partner.OrganizationName}");

            return Ok("International partner deleted successfully.");
        }
        [HttpPost("{id}/logo")]
[Consumes("multipart/form-data")]
public async Task<IActionResult> UploadLogo(int id, IFormFile file)
{
    var partner = await _context.InternationalPartners.FindAsync(id);

    if (partner == null)
        return NotFound("International partner not found.");

    if (file == null || file.Length == 0)
        return BadRequest("Please select a logo.");

    const long maxFileSize = 5 * 1024 * 1024;

    if (file.Length > maxFileSize)
        return BadRequest("Logo must not exceed 5 MB.");

    var allowedTypes = new Dictionary<string, string>
    {
        { ".jpg", "image/jpeg" },
        { ".jpeg", "image/jpeg" },
        { ".png", "image/png" },
        { ".webp", "image/webp" }
    };

    var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

    if (!allowedTypes.TryGetValue(extension, out var contentType) ||
        file.ContentType != contentType)
    {
        return BadRequest("Only JPG, PNG and WEBP images are allowed.");
    }

    var uploadsFolder = Path.Combine(
        _environment.WebRootPath ?? Path.Combine(_environment.ContentRootPath, "wwwroot"),
        "uploads",
        "international-partners");

    Directory.CreateDirectory(uploadsFolder);

    var fileName = $"{Guid.NewGuid()}{extension}";
    var filePath = Path.Combine(uploadsFolder, fileName);

    using (var stream = new FileStream(filePath, FileMode.Create))
    {
        await file.CopyToAsync(stream);
    }

    partner.LogoPath = $"/uploads/international-partners/{fileName}";
    partner.UpdatedAt = DateTime.UtcNow;

    await _context.SaveChangesAsync();
    _catalogChangeNotifier.NotifyPartnerChanged();

    await _activityLogService.LogAsync(
        "Uploaded Partner Logo",
        $"Uploaded logo for partner: {partner.OrganizationName}");

    return Ok(new
    {
        message = "Partner logo uploaded successfully.",
        logoPath = partner.LogoPath
    });
}

    [HttpDelete("{id}/logo")]
public async Task<IActionResult> DeleteLogo(int id)
{
    var partner = await _context.InternationalPartners.FindAsync(id);

    if (partner == null)
        return NotFound("International partner not found.");

    if (string.IsNullOrWhiteSpace(partner.LogoPath))
        return BadRequest("This partner has no logo.");

    var logoPath = partner.LogoPath;

    var uploadsFolder = Path.Combine(
        _environment.WebRootPath ?? Path.Combine(_environment.ContentRootPath, "wwwroot"),
        "uploads",
        "international-partners");

    var fileName = Path.GetFileName(logoPath);

    if (logoPath.StartsWith(
        "/uploads/international-partners/",
        StringComparison.OrdinalIgnoreCase))
    {
        var fullPath = Path.Combine(uploadsFolder, fileName);

        if (System.IO.File.Exists(fullPath))
            System.IO.File.Delete(fullPath);
    }

    partner.LogoPath = null;
    partner.UpdatedAt = DateTime.UtcNow;

    await _context.SaveChangesAsync();
    _catalogChangeNotifier.NotifyPartnerChanged();

    await _activityLogService.LogAsync(
        "Deleted Partner Logo",
        $"Deleted logo for partner: {partner.OrganizationName}");

    return Ok("Partner logo deleted successfully.");
}
    }
}
