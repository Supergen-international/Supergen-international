using Supergen.API.Models.DTOs;

namespace Supergen.API.Services
{
    public interface IApplicationSubmissionService
    {
        Task<ApplicationSubmissionResponse> SubmitAsync(
            SubmitApplicationRequest request,
            CancellationToken cancellationToken);
    }
}
