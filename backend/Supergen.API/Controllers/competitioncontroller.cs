
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [Route("api/admin/competitions")]
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Authorize]
    public class CompetitionController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;

        public CompetitionController(
            ApplicationDbContext context,
            ActivityLogService activityLogService)
        {
            _context = context;
            _activityLogService = activityLogService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var competitions = await _context.Competitions
                .Select(c => new
                {
                    c.Id,
                    c.Name,
                    c.Description,
                    c.CompetitionType,
                    c.Location,
                    c.StartDate,
                    c.EndDate,
                    c.Status,
                    c.IsPublished,
                    c.CreatedAt,
                    c.UpdatedAt,
                    TeamCount = c.CompetitionTeams.Count,
                    MatchCount = c.Matches.Count
                })
                .ToListAsync();

            return Ok(competitions);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var competition = await _context.Competitions
                .Where(c => c.Id == id)
                .Select(c => new
                {
                    c.Id,
                    c.Name,
                    c.Description,
                    c.CompetitionType,
                    c.Location,
                    c.StartDate,
                    c.EndDate,
                    c.Status,
                    c.IsPublished,
                    c.CreatedAt,
                    c.UpdatedAt,
                    Teams = c.CompetitionTeams.Select(ct => new
                    {
                        ct.Team!.Id,
                        ct.Team.Name,
                        ct.Team.Country,
                        ct.Team.LogoPath
                    }),
                    MatchCount = c.Matches.Count
                })
                .FirstOrDefaultAsync();

            if (competition == null)
                return NotFound("Competition not found.");

            return Ok(competition);
        }

        [HttpPost]
        public async Task<IActionResult> Create(
            [FromBody] CompetitionRequest request)
        {
            if (request.EndDate <= request.StartDate)
                return BadRequest("End date must be after start date.");

            var competition = new Competition
            {
                Name = request.Name,
                Description = request.Description,
                CompetitionType = request.CompetitionType,
                Location = request.Location,
                StartDate = request.StartDate,
                EndDate = request.EndDate,
                Status = request.Status,
                IsPublished = request.IsPublished
            };

            _context.Competitions.Add(competition);
            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Created Competition",
                $"Created competition: {competition.Name}");

            return CreatedAtAction(
                nameof(GetById),
                new { id = competition.Id },
                competition);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] CompetitionRequest request)
        {
            var competition = await _context.Competitions.FindAsync(id);

            if (competition == null)
                return NotFound("Competition not found.");

            if (request.EndDate <= request.StartDate)
                return BadRequest("End date must be after start date.");

            competition.Name = request.Name;
            competition.Description = request.Description;
            competition.CompetitionType = request.CompetitionType;
            competition.Location = request.Location;
            competition.StartDate = request.StartDate;
            competition.EndDate = request.EndDate;
            competition.Status = request.Status;
            competition.IsPublished = request.IsPublished;
            competition.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Updated Competition",
                $"Updated competition: {competition.Name}");

            return Ok("Competition updated successfully.");
        }

[HttpDelete("{id}")]
public async Task<IActionResult> Delete(int id)
{
    var competition = await _context.Competitions
        .Include(c => c.Matches)
        .FirstOrDefaultAsync(c => c.Id == id);

    if (competition == null)
        return NotFound("Competition not found.");

    if (competition.Status != "Completed" &&
        competition.Matches.Any())
    {
        return BadRequest(
            "Cannot delete a competition with matches unless it is completed.");
    }

    var competitionName = competition.Name;

    // Remove matches only when the competition is completed.
    if (competition.Status == "Completed")
    {
        _context.Matches.RemoveRange(competition.Matches);
    }

    _context.Competitions.Remove(competition);

    await _context.SaveChangesAsync();

    await _activityLogService.LogAsync(
        "Deleted Competition",
        $"Deleted competition: {competitionName}");

    return Ok("Competition deleted successfully.");
}


        [HttpPost("{competitionId}/teams/{teamId}")]
        public async Task<IActionResult> RegisterTeam(
            int competitionId,
            int teamId)
        {
            var competition = await _context.Competitions
                .FindAsync(competitionId);

            if (competition == null)
                return NotFound("Competition not found.");

            var team = await _context.Teams.FindAsync(teamId);

            if (team == null)
                return NotFound("Team not found.");

            if (!team.IsActive)
                return BadRequest("Cannot register an inactive team.");

            var alreadyRegistered = await _context.CompetitionTeams
                .AnyAsync(ct =>
                    ct.CompetitionId == competitionId &&
                    ct.TeamId == teamId);

            if (alreadyRegistered)
                return BadRequest("This team is already registered in this competition.");

            var registration = new CompetitionTeam
            {
                CompetitionId = competitionId,
                TeamId = teamId
            };

            _context.CompetitionTeams.Add(registration);

            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Registered Team",
                $"Registered {team.Name} in competition: {competition.Name}");

            return Ok("Team registered in competition successfully.");
        }
    }
}
