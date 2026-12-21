
using System.ComponentModel.DataAnnotations;
using System.Data;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;

namespace Supergen.API.Services
{
    public sealed class ApplicationSubmissionService : IApplicationSubmissionService
    {
        private const long MaximumDocumentBytes = 10 * 1024 * 1024;
        private const long MaximumVideoBytes = 100 * 1024 * 1024;

        private static readonly IReadOnlyDictionary<string, string> ContentTypes =
            new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                [".pdf"] = "application/pdf",
                [".jpg"] = "image/jpeg",
                [".jpeg"] = "image/jpeg",
                [".png"] = "image/png",
                [".webp"] = "image/webp",
                [".doc"] = "application/msword",
                [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                [".mp4"] = "video/mp4",
                [".mov"] = "video/quicktime",
                [".webm"] = "video/webm"
            };

        private readonly ApplicationDbContext _context;
        private readonly string _contentRootPath;
        private readonly ILogger<ApplicationSubmissionService> _logger;
        private readonly ActivityLogService _activityLogService;

        public ApplicationSubmissionService(
            ApplicationDbContext context,
            IWebHostEnvironment environment,
            ILogger<ApplicationSubmissionService> logger,
            ActivityLogService activityLogService)
        {
            _context = context;
            _contentRootPath = environment.ContentRootPath;
            _logger = logger;
            _activityLogService = activityLogService;
        }

        public async Task<ApplicationSubmissionResponse> SubmitAsync(
            SubmitApplicationRequest request,
            CancellationToken cancellationToken)
        {
            ValidateApplicant(request);

            // Step 1: Collect the uploaded documents.
            var documentUploads = GetDocumentUploads(request);

            // Step 2: Validate every document before saving anything.
            var validatedDocumentUploads = new List<ValidatedUpload>();

            foreach (var upload in documentUploads)
            {
                var validatedUpload = await ValidateDocumentAsync(
                    upload,
                    cancellationToken);

                validatedDocumentUploads.Add(validatedUpload);
            }

            // Step 3: Validate the optional highlight video.
            var videoUpload = request.HighlightVideo is null
                ? null
                : await ValidateVideoAsync(
                    request.HighlightVideo,
                    cancellationToken);

            // Step 4: Validate the optional video URL.
            if (!string.IsNullOrWhiteSpace(request.HighlightVideoUrl) &&
                (!Uri.TryCreate(
                    request.HighlightVideoUrl,
                    UriKind.Absolute,
                    out var videoUri) ||
                 (videoUri.Scheme != Uri.UriSchemeHttp &&
                  videoUri.Scheme != Uri.UriSchemeHttps)))
            {
                throw new ValidationException(
                    "The highlight video link must use HTTP or HTTPS.");
            }

            // Step 5: Find an existing candidate or create a new one.
            var normalizedEmail = request.EmailAddress.Trim().ToUpperInvariant();

            await using var transaction = await _context.Database
                .BeginTransactionAsync(
                    IsolationLevel.Serializable,
                    cancellationToken);

            var candidate = await _context.Candidates
                .FirstOrDefaultAsync(
                    c => c.Email.ToUpper() == normalizedEmail &&
                         c.FullName.ToUpper() == request.FullName.Trim().ToUpper(),
                    cancellationToken);

            if (candidate is null)
            {
                candidate = new Candidate
                {
                    Email = normalizedEmail,
                    CreatedAt = DateTime.UtcNow
                };

                _context.Candidates.Add(candidate);
                candidate.FullName = request.FullName.Trim();
                candidate.Email = normalizedEmail;
                candidate.PhoneNumber = request.PhoneNumber.Trim();
                candidate.Country = request.CountryOfResidence.Trim();
            }

            // Step 6: Check that the selected scholarship is still open.
            if (request.ScholarshipId.HasValue)
            {
                var scholarshipIsOpen = await _context.Scholarships
                    .AnyAsync(
                        s => s.Id == request.ScholarshipId.Value && s.IsOpen,
                        cancellationToken);

                if (!scholarshipIsOpen)
                {
                    throw new ValidationException(
                        "The selected scholarship is no longer open.");
                }
            }

            // Step 7: Create the application.
            var application = CreateApplication(request, candidate);

            _context.Applications.Add(application);

            await _context.SaveChangesAsync(cancellationToken);

            // Step 8: Save uploaded files privately.
            var writtenPaths = new List<string>();

            try
            {
                foreach (var upload in validatedDocumentUploads)
                {
                    var document = await SaveDocumentAsync(
                        application.Id,
                        upload,
                        writtenPaths,
                        cancellationToken);

                    application.Documents.Add(document);
                }

                if (videoUpload is not null)
                {
                    var video = await SaveVideoAsync(
                        application.Id,
                        videoUpload,
                        writtenPaths,
                        cancellationToken);

                    application.Video = video;
                }

                await _context.SaveChangesAsync(cancellationToken);

                await _activityLogService.LogPublicEventAsync(
                    "New Scholarship Application",
                    $"{candidate.FullName} submitted application #{application.Id}",
                    cancellationToken);

                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                // Remove files if saving the application fails.
                foreach (var path in writtenPaths)
                {
                    try
                    {
                        File.Delete(path);
                    }
                    catch (IOException exception)
                    {
                        _logger.LogError(
                            exception,
                            "Unable to remove an incomplete applicant upload.");
                    }
                    catch (UnauthorizedAccessException exception)
                    {
                        _logger.LogError(
                            exception,
                            "Unable to remove an incomplete applicant upload.");
                    }
                }

                throw;
            }

            return new ApplicationSubmissionResponse(
                application.Id,
                application.Status,
                new DateTimeOffset(
                    DateTime.SpecifyKind(
                        application.SubmittedAt,
                        DateTimeKind.Utc)));
        }

        private static void ValidateApplicant(SubmitApplicationRequest request)
        {
            if (!request.DateOfBirth.HasValue)
            {
                throw new ValidationException("Date of birth is required.");
            }

            var today = DateOnly.FromDateTime(DateTime.UtcNow);

            if (request.DateOfBirth.Value > today)
            {
                throw new ValidationException(
                    "Date of birth cannot be in the future.");
            }

            if (!request.InformationAccuracy ||
                !request.AcademyRulesAgreement ||
                !request.ContactPermission ||
                !request.PrivacyPolicyAgreement)
            {
                throw new ValidationException(
                    "All required declarations and the privacy policy must be accepted.");
            }

            if (!new[] { "Male", "Female", "Prefer not to say" }
                    .Contains(request.Gender, StringComparer.Ordinal))
            {
                throw new ValidationException("Select a valid gender.");
            }

            if (!new[]
                {
                    "Goalkeeper",
                    "Centre Back",
                    "Full Back",
                    "Defensive Midfielder",
                    "Central Midfielder",
                    "Attacking Midfielder",
                    "Winger",
                    "Striker",
                    "Other"
                }.Contains(request.PreferredPosition, StringComparer.Ordinal))
            {
                throw new ValidationException(
                    "Select a valid preferred position.");
            }

            if (!new[] { "Right", "Left", "Both" }
                    .Contains(request.PreferredFoot, StringComparer.Ordinal))
            {
                throw new ValidationException(
                    "Select a valid preferred foot.");
            }

            if (!new[] { "Beginner", "Intermediate", "Advanced", "Professional" }
                    .Contains(request.FitnessLevel, StringComparer.Ordinal))
            {
                throw new ValidationException(
                    "Select a valid fitness level.");
            }

            if (GetAge(request.DateOfBirth.Value, today) < 18)
            {
                if (!request.GuardianConsent ||
                    string.IsNullOrWhiteSpace(request.GuardianFullName) ||
                    string.IsNullOrWhiteSpace(request.GuardianRelationship) ||
                    string.IsNullOrWhiteSpace(request.GuardianPhoneNumber) ||
                    string.IsNullOrWhiteSpace(request.EmergencyContactNumber))
                {
                    throw new ValidationException(
                        "Applicants under 18 must provide guardian details and consent.");
                }

                if (!new[] { "Father", "Mother", "Legal Guardian", "Other" }
                        .Contains(
                            request.GuardianRelationship,
                            StringComparer.Ordinal))
                {
                    throw new ValidationException(
                        "Select a valid guardian relationship.");
                }
            }
        }

        private static int GetAge(DateOnly dateOfBirth, DateOnly today)
        {
            var age = today.Year - dateOfBirth.Year;

            if (today < dateOfBirth.AddYears(age))
            {
                age--;
            }

            return age;
        }

        private static Application CreateApplication(
            SubmitApplicationRequest request,
            Candidate candidate)
        {
            return new Application
            {
                Candidate = candidate,
                ScholarshipId = request.ScholarshipId,
                Status = "Pending",
                SubmittedAt = DateTime.UtcNow,

                DateOfBirth = request.DateOfBirth,
                Gender = request.Gender,
                Nationality = request.Nationality.Trim(),
                CountryOfResidence = request.CountryOfResidence.Trim(),
                City = request.City.Trim(),
                HomeAddress = CleanOptional(request.HomeAddress),

                GuardianFullName = CleanOptional(request.GuardianFullName),
                GuardianRelationship = CleanOptional(request.GuardianRelationship),
                GuardianPhoneNumber = CleanOptional(request.GuardianPhoneNumber),
                GuardianEmailAddress = CleanOptional(request.GuardianEmailAddress),
                EmergencyContactNumber = CleanOptional(request.EmergencyContactNumber),
                GuardianConsent = request.GuardianConsent,

                PreferredPosition = request.PreferredPosition,
                SecondaryPosition = CleanOptional(request.SecondaryPosition),
                PreferredFoot = request.PreferredFoot,
                CurrentClub = CleanOptional(request.CurrentClub),
                PreviousClubs = CleanOptional(request.PreviousClubs),
                YearsOfExperience = request.YearsOfExperience,
                PreviousCompetitions = CleanOptional(request.PreviousCompetitions),
                Achievements = CleanOptional(request.Achievements),
                HighlightVideoUrl = CleanOptional(request.HighlightVideoUrl),

                Height = request.Height,
                Weight = request.Weight,
                FitnessLevel = request.FitnessLevel,
                ExistingInjuries = CleanOptional(request.ExistingInjuries),

                InformationAccuracy = request.InformationAccuracy,
                AcademyRulesAgreement = request.AcademyRulesAgreement,
                ContactPermission = request.ContactPermission,
                PhotographyConsent = request.PhotographyConsent,
                PrivacyPolicyAgreement = request.PrivacyPolicyAgreement
            };
        }

        private static string? CleanOptional(string? value)
        {
            return string.IsNullOrWhiteSpace(value)
                ? null
                : value.Trim();
        }

        private static List<DocumentUpload> GetDocumentUploads(
            SubmitApplicationRequest request)
        {
            var uploads = new[]
            {
                new DocumentUpload("ProfilePhoto", request.ProfilePhoto),
                new DocumentUpload("ProofOfAge", request.ProofOfAge),
                new DocumentUpload("IdentificationDocument", request.IdentificationDocument),
                new DocumentUpload("FootballCv", request.FootballCv),
                new DocumentUpload("Certificates", request.Certificates),
                new DocumentUpload("RecommendationLetter", request.RecommendationLetter),
                new DocumentUpload("MedicalCertificate", request.MedicalCertificate)
            };

            return uploads
                .Where(upload => upload.File is not null)
                .ToList();
        }

        private static async Task<ValidatedUpload> ValidateDocumentAsync(
            DocumentUpload upload,
            CancellationToken cancellationToken)
        {
            var file = upload.File!;
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

            var allowedExtensions = upload.DocumentType == "ProfilePhoto"
                ? new[] { ".jpg", ".jpeg", ".png", ".webp" }
                : upload.DocumentType == "FootballCv"
                    ? new[] { ".pdf", ".doc", ".docx" }
                    : new[] { ".pdf", ".jpg", ".jpeg", ".png", ".webp" };

            if (!allowedExtensions.Contains(
                    extension,
                    StringComparer.OrdinalIgnoreCase))
            {
                throw new ValidationException(
                    $"{upload.DocumentType} must use an allowed PDF, image, or Word document format.");
            }

            if (file.Length == 0 || file.Length > MaximumDocumentBytes)
            {
                throw new ValidationException(
                    $"{upload.DocumentType} must be between 1 byte and 10 MB.");
            }

            var contentType = ContentTypes[extension];

            var header = await ReadHeaderAsync(
                file,
                cancellationToken);

            if (!HasValidSignature(extension, header))
            {
                throw new ValidationException(
                    $"{upload.DocumentType} file content does not match its file type.");
            }

            return new ValidatedUpload(
                upload.DocumentType,
                file,
                extension,
                contentType);
        }

        private static async Task<ValidatedUpload> ValidateVideoAsync(
            IFormFile file,
            CancellationToken cancellationToken)
        {
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

            if (!new[] { ".mp4", ".mov", ".webm" }
                    .Contains(extension, StringComparer.OrdinalIgnoreCase))
            {
                throw new ValidationException(
                    "Highlight videos must be MP4, MOV, or WebM files.");
            }

            if (file.Length == 0 || file.Length > MaximumVideoBytes)
            {
                throw new ValidationException(
                    "The highlight video must be between 1 byte and 100 MB.");
            }

            var header = await ReadHeaderAsync(
                file,
                cancellationToken);

            if (!HasValidSignature(extension, header))
            {
                throw new ValidationException(
                    "The highlight video file content does not match its file type.");
            }

            return new ValidatedUpload(
                "HighlightVideo",
                file,
                extension,
                ContentTypes[extension]);
        }

        private static async Task<byte[]> ReadHeaderAsync(
            IFormFile file,
            CancellationToken cancellationToken)
        {
            var header = new byte[Math.Min((int)file.Length, 16)];

            await using var stream = file.OpenReadStream();

            var read = 0;

            while (read < header.Length)
            {
                var count = await stream.ReadAsync(
                    header.AsMemory(read),
                    cancellationToken);

                if (count == 0)
                {
                    break;
                }

                read += count;
            }

            return header;
        }

        private static bool HasValidSignature(
            string extension,
            byte[] header)
        {
            return extension switch
            {
                ".pdf" => StartsWith(
                    header, 0x25, 0x50, 0x44, 0x46, 0x2D),

                ".jpg" or ".jpeg" => StartsWith(
                    header, 0xFF, 0xD8, 0xFF),

                ".png" => StartsWith(
                    header, 0x89, 0x50, 0x4E, 0x47,
                    0x0D, 0x0A, 0x1A, 0x0A),

                ".webp" => StartsWithAscii(header, 0, "RIFF") &&
                           StartsWithAscii(header, 8, "WEBP"),

                ".doc" => StartsWith(
                    header, 0xD0, 0xCF, 0x11, 0xE0,
                    0xA1, 0xB1, 0x1A, 0xE1),

                ".docx" => StartsWith(
                    header, 0x50, 0x4B, 0x03, 0x04),

                ".mp4" or ".mov" => StartsWithAscii(
                    header, 4, "ftyp"),

                ".webm" => StartsWith(
                    header, 0x1A, 0x45, 0xDF, 0xA3),

                _ => false
            };
        }

        private static bool StartsWith(
            byte[] bytes,
            params byte[] signature)
        {
            if (bytes.Length < signature.Length)
            {
                return false;
            }

            for (var index = 0; index < signature.Length; index++)
            {
                if (bytes[index] != signature[index])
                {
                    return false;
                }
            }

            return true;
        }

        private static bool StartsWithAscii(
            byte[] bytes,
            int offset,
            string value)
        {
            if (bytes.Length < offset + value.Length)
            {
                return false;
            }

            for (var index = 0; index < value.Length; index++)
            {
                if (bytes[offset + index] != value[index])
                {
                    return false;
                }
            }

            return true;
        }

        private async Task<ApplicationDocument> SaveDocumentAsync(
            int applicationId,
            ValidatedUpload upload,
            ICollection<string> writtenPaths,
            CancellationToken cancellationToken)
        {
            var directory = Path.Combine(
                _contentRootPath,
                "uploads",
                "application-documents",
                applicationId.ToString());

            Directory.CreateDirectory(directory);

            var storedName = $"{Guid.NewGuid():N}{upload.Extension}";
            var path = Path.Combine(directory, storedName);

            await WriteFileAsync(
                upload.File,
                path,
                writtenPaths,
                cancellationToken);

            return new ApplicationDocument
            {
                ApplicationId = applicationId,
                DocumentType = upload.Type,
                OriginalFileName = GetSafeOriginalFileName(upload.File.FileName),
                FilePath = storedName,
                ContentType = upload.ContentType,
                FileSize = upload.File.Length,
                UploadedAt = DateTime.UtcNow
            };
        }

        private async Task<Video> SaveVideoAsync(
            int applicationId,
            ValidatedUpload upload,
            ICollection<string> writtenPaths,
            CancellationToken cancellationToken)
        {
            var directory = Path.Combine(
                _contentRootPath,
                "uploads",
                "videos");

            Directory.CreateDirectory(directory);

            var storedName = $"{Guid.NewGuid():N}{upload.Extension}";
            var path = Path.Combine(directory, storedName);

            await WriteFileAsync(
                upload.File,
                path,
                writtenPaths,
                cancellationToken);

            return new Video
            {
                ApplicationId = applicationId,
                FileName = GetSafeOriginalFileName(upload.File.FileName),
                FilePath = storedName,
                ContentType = upload.ContentType,
                FileSize = upload.File.Length,
                UploadedAt = DateTime.UtcNow
            };
        }

        private static async Task WriteFileAsync(
            IFormFile file,
            string path,
            ICollection<string> writtenPaths,
            CancellationToken cancellationToken)
        {
            await using var output = new FileStream(
                path,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                81920,
                FileOptions.Asynchronous | FileOptions.SequentialScan);

            writtenPaths.Add(path);

            await file.CopyToAsync(
                output,
                cancellationToken);
        }

        private static string GetSafeOriginalFileName(string fileName)
        {
            var normalizedPath = fileName.Replace('\\', '/');
            var name = Path.GetFileName(normalizedPath);

            return string.IsNullOrWhiteSpace(name)
                ? "upload"
                : name[..Math.Min(name.Length, 255)];
        }

        private sealed record DocumentUpload(
            string DocumentType,
            IFormFile? File);

        private sealed record ValidatedUpload(
            string Type,
            IFormFile File,
            string Extension,
            string ContentType);
    }
}
