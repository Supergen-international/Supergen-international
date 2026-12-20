using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Route("api/admin/applications")]
    [Authorize]
    public class ApplicationController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;
        private readonly IWebHostEnvironment _environment;
        private readonly ClientEmailService _clientEmailService;

        public ApplicationController(
            ApplicationDbContext context,
            ActivityLogService activityLogService,
            IWebHostEnvironment environment,
            ClientEmailService clientEmailService)
        {
            _context = context;
            _activityLogService = activityLogService;
            _environment = environment;
            _clientEmailService = clientEmailService;
        }

        /// <summary>Returns all applications and applicant review information.</summary>
        [HttpGet]
        [ProducesResponseType(
            typeof(IReadOnlyList<ApplicationReviewResponse>),
            StatusCodes.Status200OK)]
        public async Task<IActionResult> GetAll(
            CancellationToken cancellationToken)
        {
            var applications = await GetApplicationsQuery()
                .OrderByDescending(a => a.SubmittedAt)
                .ToListAsync(cancellationToken);

            return Ok(applications.Select(MapReview));
        }

        /// <summary>Returns one application and its review information.</summary>
        [HttpGet("{id:int}")]
        [ProducesResponseType(typeof(ApplicationReviewResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetById(
            int id,
            CancellationToken cancellationToken)
        {
            var application = await GetApplicationsQuery()
                .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

            return application is null
                ? NotFound(new ProblemDetails
                {
                    Status = StatusCodes.Status404NotFound,
                    Title = "Application not found."
                })
                : Ok(MapReview(application));
        }

        /// <summary>Returns applications with the requested review status.</summary>
        [HttpGet("status/{status}")]
        [ProducesResponseType(
            typeof(IReadOnlyList<ApplicationReviewResponse>),
            StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        public async Task<IActionResult> GetByStatus(
            string status,
            CancellationToken cancellationToken)
        {
            var allowedStatuses = new[] { "Pending", "Approved", "Rejected" };
            var normalizedStatus = allowedStatuses.FirstOrDefault(
                allowed => allowed.Equals(status, StringComparison.OrdinalIgnoreCase));

            if (normalizedStatus is null)
            {
                return BadRequest(new ProblemDetails
                {
                    Status = StatusCodes.Status400BadRequest,
                    Title = "Invalid application status."
                });
            }

            var applications = await GetApplicationsQuery()
                .Where(a => a.Status == normalizedStatus)
                .OrderByDescending(a => a.SubmittedAt)
                .ToListAsync(cancellationToken);

            return Ok(applications.Select(MapReview));
        }

        /// <summary>Downloads a private applicant document for an authenticated reviewer.</summary>
        [HttpGet("{applicationId:int}/documents/{documentId:int}/download")]
        [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DownloadDocument(
            int applicationId,
            int documentId,
            CancellationToken cancellationToken)
        {
            var document = await _context.ApplicationDocuments
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    d => d.Id == documentId && d.ApplicationId == applicationId,
                    cancellationToken);

            if (document is null ||
                string.IsNullOrWhiteSpace(document.FilePath) ||
                Path.GetFileName(document.FilePath) != document.FilePath)
            {
                return NotFound(new ProblemDetails
                {
                    Status = StatusCodes.Status404NotFound,
                    Title = "Document not found."
                });
            }

            var directory = Path.GetFullPath(Path.Combine(
                _environment.ContentRootPath,
                "uploads",
                "application-documents",
                applicationId.ToString()));
            var filePath = Path.GetFullPath(Path.Combine(directory, document.FilePath));
            if (!filePath.StartsWith(
                    directory + Path.DirectorySeparatorChar,
                    StringComparison.OrdinalIgnoreCase) ||
                !System.IO.File.Exists(filePath))
            {
                return NotFound(new ProblemDetails
                {
                    Status = StatusCodes.Status404NotFound,
                    Title = "Document file not found."
                });
            }

            return PhysicalFile(
                filePath,
                document.ContentType,
                document.OriginalFileName);
        }

        /// <summary>Approves a pending application.</summary>
        [HttpPatch("{id:int}/approve")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public Task<IActionResult> Approve(
            int id,
            [FromBody] string? adminNotes,
            CancellationToken cancellationToken)
        {
            return SetDecisionAsync(
                id,
                "Approved",
                adminNotes,
                cancellationToken);
        }

        /// <summary>Rejects a pending application.</summary>
        [HttpPatch("{id:int}/reject")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public Task<IActionResult> Reject(
            int id,
            [FromBody] string? adminNotes,
            CancellationToken cancellationToken)
        {
            return SetDecisionAsync(
                id,
                "Rejected",
                adminNotes,
                cancellationToken);
        }

        private IQueryable<Application> GetApplicationsQuery()
        {
            return _context.Applications
                .AsNoTracking()
                .Include(a => a.Candidate)
                .Include(a => a.Scholarship)
                .Include(a => a.Video)
                .Include(a => a.Documents);
        }

        private async Task<IActionResult> SetDecisionAsync(
            int id,
            string status,
            string? adminNotes,
            CancellationToken cancellationToken)
        {
            var application = await _context.Applications
                .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

            if (application is null)
            {
                return NotFound(new ProblemDetails
                {
                    Status = StatusCodes.Status404NotFound,
                    Title = "Application not found."
                });
            }

            if (application.Status != "Pending")
            {
                return BadRequest(new ProblemDetails
                {
                    Status = StatusCodes.Status400BadRequest,
                    Title = "Only pending applications can be reviewed."
                });
            }

            application.Status = status;
            application.AdminNotes = string.IsNullOrWhiteSpace(adminNotes)
                ? null
                : adminNotes.Trim();

            var candidate = await _context.Candidates
                .FirstOrDefaultAsync(c => c.Id == application.CandidateId, cancellationToken);

            if (status == "Approved")
            {
                if (candidate is not null)
                {
                    candidate.Status = "Active";
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            await _activityLogService.LogAsync(
                $"{status} Application",
                $"{status} application ID: {application.Id}",
                cancellationToken);

            var scholarshipTitle = await _context.Scholarships
                .Where(s => s.Id == application.ScholarshipId)
                .Select(s => s.Title)
                .FirstOrDefaultAsync(cancellationToken) ?? "your scholarship application";
            await _clientEmailService.SendApplicationStatusAsync(
                candidate?.Email,
                candidate?.FullName ?? "Candidate",
                scholarshipTitle,
                status,
                application.AdminNotes,
                cancellationToken);

            return Ok(new { message = $"Application {status.ToLowerInvariant()} successfully." });
        }

        private static ApplicationReviewResponse MapReview(Application application)
        {
            return new ApplicationReviewResponse(
                application.Id,
                application.Status,
                application.AdminNotes,
                AsUtc(application.SubmittedAt),
                application.Candidate is null
                    ? null
                    : new CandidateSummaryResponse(
                        application.Candidate.Id,
                        application.Candidate.FullName,
                        application.Candidate.Email,
                        application.Candidate.PhoneNumber,
                        application.Candidate.Country),
                application.Scholarship is null
                    ? null
                    : new ScholarshipSummaryResponse(
                        application.Scholarship.Id,
                        application.Scholarship.Title),
                new ApplicationProfileResponse(
                    application.DateOfBirth,
                    application.Gender,
                    application.Nationality,
                    application.CountryOfResidence,
                    application.City,
                    application.HomeAddress,
                    application.GuardianFullName,
                    application.GuardianRelationship,
                    application.GuardianPhoneNumber,
                    application.GuardianEmailAddress,
                    application.EmergencyContactNumber,
                    application.GuardianConsent,
                    application.PreferredPosition,
                    application.SecondaryPosition,
                    application.PreferredFoot,
                    application.CurrentClub,
                    application.PreviousClubs,
                    application.YearsOfExperience,
                    application.PreviousCompetitions,
                    application.Achievements,
                    application.HighlightVideoUrl,
                    application.Height,
                    application.Weight,
                    application.FitnessLevel,
                    application.ExistingInjuries,
                    application.InformationAccuracy,
                    application.AcademyRulesAgreement,
                    application.ContactPermission,
                    application.PhotographyConsent,
                    application.PrivacyPolicyAgreement),
                application.Video is null
                    ? null
                    : new VideoSummaryResponse(
                        application.Video.Id,
                        application.Video.FileName,
                        application.Video.ContentType,
                        application.Video.FileSize,
                        AsUtc(application.Video.UploadedAt)),
                application.Documents
                    .OrderBy(document => document.DocumentType)
                    .Select(document => new ApplicationDocumentResponse(
                        document.Id,
                        document.DocumentType,
                        document.OriginalFileName,
                        document.ContentType,
                        document.FileSize,
                        AsUtc(document.UploadedAt)))
                    .ToList());
        }

        private static DateTimeOffset AsUtc(DateTime value)
        {
            return new DateTimeOffset(
                DateTime.SpecifyKind(value, DateTimeKind.Utc));
        }
    }
}
