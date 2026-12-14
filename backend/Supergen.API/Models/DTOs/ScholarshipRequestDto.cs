using System.ComponentModel.DataAnnotations;

namespace Supergen.API.Models.DTOs
{
    public class ScholarshipRequestDto
    {
        [Required]
        public string Title { get; set; } = string.Empty;

        [Required]
        public string Description { get; set; } = string.Empty;

        public bool IsOpen { get; set; }

        public DateTime? Deadline { get; set; }
    }
}
