
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Supergen.API.Data;
using Supergen.API.Models;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [Route("api/admin/orders")]
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Authorize]
    public class OrderController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly ActivityLogService _activityLogService;

        public OrderController(
            ApplicationDbContext context,
            ActivityLogService activityLogService)
        {
            _context = context;
            _activityLogService = activityLogService;
        }

        // GET: api/admin/orders
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var orders = await _context.Orders
                .Include(o => o.Items)
                .OrderByDescending(o => o.CreatedAt)
                .Select(o => new
                {
                    o.Id,
                    o.CustomerName,
                    o.CustomerEmail,
                    o.CustomerPhone,
                    o.DeliveryAddress,
                    o.TotalAmount,
                    o.Status,
                    o.CreatedAt,
                    Items = o.Items.Select(i => new
                    {
                        i.Id,
                        i.KitId,
                        i.KitName,
                        i.Quantity,
                        i.UnitPrice,
                        i.Subtotal
                    })
                })
                .ToListAsync();

            return Ok(orders);
        }

        [HttpPatch("{id}/status")]
public async Task<IActionResult> UpdateStatus(
    int id,
    [FromBody] OrderStatusRequest request)
{
    var order = await _context.Orders
        .Include(o => o.Items)
        .ThenInclude(i => i.Kit)
        .FirstOrDefaultAsync(o => o.Id == id);

    if (order == null)
        return NotFound("Order not found.");

    if (order.Status == "Rejected" ||
        order.Status == "Fulfilled")
    {
        return BadRequest("This order can no longer be updated.");
    }

    if (order.Status == request.Status)
        return BadRequest("Order already has this status.");

    if (order.Status == "Pending" &&
        request.Status == "Fulfilled")
    {
        return BadRequest("An order must be confirmed before fulfillment.");
    }

    if (order.Status == "Confirmed" &&
        request.Status != "Fulfilled")
    {
        return BadRequest("A confirmed order can only be fulfilled.");
    }

    if (order.Status == "Pending" &&
        request.Status == "Confirmed")
    {
        foreach (var item in order.Items)
        {
            if (item.Kit == null ||
                item.Kit.StockQuantity < item.Quantity)
            {
                return BadRequest(
                    $"Insufficient stock for {item.KitName}.");
            }
        }

        foreach (var item in order.Items)
        {
            item.Kit!.StockQuantity -= item.Quantity;
            item.Kit.UpdatedAt = DateTime.UtcNow;
        }
    }

    order.Status = request.Status;
    order.UpdatedAt = DateTime.UtcNow;

    await _context.SaveChangesAsync();

    await _activityLogService.LogAsync(
        "Updated Order Status",
        $"Order #{order.Id} status changed to {order.Status}");

    return Ok(new
    {
        message = "Order status updated successfully.",
        order.Id,
        order.Status,
        order.UpdatedAt
    });
}

    }
}
