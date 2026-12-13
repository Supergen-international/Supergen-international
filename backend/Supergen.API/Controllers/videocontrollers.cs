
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

        // Get all uploaded videos
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var videos = await _context.Videos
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
                .ToListAsync();

            return Ok(videos);
        }

        // Get video metadata by ID
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id)
        {
            var video = await _context.Videos
                .Include(v => v.Application)
                .FirstOrDefaultAsync(v => v.Id == id);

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

        // Stream video for admin review
        [HttpGet("{id:int}/stream")]
        public async Task<IActionResult> Stream(int id)
        {
            var video = await _context.Videos.FindAsync(id);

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

            var filePath = Path.GetFullPath(
                Path.Combine(videoDirectory, video.FilePath)
            );

            if (!System.IO.File.Exists(filePath))
                return NotFound(new { message = "Video file not found on the server." });

            return PhysicalFile(
                filePath,
                video.ContentType,
                enableRangeProcessing: true
            );
        }
    }
}
