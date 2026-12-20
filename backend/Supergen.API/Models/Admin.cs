namespace Supergen.API.Models
{
    public class Admin
    {
        public int Id { get; set; }

        public string FullName { get; set; } = string.Empty;

        public string Email { get; set; } = string.Empty;

        public string PasswordHash { get; set; } = string.Empty;

        public string Role { get; set; } = "Administrator";

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
