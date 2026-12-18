using Supergen.API.Models.DTOs;

namespace Supergen.API.Services
{
    public interface ISportswearPurchaseRequestService
    {
        Task<SportswearPurchaseRequestResponse> CreateAsync(
            CreateSportswearPurchaseRequest request,
            CancellationToken cancellationToken);

        Task<IReadOnlyList<AdminSportswearPurchaseRequestResponse>> GetAllAsync(
            CancellationToken cancellationToken);

        Task<AdminSportswearPurchaseRequestResponse?> GetByIdAsync(
            int id,
            CancellationToken cancellationToken);
        Task<AdminSportswearPurchaseRequestResponse?> UpdateAsync(
            int id,
            UpdateSportswearPurchaseRequest request,
            CancellationToken cancellationToken);
    }
}
