using System.Text.Json.Serialization;

namespace Supergen.API.Models
{
    public class KitCategory
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool IsActive { get; set; } = true;

        public ICollection<Kit> Kits { get; set; } = new List<Kit>();

        [JsonIgnore]
        public int? LegacySportswearId { get; set; }
    }
}