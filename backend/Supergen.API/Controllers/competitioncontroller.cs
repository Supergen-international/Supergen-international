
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
        private readonly CatalogChangeNotifier _catalogChangeNotifier;

        public CompetitionController(
            ApplicationDbContext context,
            ActivityLogService activityLogService,
            CatalogChangeNotifier catalogChangeNotifier)
        {
            _context = context;
            _activityLogService = activityLogService;
            _catalogChangeNotifier = catalogChangeNotifier;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var competitions = await _context.Competitions
                .AsNoTracking()
                .Include(c => c.CompetitionTeams)
                    .ThenInclude(ct => ct.Team)
                .Include(c => c.Matches)
                .ToListAsync();

            return Ok(competitions.Select(c => new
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
                TeamIds = c.CompetitionTeams.Select(ct => ct.TeamId).ToArray(),
                Teams = c.CompetitionTeams
                    .Where(ct => ct.Team != null)
                    .Select(ct => new
                    {
                        ct.Team!.Id,
                        ct.Team.Name,
                        ct.Team.Country
                    })
                    .ToArray(),
                TeamCount = c.CompetitionTeams.Count,
                MatchCount = c.Matches.Count
            }));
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

            var (teams, teamError) = await ValidateSelectedTeamsAsync(
                request.TeamIds ?? new List<int>());
            if (teamError != null)
                return BadRequest(teamError);

            var competition = new Competition
            {
                Name = request.Name,
                Description = request.Description,
                CompetitionType = request.CompetitionType,
                Location = request.Location,
                StartDate = request.StartDate,
                EndDate = request.EndDate,
                Status = request.Status,
                IsPublished = request.IsPublished,
                CompetitionTeams = teams.Select(team => new CompetitionTeam
                {
                    TeamId = team.Id
                }).ToList()
            };

            _context.Competitions.Add(competition);
            await _context.SaveChangesAsync();
            _catalogChangeNotifier.NotifyCompetitionChanged();

            await _activityLogService.LogAsync(
                "Created Competition",
                $"Created competition: {competition.Name}");

            return CreatedAtAction(
                nameof(GetById),
                new { id = competition.Id },
                new { id = competition.Id });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] CompetitionRequest request)
        {
            var competition = await _context.Competitions
                .Include(c => c.CompetitionTeams)
                .FirstOrDefaultAsync(c => c.Id == id);

            if (competition == null)
                return NotFound("Competition not found.");

            if (request.EndDate <= request.StartDate)
                return BadRequest("End date must be after start date.");

            var currentTeamIds = competition.CompetitionTeams
                .Select(ct => ct.TeamId)
                .ToArray();
            var (teams, teamError) = await ValidateSelectedTeamsAsync(
                (IReadOnlyCollection<int>?)request.TeamIds ?? currentTeamIds,
                currentTeamIds);
            if (teamError != null)
                return BadRequest(teamError);

            var selectedTeamIds = teams.Select(team => team.Id).ToHashSet();
            var removedTeamIds = currentTeamIds
                .Where(teamId => !selectedTeamIds.Contains(teamId))
                .ToArray();

            if (removedTeamIds.Length > 0 &&
                await _context.Matches.AnyAsync(match =>
                    match.CompetitionId == id &&
                    (removedTeamIds.Contains(match.HomeTeamId) ||
                     removedTeamIds.Contains(match.AwayTeamId))))
            {
                return BadRequest(
                    "A team cannot be removed from a competition after it has been assigned to a match.");
            }

            competition.Name = request.Name;
            competition.Description = request.Description;
            competition.CompetitionType = request.CompetitionType;
            competition.Location = request.Location;
            competition.StartDate = request.StartDate;
            competition.EndDate = request.EndDate;
            competition.Status = request.Status;
            competition.IsPublished = request.IsPublished;
            competition.UpdatedAt = DateTime.UtcNow;

            _context.CompetitionTeams.RemoveRange(
                competition.CompetitionTeams.Where(ct =>
                    !selectedTeamIds.Contains(ct.TeamId)));

            var existingTeamIds = currentTeamIds.ToHashSet();
            foreach (var team in teams.Where(team =>
                         !existingTeamIds.Contains(team.Id)))
            {
                competition.CompetitionTeams.Add(new CompetitionTeam
                {
                    CompetitionId = competition.Id,
                    TeamId = team.Id
                });
            }

            await _context.SaveChangesAsync();
            _catalogChangeNotifier.NotifyCompetitionChanged();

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
    _catalogChangeNotifier.NotifyCompetitionChanged();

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
            _catalogChangeNotifier.NotifyCompetitionChanged();

            await _activityLogService.LogAsync(
                "Registered Team",
                $"Registered {team.Name} in competition: {competition.Name}");

            return Ok("Team registered in competition successfully.");
        }

        private async Task<(List<Team> Teams, string? Error)> ValidateSelectedTeamsAsync(
            IReadOnlyCollection<int> teamIds,
            IReadOnlyCollection<int>? alreadyRegisteredTeamIds = null)
        {
            var distinctTeamIds = teamIds.Distinct().ToArray();
            if (distinctTeamIds.Length != teamIds.Count)
                return (new List<Team>(), "Duplicate team selections are not allowed.");

            var teams = await _context.Teams
                .Where(team => distinctTeamIds.Contains(team.Id))
                .ToListAsync();

            if (teams.Count != distinctTeamIds.Length)
                return (new List<Team>(), "One or more selected teams could not be found.");

            var alreadyRegistered = alreadyRegisteredTeamIds?.ToHashSet()
                ?? new HashSet<int>();
            if (teams.Any(team =>
                    !team.IsActive && !alreadyRegistered.Contains(team.Id)))
            {
                return (
                    new List<Team>(),
                    "Only active teams can be added to a competition.");
            }

            return (teams, null);
        }
    }
}
