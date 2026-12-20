
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Route("api/admin/candidates")]
    [Authorize]
    public class CandidateController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;

        private static readonly string[] AllowedStatuses =
        {
            "Active",
            "Inactive",
            "Completed",
            "Rejected"
        };

        public CandidateController(
            ApplicationDbContext context,
            ActivityLogService activityLogService)
        {
            _context = context;
            _activityLogService = activityLogService;
        }

        // Registered Candidates is the approved applications list, projected
        // through each application's linked candidate record.
        private IQueryable<Candidate> GetApprovedApplicants()
        {
            return _context.Candidates
                .AsNoTracking()
                .Where(c => c.Applications.Any(a => a.Status == "Approved"));
        }

        // GET: api/admin/candidates
        [HttpGet]
        public async Task<IActionResult> GetAll(
            CancellationToken cancellationToken)
        {
            // Return one row per candidate. Their approved applications are
            // loaded only when the admin opens the details view.
            var candidates = await GetApprovedApplicants()
                .OrderByDescending(c => c.Applications
                    .Where(a => a.Status == "Approved")
                    .Max(a => a.SubmittedAt))
                .Select(a => new
                {
                    a.Id,
                    a.FullName,
                    a.Email,
                    a.PhoneNumber,
                    a.Country,
                    a.Status,
                    a.CreatedAt,
                    TotalApplications = a.Applications.Count(application =>
                        application.Status == "Approved")
                })
                .ToListAsync(cancellationToken);

            return Ok(candidates);
        }

        // GET: api/admin/candidates/5
       
[HttpGet("{id:int}")]
public async Task<IActionResult> GetById(
    int id,
    CancellationToken cancellationToken)
{
    var candidate = await GetApprovedApplicants()
        .Where(c => c.Id == id)
        .Select(c => new
        {
            c.Id,
            c.FullName,
            c.Email,
            c.PhoneNumber,
            c.Country,
            c.Status,
            c.CreatedAt,

            Applications = c.Applications
                .Where(a => a.Status == "Approved")
                .OrderByDescending(a => a.SubmittedAt)
                .Select(a => new
                {
                    a.Id,
                    a.Status,
                    a.AdminNotes,
                    a.SubmittedAt,

                    // Personal information
                    a.DateOfBirth,
                    a.Gender,
                    a.Nationality,
                    a.CountryOfResidence,
                    a.City,
                    a.HomeAddress,

                    // Guardian information
                    a.GuardianFullName,
                    a.GuardianRelationship,
                    a.GuardianPhoneNumber,
                    a.GuardianEmailAddress,
                    a.EmergencyContactNumber,
                    a.GuardianConsent,

                    // Football information
                    a.PreferredPosition,
                    a.SecondaryPosition,
                    a.PreferredFoot,
                    a.CurrentClub,
                    a.PreviousClubs,
                    a.YearsOfExperience,
                    a.PreviousCompetitions,
                    a.Achievements,

                    // Physical and fitness information
                    a.Height,
                    a.Weight,
                    a.FitnessLevel,
                    a.ExistingInjuries,

                    // Video and agreements
                    a.HighlightVideoUrl,
                    a.InformationAccuracy,
                    a.AcademyRulesAgreement,
                    a.ContactPermission,
                    a.PhotographyConsent,
                    a.PrivacyPolicyAgreement,

                    Scholarship = a.Scholarship == null
                        ? null
                        : new
                        {
                            a.Scholarship.Id,
                            a.Scholarship.Title
                        },

                    Video = a.Video == null
                        ? null
                        : new
                        {
                            a.Video.Id,
                            a.Video.FileName,
                            a.Video.ContentType,
                            a.Video.FileSize,
                            a.Video.UploadedAt
                        },

                    Documents = a.Documents
                        .OrderBy(d => d.DocumentType)
                        .Select(d => new
                        {
                            d.Id,
                            d.DocumentType,
                            d.OriginalFileName,
                            d.ContentType,
                            d.FileSize,
                            d.UploadedAt
                        })
                        .ToList()
                })
                .ToList()
        })
        .FirstOrDefaultAsync(cancellationToken);

    if (candidate == null)
        return NotFound(new { message = "Candidate not found." });

    return Ok(candidate);
}

        // POST: api/admin/candidates
        // Manually add a candidate without a scholarship application.
        [HttpPost]
        public async Task<IActionResult> Create(
            [FromBody] CandidateRequest request,
            CancellationToken cancellationToken)
        {
            var email = request.Email.Trim().ToLowerInvariant();

            var existingCandidate = await _context.Candidates
                .AnyAsync(c => c.Email.ToLower() == email,
                    cancellationToken);

            if (existingCandidate)
            {
                return Conflict(new
                {
                    message = "A candidate with this email already exists."
                });
            }

            var status = NormalizeStatus(request.Status);

            if (status == null)
                return BadRequest(new { message = "Invalid candidate status." });

            var candidate = new Candidate
            {
                FullName = request.FullName.Trim(),
                Email = email,
                PhoneNumber = request.PhoneNumber.Trim(),
                Country = request.Country.Trim(),
                Status = status,
                CreatedAt = DateTime.UtcNow
            };

            _context.Candidates.Add(candidate);

            await _context.SaveChangesAsync(cancellationToken);

            await _activityLogService.LogAsync(
                "Created Candidate",
                $"Added candidate: {candidate.FullName} (ID: {candidate.Id})",
                cancellationToken);

            return CreatedAtAction(
                nameof(GetById),
                new { id = candidate.Id },
                new
                {
                    candidate.Id,
                    candidate.FullName,
                    candidate.Email,
                    candidate.PhoneNumber,
                    candidate.Country,
                    candidate.Status,
                    candidate.CreatedAt
                });
        }

        // PUT: api/admin/candidates/5
        // Update candidate details and status.
        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(
            int id,
            [FromBody] CandidateRequest request,
            CancellationToken cancellationToken)
        {
            var candidate = await _context.Candidates
                .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

            if (candidate == null)
                return NotFound(new { message = "Candidate not found." });

            var email = request.Email.Trim().ToLowerInvariant();

            var duplicateEmail = await _context.Candidates
                .AnyAsync(c =>
                    c.Id != id &&
                    c.Email.ToLower() == email,
                    cancellationToken);

            if (duplicateEmail)
            {
                return Conflict(new
                {
                    message = "Another candidate already uses this email."
                });
            }

            var status = NormalizeStatus(request.Status);

            if (status == null)
                return BadRequest(new { message = "Invalid candidate status." });

            var previousStatus = candidate.Status;

            candidate.FullName = request.FullName.Trim();
            candidate.Email = email;
            candidate.PhoneNumber = request.PhoneNumber.Trim();
            candidate.Country = request.Country.Trim();
            candidate.Status = status;

            await _context.SaveChangesAsync(cancellationToken);

            await _activityLogService.LogAsync(
                "Updated Candidate",
                $"Updated candidate: {candidate.FullName} (ID: {candidate.Id}). " +
                $"Status: {previousStatus} → {candidate.Status}",
                cancellationToken);

            return Ok(new
            {
                message = "Candidate updated successfully.",
                candidate.Id,
                candidate.FullName,
                candidate.Email,
                candidate.PhoneNumber,
                candidate.Country,
                candidate.Status
            });
        }

        // PATCH: api/admin/candidates/5/status
        // Change only the candidate's lifecycle status.
        [HttpPatch("{id:int}/status")]
        public async Task<IActionResult> UpdateStatus(
            int id,
            [FromBody] CandidateStatusRequest request,
            CancellationToken cancellationToken)
        {
            var candidate = await _context.Candidates
                .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

            if (candidate == null)
                return NotFound(new { message = "Candidate not found." });

            var status = NormalizeStatus(request.Status);

            if (status == null)
            {
                return BadRequest(new
                {
                    message = "Status must be Active, Inactive, Completed, or Rejected."
                });
            }

            var previousStatus = candidate.Status;
            candidate.Status = status;

            await _context.SaveChangesAsync(cancellationToken);

            await _activityLogService.LogAsync(
                "Changed Candidate Status",
                $"Changed {candidate.FullName} (ID: {candidate.Id}) " +
                $"from {previousStatus} to {status}.",
                cancellationToken);

            return Ok(new
            {
                message = "Candidate status updated successfully.",
                candidate.Id,
                candidate.Status
            });
        }

        private static string? NormalizeStatus(string? status)
        {
            return AllowedStatuses.FirstOrDefault(s =>
                string.Equals(s, status?.Trim(),
                    StringComparison.OrdinalIgnoreCase));
        }
    }

    public class CandidateRequest
    {
        [Required]
        [StringLength(150)]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        [StringLength(320)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [StringLength(30)]
        public string PhoneNumber { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        public string Country { get; set; } = string.Empty;

        public string Status { get; set; } = "Active";
    }

    public class CandidateStatusRequest
    {
        [Required]
        public string Status { get; set; } = string.Empty;
    }
}
