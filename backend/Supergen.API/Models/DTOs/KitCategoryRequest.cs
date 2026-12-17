using System.ComponentModel.DataAnnotations;

namespace Supergen.API.Models.DTOs
{
    public class KitCategoryRequest
    {
        [Required]
        [StringLength(100)]
        public string Name { get; set; } = string.Empty;

        [StringLength(500)]
        public string? Description { get; set; }

        public bool? IsActive { get; set; }
    }
}