using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [AllowAnonymous]
    [Route("api/applications")]
    public sealed class ApplicationSubmissionController : ControllerBase
    {
        private const long MaximumRequestBytes = 180 * 1024 * 1024;
        private readonly IApplicationSubmissionService _submissionService;

        public ApplicationSubmissionController(
            IApplicationSubmissionService submissionService)
        {
            _submissionService = submissionService;
        }

        /// <summary>Submits an academy application for administrative review.</summary>
        [HttpPost]
        [Consumes("multipart/form-data")]
        [RequestSizeLimit(MaximumRequestBytes)]
        [RequestFormLimits(MultipartBodyLengthLimit = MaximumRequestBytes)]
        [ProducesResponseType(
            typeof(ApplicationSubmissionResponse),
            StatusCodes.Status201Created)]
        [ProducesResponseType(
            typeof(ValidationProblemDetails),
            StatusCodes.Status400BadRequest)]
        public async Task<ActionResult<ApplicationSubmissionResponse>> Submit(
            [FromForm] SubmitApplicationRequest request,
            CancellationToken cancellationToken)
        {
            var response = await _submissionService.SubmitAsync(
                request,
                cancellationToken);

            return Created(
                $"/api/admin/applications/{response.Id}",
                response);
        }
    }
}
