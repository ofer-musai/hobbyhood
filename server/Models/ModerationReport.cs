namespace BaseWebApp.Server.Models;

public class ModerationReport
{
    public int Id { get; set; }
    public int ReporterId { get; set; }
    public int? GroupId { get; set; }
    public int? SubjectProfileId { get; set; }
    public string Reason { get; set; } = "";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public bool Resolved { get; set; }
}
