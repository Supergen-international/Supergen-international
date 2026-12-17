using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;

namespace Supergen.API.Services
{
    public sealed class SportswearPurchaseRequestService
        : ISportswearPurchaseRequestService
    {
        private readonly ApplicationDbContext _context;

        public SportswearPurchaseRequestService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<SportswearPurchaseRequestResponse> CreateAsync(
            CreateSportswearPurchaseRequest request,
            CancellationToken cancellationToken)
        {
            var product = await _context.Kits
                .AsNoTracking()
                .Where(kit =>
                    kit.Id == request.ProductId &&
                    kit.IsAvailable &&
                    kit.IsPublished &&
                    kit.Category != null &&
                    kit.Category.IsActive)
                .Select(kit => new { kit.Id })
                .FirstOrDefaultAsync(cancellationToken);

            if (product is null)
            {
                throw new ValidationException(
                    "The selected product does not exist or is unavailable.");
            }

            var purchaseRequest = new SportswearPurchaseRequest
            {
                CustomerName = request.CustomerName.Trim(),
                Email = request.Email.Trim(),
                Phone = request.Phone.Trim(),
                Organization = CleanOptional(request.Organization) ?? string.Empty,
                KitId = product.Id,
                Quantity = request.Quantity,
                PreferredSize = CleanOptional(request.PreferredSize) ?? string.Empty,
                AdditionalRequirements =
                    CleanOptional(request.AdditionalRequirements) ?? string.Empty,
                Status = "Pending",
                CreatedAtUtc = DateTime.UtcNow
            };

            _context.SportswearPurchaseRequests.Add(purchaseRequest);
            await _context.SaveChangesAsync(cancellationToken);

            return new SportswearPurchaseRequestResponse(
                purchaseRequest.Id,
                purchaseRequest.Status,
                new DateTimeOffset(
                    DateTime.SpecifyKind(
                        purchaseRequest.CreatedAtUtc,
                        DateTimeKind.Utc)));
        }

        public async Task<IReadOnlyList<AdminSportswearPurchaseRequestResponse>> GetAllAsync(
            CancellationToken cancellationToken)
        {
            var requests = await GetRequestsQuery()
                .OrderByDescending(request => request.CreatedAtUtc)
                .ToListAsync(cancellationToken);

            return requests.Select(MapAdminRequest).ToList();
        }

        public async Task<AdminSportswearPurchaseRequestResponse?> GetByIdAsync(
            int id,
            CancellationToken cancellationToken)
        {
            var request = await GetRequestsQuery()
                .FirstOrDefaultAsync(request => request.Id == id, cancellationToken);

            return request is null ? null : MapAdminRequest(request);
        }

        private IQueryable<SportswearPurchaseRequest> GetRequestsQuery()
        {
            return _context.SportswearPurchaseRequests
                .AsNoTracking()
                .Include(request => request.Kit);
        }

        private static AdminSportswearPurchaseRequestResponse MapAdminRequest(
            SportswearPurchaseRequest request)
        {
            return new AdminSportswearPurchaseRequestResponse(
                request.Id,
                request.CustomerName,
                request.Email,
                request.Phone,
                request.Organization,
                request.KitId,
                request.Kit?.Name ?? "Product unavailable",
                request.Quantity,
                request.PreferredSize,
                request.AdditionalRequirements,
                request.Status,
                new DateTimeOffset(
                    DateTime.SpecifyKind(
                        request.CreatedAtUtc,
                        DateTimeKind.Utc)));
        }

        private static string? CleanOptional(string? value)
        {
            return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        }
    }
}
