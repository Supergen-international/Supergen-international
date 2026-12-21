namespace Supergen.API.Models
{
    public class OrderItem
    {
        public int Id { get; set; }

        public int? KitId { get; set; }

        public int OrderId { get; set; }
        public Order? Order { get; set; }

        public Kit? Kit { get; set; }

        public string KitName { get; set; } = string.Empty;

        public int Quantity { get; set; }

        public decimal UnitPrice { get; set; }

        public decimal Subtotal { get; set; }
    }
}