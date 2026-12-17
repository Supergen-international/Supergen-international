using System.Text.Json.Serialization;

namespace Supergen.API.Models
{
    public class Kit
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public decimal Price { get; set; }
        public int StockQuantity { get; set; }
        public string? ImagePath { get; set; }
        public bool IsAvailable { get; set; } = true;
        public bool IsPublished { get; set; } = false;
        public int CategoryId { get; set; }
        public KitCategory? Category { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? UpdatedAt { get; set; }

        [JsonIgnore]
        public int? LegacySportswearId { get; set; }
    }
}