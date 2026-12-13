
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [Route("api/admin/matches")]
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Authorize]
    public class MatchController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;

        public MatchController(
            ApplicationDbContext context,
            ActivityLogService activityLogService)
        {
            _context = context;
            _activityLogService = activityLogService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var matches = await _context.Matches
                .Select(m => new
                {
                    m.Id,
                    m.CompetitionId,
                    CompetitionName = m.Competition!.Name,
                    m.HomeTeamId,
                    HomeTeam = m.HomeTeam!.Name,
                    m.AwayTeamId,
                    AwayTeam = m.AwayTeam!.Name,
                    m.ScheduledDate,
                    m.Venue,
                    m.HomeScore,
                    m.AwayScore,
                    m.Status,
                    m.Round,
                    m.CreatedAt,
                    m.UpdatedAt
                })
                .ToListAsync();

            return Ok(matches);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var match = await _context.Matches
                .Where(m => m.Id == id)
                .Select(m => new
                {
                    m.Id,
                    m.CompetitionId,
                    CompetitionName = m.Competition!.Name,
                    m.HomeTeamId,
                    HomeTeam = m.HomeTeam!.Name,
                    HomeTeamLogo = m.HomeTeam.LogoPath,
                    m.AwayTeamId,
                    AwayTeam = m.AwayTeam!.Name,
                    AwayTeamLogo = m.AwayTeam.LogoPath,
                    m.ScheduledDate,
                    m.Venue,
                    m.HomeScore,
                    m.AwayScore,
                    m.Status,
                    m.Round,
                    m.CreatedAt,
                    m.UpdatedAt
                })
                .FirstOrDefaultAsync();

            if (match == null)
                return NotFound("Match not found.");

            return Ok(match);
        }

        [HttpPost]
        public async Task<IActionResult> Create(
            [FromBody] MatchRequest request)
        {
            if (request.HomeTeamId == request.AwayTeamId)
                return BadRequest("A team cannot play against itself.");

            if (request.HomeScore.HasValue != request.AwayScore.HasValue)
                return BadRequest("Both scores must be provided together.");

            if (request.Status == "Completed" &&
                (!request.HomeScore.HasValue || !request.AwayScore.HasValue))
                return BadRequest("Completed matches must have both scores.");

            var competition = await _context.Competitions
                .FindAsync(request.CompetitionId);

            if (competition == null)
                return BadRequest("Competition not found.");

            var homeTeam = await _context.Teams
                .FindAsync(request.HomeTeamId);

            var awayTeam = await _context.Teams
                .FindAsync(request.AwayTeamId);

            if (homeTeam == null || awayTeam == null)
                return BadRequest("One or both teams were not found.");

            if (!homeTeam.IsActive || !awayTeam.IsActive)
                return BadRequest("Both teams must be active.");

            var participatingTeamIds = await _context.CompetitionTeams
                .Where(ct => ct.CompetitionId == request.CompetitionId)
                .Select(ct => ct.TeamId)
                .ToListAsync();

            if (!participatingTeamIds.Contains(request.HomeTeamId) ||
                !participatingTeamIds.Contains(request.AwayTeamId))
                return BadRequest(
                    "Both teams must be registered in this competition before scheduling a match.");

            var match = new Match
            {
                CompetitionId = request.CompetitionId,
                HomeTeamId = request.HomeTeamId,
                AwayTeamId = request.AwayTeamId,
                ScheduledDate = request.ScheduledDate,
                Venue = request.Venue,
                HomeScore = request.HomeScore,
                AwayScore = request.AwayScore,
                Status = request.Status,
                Round = request.Round
            };

            _context.Matches.Add(match);
            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Created Match",
                $"Scheduled {homeTeam.Name} vs {awayTeam.Name}.");

            return CreatedAtAction(
    nameof(GetById),
    new { id = match.Id },
    new
    {
        match.Id,
        match.CompetitionId,
        match.HomeTeamId,
        match.AwayTeamId,
        match.ScheduledDate,
        match.Venue,
        match.HomeScore,
        match.AwayScore,
        match.Status,
        match.Round,
        match.CreatedAt
    });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] MatchRequest request)
        {
            var match = await _context.Matches.FindAsync(id);

            if (match == null)
                return NotFound("Match not found.");

            if (request.HomeTeamId == request.AwayTeamId)
                return BadRequest("A team cannot play against itself.");

            if (request.HomeScore.HasValue != request.AwayScore.HasValue)
                return BadRequest("Both scores must be provided together.");

            if (request.Status == "Completed" &&
                (!request.HomeScore.HasValue || !request.AwayScore.HasValue))
                return BadRequest("Completed matches must have both scores.");

            var competition = await _context.Competitions
                .FindAsync(request.CompetitionId);

            if (competition == null)
                return BadRequest("Competition not found.");

            var homeTeam = await _context.Teams.FindAsync(request.HomeTeamId);
            var awayTeam = await _context.Teams.FindAsync(request.AwayTeamId);

            if (homeTeam == null || awayTeam == null)
                return BadRequest("One or both teams were not found.");

            var participatingTeamIds = await _context.CompetitionTeams
                .Where(ct => ct.CompetitionId == request.CompetitionId)
                .Select(ct => ct.TeamId)
                .ToListAsync();

            if (!participatingTeamIds.Contains(request.HomeTeamId) ||
                !participatingTeamIds.Contains(request.AwayTeamId))
                return BadRequest(
                    "Both teams must be registered in this competition.");

            match.CompetitionId = request.CompetitionId;
            match.HomeTeamId = request.HomeTeamId;
            match.AwayTeamId = request.AwayTeamId;
            match.ScheduledDate = request.ScheduledDate;
            match.Venue = request.Venue;
            match.HomeScore = request.HomeScore;
            match.AwayScore = request.AwayScore;
            match.Status = request.Status;
            match.Round = request.Round;
            match.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Updated Match",
                $"Updated match: {homeTeam.Name} vs {awayTeam.Name}.");

            return Ok("Match updated successfully.");
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var match = await _context.Matches.FindAsync(id);

            if (match == null)
                return NotFound("Match not found.");

            _context.Matches.Remove(match);
            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Deleted Match",
                $"Deleted match ID: {id}");

            return Ok("Match deleted successfully.");
        }

        [HttpPatch("{id}/result")]
        public async Task<IActionResult> UpdateResult(
            int id,
            [FromBody] MatchResultRequest request)
        {
            var match = await _context.Matches.FindAsync(id);

            if (match == null)
                return NotFound("Match not found.");

            if (match.Status == "Cancelled")
                return BadRequest("Cannot update the result of a cancelled match.");

            match.HomeScore = request.HomeScore;
            match.AwayScore = request.AwayScore;
            match.Status = "Completed";
            match.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Updated Match Result",
                $"Match {id} result: {request.HomeScore}-{request.AwayScore}.");

            return Ok("Match result updated successfully.");
        }

        [HttpPatch("{id}/status")]
        public async Task<IActionResult> UpdateStatus(
            int id,
            [FromBody] MatchStatusRequest request)
        {
            var match = await _context.Matches.FindAsync(id);

            if (match == null)
                return NotFound("Match not found.");

            var validStatuses = new[]
            {
                "Scheduled", "Live", "Completed", "Postponed", "Cancelled"
            };

            if (!validStatuses.Contains(request.Status))
                return BadRequest("Invalid match status.");

            if (request.Status == "Completed" &&
                (!match.HomeScore.HasValue || !match.AwayScore.HasValue))
                return BadRequest("A completed match must have both scores.");

            match.Status = request.Status;
            match.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await _activityLogService.LogAsync(
                "Updated Match Status",
                $"Match {id} status changed to {request.Status}.");

            return Ok("Match status updated successfully.");
        }
    }
}
