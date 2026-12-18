using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AllowAnonymous]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [Route("api/competitions")]
    public sealed class PublicCompetitionsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public PublicCompetitionsController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetPublished(CancellationToken cancellationToken)
        {
            var competitions = await _context.Competitions
                .AsNoTracking()
                .Where(competition => competition.IsPublished)
                .OrderBy(competition => competition.StartDate)
                .Select(competition => new
                {
                    competition.Id,
                    competition.Name,
                    competition.Description,
                    competition.CompetitionType,
                    competition.Location,
                    competition.StartDate,
                    competition.EndDate,
                    competition.Status,
                    Teams = competition.CompetitionTeams
                        .Where(team => team.Team != null && team.Team.IsActive)
                        .OrderBy(team => team.Team!.Name)
                        .Select(team => new
                        {
                            team.Team!.Id,
                            team.Team.Name,
                            team.Team.Country,
                            team.Team.LogoPath
                        })
                        .ToArray(),
                    MatchCount = competition.Matches.Count
                })
                .ToListAsync(cancellationToken);

            return Ok(competitions);
        }
    }
}
