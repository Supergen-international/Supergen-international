
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    
    [Route("api/orders")]
    [ApiController]
    public class CustomerOrderController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;

        public CustomerOrderController(
            ApplicationDbContext context,
            ActivityLogService activityLogService)
        {
            _context = context;
            _activityLogService = activityLogService;
        }

        // POST: api/orders
        [HttpPost]
        public async Task<IActionResult> Create(
            [FromBody] OrderRequest request)
        {
            var kitIds = request.Items
                .Select(i => i.KitId)
                .ToList();

            if (kitIds.Distinct().Count() != kitIds.Count)
            {
                return BadRequest(
                    "A kit can only appear once in an order. Combine its quantities.");
            }

            var kits = await _context.Kits
                .Where(k => kitIds.Contains(k.Id))
                .ToListAsync();

            if (kits.Count != kitIds.Count)
                return BadRequest("One or more kits were not found.");

            foreach (var kit in kits)
            {
                if (!kit.IsAvailable ||
                    !kit.IsPublished ||
                    kit.StockQuantity <= 0)
                {
                    return BadRequest(
                        $"The kit '{kit.Name}' is currently unavailable.");
                }

                var requestedQuantity = request.Items
                    .First(i => i.KitId == kit.Id).Quantity;

                if (requestedQuantity > kit.StockQuantity)
                {
                    return BadRequest(
                        $"Not enough stock for '{kit.Name}'. Available: {kit.StockQuantity}.");
                }
            }

            var order = new Order
            {
                CustomerName = request.CustomerName,
                CustomerEmail = request.CustomerEmail,
                CustomerPhone = request.CustomerPhone,
                DeliveryAddress = request.DeliveryAddress,
                Status = "Pending",
                CreatedAt = DateTime.UtcNow
            };

            foreach (var kit in kits)
            {
                var quantity = request.Items
                    .First(i => i.KitId == kit.Id).Quantity;

                var subtotal = kit.Price * quantity;

                order.Items.Add(new OrderItem
                {
                    KitId = kit.Id,
                    KitName = kit.Name,
                    Quantity = quantity,
                    UnitPrice = kit.Price,
                    Subtotal = subtotal
                });

                order.TotalAmount += subtotal;
            }

            _context.Orders.Add(order);

            await _context.SaveChangesAsync();

            await _activityLogService.LogPublicEventAsync(
                "New Kit Order",
                $"{order.CustomerName} placed order #{order.Id} for {order.Items.Sum(item => item.Quantity)} item(s).");

            return CreatedAtAction(
                nameof(GetOrderConfirmation),
                new { id = order.Id },
                new
                {
                    order.Id,
                    order.CustomerName,
                    order.TotalAmount,
                    order.Status,
                    order.CreatedAt
                });
        }

        // GET: api/orders/5/confirmation
        [HttpGet("{id}/confirmation")]
        public async Task<IActionResult> GetOrderConfirmation(int id)
        {
            var order = await _context.Orders
                .Where(o => o.Id == id)
                .Select(o => new
                {
                    o.Id,
                    o.CustomerName,
                    o.TotalAmount,
                    o.Status,
                    o.CreatedAt
                })
                .FirstOrDefaultAsync();

            if (order == null)
                return NotFound("Order not found.");

            return Ok(order);
        }
    }
}
