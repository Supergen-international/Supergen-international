namespace Supergen.API.Models
{
    public class ActivityLog
    {
        public int Id { get; set; }

        public int? AdminId { get; set; }

        public string Action { get; set; } = string.Empty;

        public string? Details { get; set; }

        public DateTime Timestamp { get; set; } = DateTime.UtcNow;

        public Admin? Admin { get; set; }
    }
}
