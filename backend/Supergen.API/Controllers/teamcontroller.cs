
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [Route("api/admin/teams")]
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Authorize]
    public class TeamController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;
        private readonly IWebHostEnvironment _environment;

        public TeamController(
            ApplicationDbContext context,
            ActivityLogService activityLogService,
            IWebHostEnvironment environment)
        {
            _context = context;
            _activityLogService = activityLogService;
            _environment = environment;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var teams = await _context.Teams
                .Select(t => new
                {
                    t.Id,
                    t.Name,
                    t.Country,
                    t.Description,
                    t.LogoPath,
                    t.IsActive,
                    t.CreatedAt,
                    t.UpdatedAt,
                    CompetitionCount = t.CompetitionTeams.Count
                })
                .ToListAsync();

            return Ok(teams);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var team = await _context.Teams
                .Where(t => t.Id == id)
                .Select(t => new
                {
                    t.Id,
                    t.Name,
                    t.Country,
                    t.Description,
                    t.LogoPath,
                    t.IsActive,
                    t.CreatedAt,
                    t.UpdatedAt,
                    Competitions = t.CompetitionTeams.Select(ct => new
                    {
                        ct.Competition!.Id,
                        ct.Competition.Name,
                        ct.Competition.CompetitionType,
                        ct.Competition.Status
                    })
                })
                .FirstOrDefaultAsync();

            if (team == null)
                return NotFound("Team not found.");

            return Ok(team);
        }

        [HttpPost]
        public async Task<IActionResult> Create(
            [FromBody] TeamRequest request)
        {
            var exists = await _context.Teams.AnyAsync(t =>
                t.Name.ToLower() == request.Name.ToLower() &&
                t.Country.ToLower() == request.Country.ToLower());

            if (exists)
                return BadRequest("This team already exists in this country.");

            var team = new Team
            {
                Name = request.Name,
                Country = request.Country,
                Description = request.Description,
                IsActive = request.IsActive
            };

            _context.Teams.Add(team);
            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Created Team",
                $"Created team: {team.Name}");

            return CreatedAtAction(
                nameof(GetById),
                new { id = team.Id },
                team);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] TeamRequest request)
        {
            var team = await _context.Teams.FindAsync(id);

            if (team == null)
                return NotFound("Team not found.");

            var exists = await _context.Teams.AnyAsync(t =>
                t.Id != id &&
                t.Name.ToLower() == request.Name.ToLower() &&
                t.Country.ToLower() == request.Country.ToLower());

            if (exists)
                return BadRequest("Another team with this name already exists in this country.");

            team.Name = request.Name;
            team.Country = request.Country;
            team.Description = request.Description;
            team.IsActive = request.IsActive;
            team.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Updated Team",
                $"Updated team: {team.Name}");

            return Ok("Team updated successfully.");
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var team = await _context.Teams
                .Include(t => t.CompetitionTeams)
                .FirstOrDefaultAsync(t => t.Id == id);

            if (team == null)
                return NotFound("Team not found.");

            var hasMatches = await _context.Matches.AnyAsync(m =>
                m.HomeTeamId == id || m.AwayTeamId == id);

            if (team.CompetitionTeams.Any() || hasMatches)
                return BadRequest(
                    "Cannot delete a team that is participating in competitions or matches.");

            _context.Teams.Remove(team);
            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Deleted Team",
                $"Deleted team: {team.Name}");

            return Ok("Team deleted successfully.");
        }

        [HttpPost("{id}/logo")]
        public async Task<IActionResult> UploadLogo(
            int id,
            IFormFile file)
        {
            var team = await _context.Teams.FindAsync(id);

            if (team == null)
                return NotFound("Team not found.");

            if (file == null || file.Length == 0)
                return BadRequest("Please select a logo.");

            var allowedExtensions = new[]
            {
                ".jpg", ".jpeg", ".png", ".webp"
            };

            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

            if (!allowedExtensions.Contains(extension))
                return BadRequest("Only JPG, JPEG, PNG and WEBP files are allowed.");

            if (file.Length > 5 * 1024 * 1024)
                return BadRequest("Logo size cannot exceed 5MB.");

            var uploadsFolder = Path.Combine(
                _environment.WebRootPath ?? Path.Combine(_environment.ContentRootPath, "wwwroot"),
                "uploads",
                "teams");

            Directory.CreateDirectory(uploadsFolder);

            var fileName = $"{Guid.NewGuid()}{extension}";
            var filePath = Path.Combine(uploadsFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            team.LogoPath = $"/uploads/teams/{fileName}";
            team.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Uploaded Team Logo",
                $"Uploaded logo for team: {team.Name}");

            return Ok(new
            {
                message = "Team logo uploaded successfully.",
                logoPath = team.LogoPath
            });
        }

        [HttpDelete("{id}/logo")]
        public async Task<IActionResult> DeleteLogo(int id)
        {
            var team = await _context.Teams.FindAsync(id);

            if (team == null)
                return NotFound("Team not found.");

            if (string.IsNullOrWhiteSpace(team.LogoPath))
                return BadRequest("This team has no logo.");

            var uploadsFolder = Path.Combine(
                _environment.WebRootPath ?? Path.Combine(_environment.ContentRootPath, "wwwroot"),
                "uploads",
                "teams");

            var fileName = Path.GetFileName(team.LogoPath);

            if (team.LogoPath.StartsWith(
                "/uploads/teams/",
                StringComparison.OrdinalIgnoreCase))
            {
                var fullPath = Path.Combine(uploadsFolder, fileName);

                if (System.IO.File.Exists(fullPath))
                    System.IO.File.Delete(fullPath);
            }

            team.LogoPath = null;
            team.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Deleted Team Logo",
                $"Deleted logo for team: {team.Name}");

            return Ok("Team logo deleted successfully.");
        }
    }
}
