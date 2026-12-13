
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Route("api/admin/candidates")]
    [Authorize]
    public class CandidateController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public CandidateController(ApplicationDbContext context)
        {
            _context = context;
        }

        // Get all candidates
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var candidates = await _context.Candidates
                .OrderByDescending(c => c.CreatedAt)
                .Select(c => new
                {
                    c.Id,
                    c.FullName,
                    c.Email,
                    c.PhoneNumber,
                    c.Country,
                    c.CreatedAt,
                    TotalApplications = c.Applications.Count()
                })
                .ToListAsync();

            return Ok(candidates);
        }

        // Get candidate by ID with application history
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var candidate = await _context.Candidates
                .Where(c => c.Id == id)
                .Select(c => new
                {
                    c.Id,
                    c.FullName,
                    c.Email,
                    c.PhoneNumber,
                    c.Country,
                    c.CreatedAt,

                    Applications = c.Applications
                        .OrderByDescending(a => a.SubmittedAt)
                        .Select(a => new
                        {
                            a.Id,
                            a.Status,
                            a.AdminNotes,
                            a.SubmittedAt,
                            Scholarship = a.Scholarship == null
                                ? null
                                : new
                                {
                                    a.Scholarship.Id,
                                    a.Scholarship.Title
                                }
                        })
                        .ToList()
                })
                .FirstOrDefaultAsync();

            if (candidate == null)
                return NotFound(new { message = "Candidate not found." });

            return Ok(candidate);
        }
    }
}
