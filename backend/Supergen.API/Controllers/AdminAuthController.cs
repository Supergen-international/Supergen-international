
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Antiforgery;

namespace Supergen.API.Controllers
{
    [ApiController]
    [Route("api/admin")]
    [AutoValidateAntiforgeryToken]
    public class AdminAuthController : ControllerBase
    {
        private readonly IAntiforgery _antiforgery;
        private readonly ApplicationDbContext _context;
        private readonly AdminAuthService _authService;

        public AdminAuthController(
            ApplicationDbContext context,
            AdminAuthService authService,
             IAntiforgery antiforgery)
        {
            _context = context;
            _authService = authService;
             _antiforgery = antiforgery;
        }


        [HttpPost("login")]
        public async Task<IActionResult> Login(
            [FromBody] AdminLoginRequest request)
        {
            var admin = await _context.Admins
                .FirstOrDefaultAsync(a => a.Email == request.Email);

            if (admin == null ||
                !_authService.VerifyPassword(admin, request.Password))
            {
                return Unauthorized(new
                {
                    message = "Invalid email or password."
                });
            }

            var token = _authService.GenerateToken(admin);

            Response.Cookies.Append("admin_token", token, new CookieOptions
            {
                HttpOnly = true,
                Secure = Request.IsHttps,
                SameSite = SameSiteMode.Lax,
                Expires = DateTimeOffset.UtcNow.AddHours(8),
                Path = "/",
                IsEssential = true
            });

            return Ok(new
            {
                message = "Login successful.",
                admin = new
                {
                    admin.Id,
                    admin.FullName,
                    admin.Email,
                    admin.Role
                }
            });
        }

        [Authorize]
        [HttpGet("dashboard")]
        public async Task<IActionResult> GetDashboard()
        {
            var dashboard = new AdminDashboardDto
            {
                TotalApplications = await _context.Applications.CountAsync(),

                PendingApplications = await _context.Applications
                    .CountAsync(a => a.Status == "Pending"),

                ApprovedApplications = await _context.Applications
                    .CountAsync(a => a.Status == "Approved"),

                RejectedApplications = await _context.Applications
                    .CountAsync(a => a.Status == "Rejected"),

                TotalCandidates = await _context.Candidates.CountAsync(),

                TotalScholarships = await _context.Scholarships.CountAsync(),
                OpenScholarships = await _context.Scholarships
                    .CountAsync(s => s.IsOpen),

                RecentApplications = await _context.Applications
                    .OrderByDescending(a => a.SubmittedAt)
                    .Take(5)
                    .Select(a => new RecentApplicationDto
                    {
                        ApplicationId = a.Id,
                        CandidateName = a.Candidate != null
                            ? a.Candidate.FullName
                            : "Candidate unavailable",
                        ScholarshipTitle = a.Scholarship != null
                            ? a.Scholarship.Title
                            : "Scholarship deleted",
                        Status = a.Status,
                        SubmittedAt = a.SubmittedAt
                    })
                    .ToListAsync()
            };

            return Ok(dashboard);
        }

        [Authorize]
        [HttpGet("session")]
        public IActionResult GetSession()
        {
            return Ok(new
            {
                authenticated = true
            });
        }

        [AllowAnonymous]
        [HttpPost("logout")]
        public IActionResult Logout()
        {
            Response.Cookies.Delete("admin_token", new CookieOptions
            {
                HttpOnly = true,
                Secure = Request.IsHttps,
                SameSite = SameSiteMode.Lax,
                Path = "/",
                IsEssential = true
            });

            return Ok(new { message = "Logout successful." });
        }
        [AllowAnonymous]
[HttpGet("csrf")]
public IActionResult GetCsrfToken()
{
    var tokens = _antiforgery.GetAndStoreTokens(HttpContext);

    return Ok(new
    {
        token = tokens.RequestToken
    });
}
    }
}
