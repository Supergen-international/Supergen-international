
using System.Text.Json.Serialization;

namespace Supergen.API.Models
{
    public class SportswearPurchaseRequest
    {
        public int Id { get; set; }

        public string CustomerName { get; set; } = string.Empty;

        public string Email { get; set; } = string.Empty;

        public string Phone { get; set; } = string.Empty;

        public string Organization { get; set; } = string.Empty;

        public Kit? Kit { get; set; }

        // Historical product name
        public int Quantity { get; set; }

        public string PreferredSize { get; set; } = string.Empty;

        public string AdditionalRequirements { get; set; } = string.Empty;

        public string Status { get; set; } = "Pending";

        public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

        public int? KitId { get; set; }

        public string KitName { get; set; } = string.Empty;

        [JsonIgnore]
        public int? LegacySportswearId { get; set; }
    }
}
