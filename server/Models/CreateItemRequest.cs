using System.ComponentModel.DataAnnotations;

namespace BaseWebApp.Server.Models;

public class CreateItemRequest
{
    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Description { get; set; }
}
