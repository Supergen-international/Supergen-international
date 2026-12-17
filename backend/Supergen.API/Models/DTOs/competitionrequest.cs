
using System.ComponentModel.DataAnnotations;

namespace Supergen.API.Models.DTOs
{
    public class CompetitionRequest
    {
        [Required]
        [StringLength(150)]
        public string Name { get; set; } = string.Empty;

        [Required]
        [StringLength(2000)]
        public string Description { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        public string CompetitionType { get; set; } = string.Empty;

        [Required]
        [StringLength(200)]
        public string Location { get; set; } = string.Empty;

        public DateTime StartDate { get; set; }

        public DateTime EndDate { get; set; }

        [Required]
        [RegularExpression("^(Upcoming|Ongoing|Completed|Cancelled)$")]
        public string Status { get; set; } = "Upcoming";

        public bool IsPublished { get; set; } = false;

        public List<int>? TeamIds { get; set; }
    }
}
