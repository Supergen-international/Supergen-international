using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Services
{
    public sealed class SportswearPurchaseRequestService
        : ISportswearPurchaseRequestService
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;
        private readonly CatalogChangeNotifier _catalogChangeNotifier;
        private readonly ClientEmailService _clientEmailService;

        public SportswearPurchaseRequestService(
            ApplicationDbContext context,
            ActivityLogService activityLogService,
            CatalogChangeNotifier catalogChangeNotifier,
            ClientEmailService clientEmailService)
        {
            _context = context;
            _activityLogService = activityLogService;
            _catalogChangeNotifier = catalogChangeNotifier;
            _clientEmailService = clientEmailService;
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
                .Select(kit => new { kit.Id, kit.Name })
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

            await _activityLogService.LogPublicEventAsync(
                "New Kit Order",
                $"{purchaseRequest.CustomerName} requested {purchaseRequest.Quantity} × {product.Name} kit(s).");
            _catalogChangeNotifier.NotifyOrderChanged();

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

        public async Task<AdminSportswearPurchaseRequestResponse?> UpdateAsync(
            int id,
            UpdateSportswearPurchaseRequest request,
            CancellationToken cancellationToken)
        {
            var purchaseRequest = await _context.SportswearPurchaseRequests
                .Include(item => item.Kit)
                .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

            if (purchaseRequest is null) return null;

            var status = request.Status?.Trim() ?? string.Empty;
            status = status.Length == 0
                ? "Pending"
                : char.ToUpperInvariant(status[0]) + status[1..].ToLowerInvariant();
            if (status is not ("Pending" or "Approved" or "Rejected"))
                throw new ValidationException("Order status must be Pending, Approved, or Rejected.");
            if (request.Quantity < 1 || request.Quantity > 10000)
                throw new ValidationException("Quantity must be between 1 and 10,000.");

            purchaseRequest.Status = status;
            purchaseRequest.Organization = CleanOptional(request.Organization) ?? string.Empty;
            purchaseRequest.Quantity = request.Quantity;
            purchaseRequest.PreferredSize = CleanOptional(request.PreferredSize) ?? string.Empty;
            purchaseRequest.AdditionalRequirements = CleanOptional(request.AdditionalRequirements) ?? string.Empty;
            await _context.SaveChangesAsync(cancellationToken);
            await _activityLogService.LogAsync(
                "Updated Kit Order",
                $"Order #{purchaseRequest.Id} was updated to {status}.",
                cancellationToken);
            await _clientEmailService.SendOrderStatusAsync(
                purchaseRequest.Email,
                purchaseRequest.Kit?.Name ?? "your kit order",
                status,
                cancellationToken);
            _catalogChangeNotifier.NotifyOrderChanged();
            return MapAdminRequest(purchaseRequest);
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
