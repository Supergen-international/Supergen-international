using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;

namespace Supergen.API.Controllers
{
    [AllowAnonymous]
    [ApiController]
    [Route("api/scholarships")]
    public class PublicScholarshipsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public PublicScholarshipsController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetOpenScholarships()
        {
            var scholarships = await _context.Scholarships
                .AsNoTracking()
                .Where(s => s.IsOpen)
                .OrderByDescending(s => s.CreatedAt)
                .Select(s => new
                {
                    s.Id,
                    s.Title,
                    s.Description,
                    s.Deadline,
                    s.CreatedAt
                })
                .ToListAsync();

            return Ok(scholarships);
        }
    }
}
