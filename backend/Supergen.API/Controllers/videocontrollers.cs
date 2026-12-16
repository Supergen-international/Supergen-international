
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Route("api/admin/videos")]
    [Authorize]
    public class VideoController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IWebHostEnvironment _environment;

        public VideoController(
            ApplicationDbContext context,
            IWebHostEnvironment environment)
        {
            _context = context;
            _environment = environment;
        }

        /// <summary>Returns uploaded videos and their associated applications.</summary>
        [HttpGet]
        public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
        {
            var videos = await _context.Videos
                .AsNoTracking()
                .Include(v => v.Application)
                    .ThenInclude(a => a!.Candidate)
                .Include(v => v.Application)
                    .ThenInclude(a => a!.Scholarship)
                .OrderByDescending(v => v.UploadedAt)
                .Select(v => new
                {
                    v.Id,
                    v.FileName,
                    v.ContentType,
                    v.FileSize,
                    v.UploadedAt,

                    Application = v.Application == null ? null : new
                    {
                        v.Application.Id,
                        v.Application.Status,

                        Candidate = v.Application.Candidate == null
                            ? null
                            : new
                            {
                                v.Application.Candidate.FullName,
                                v.Application.Candidate.Email
                            },

                        Scholarship = v.Application.Scholarship == null
                            ? null
                            : new
                            {
                                v.Application.Scholarship.Title
                            }
                    }
                })
                .ToListAsync(cancellationToken);

            return Ok(videos);
        }

        /// <summary>Returns metadata for one uploaded video.</summary>
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(
            int id,
            CancellationToken cancellationToken)
        {
            var video = await _context.Videos
                .AsNoTracking()
                .FirstOrDefaultAsync(v => v.Id == id, cancellationToken);

            if (video == null)
                return NotFound(new { message = "Video not found." });

            return Ok(new
            {
                video.Id,
                video.FileName,
                video.ContentType,
                video.FileSize,
                video.UploadedAt,
                ApplicationId = video.ApplicationId
            });
        }

        /// <summary>Streams a private uploaded video to an authenticated reviewer.</summary>
        [HttpGet("{id:int}/stream")]
        public async Task<IActionResult> Stream(
            int id,
            CancellationToken cancellationToken)
        {
            var video = await _context.Videos
                .AsNoTracking()
                .FirstOrDefaultAsync(v => v.Id == id, cancellationToken);

            if (video == null)
                return NotFound(new { message = "Video not found." });

            // FilePath must contain only the stored filename,
            // not an absolute path or directory traversal.
            if (string.IsNullOrWhiteSpace(video.FilePath) ||
                Path.GetFileName(video.FilePath) != video.FilePath)
            {
                return NotFound(new { message = "Video file not found." });
            }

            var videoDirectory = Path.Combine(
                _environment.ContentRootPath,
                "uploads",
                "videos"
            );

            var fullVideoDirectory = Path.GetFullPath(videoDirectory);
            var filePath = Path.GetFullPath(Path.Combine(
                fullVideoDirectory,
                video.FilePath));

            if (!filePath.StartsWith(
                    fullVideoDirectory + Path.DirectorySeparatorChar,
                    StringComparison.OrdinalIgnoreCase) ||
                !System.IO.File.Exists(filePath))
                return NotFound(new { message = "Video file not found on the server." });

            return PhysicalFile(
                filePath,
                video.ContentType,
                enableRangeProcessing: true
            );
        }
    }
}
