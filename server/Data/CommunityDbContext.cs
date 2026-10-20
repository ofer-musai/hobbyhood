using BaseWebApp.Server.Models;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Data;

public class CommunityDbContext(DbContextOptions<CommunityDbContext> options) : DbContext(options)
{
    public DbSet<CommunityProfile> Profiles => Set<CommunityProfile>();
    public DbSet<HobbyGroup> Groups => Set<HobbyGroup>();
    public DbSet<GroupMembership> Memberships => Set<GroupMembership>();
    public DbSet<GroupMeetup> GroupMeetups => Set<GroupMeetup>();
    public DbSet<GroupRsvp> Rsvps => Set<GroupRsvp>();
    public DbSet<GroupMessage> Messages => Set<GroupMessage>();
    public DbSet<ModerationReport> Reports => Set<ModerationReport>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        configurationBuilder.Properties<MembershipStatus>().HaveConversion<EnumNameConverter<MembershipStatus>>();
        configurationBuilder.Properties<MeetupStatus>().HaveConversion<EnumNameConverter<MeetupStatus>>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<CommunityProfile>().HasIndex(profile => profile.Email).IsUnique();
        modelBuilder.Entity<HobbyGroup>().HasOne<CommunityProfile>().WithMany().HasForeignKey(group => group.OwnerId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<HobbyGroup>().HasIndex(group => group.Hobby);
        modelBuilder.Entity<GroupMembership>().HasIndex(member => new { member.GroupId, member.ProfileId }).IsUnique();
        modelBuilder.Entity<GroupMembership>().HasOne<HobbyGroup>().WithMany().HasForeignKey(member => member.GroupId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<GroupMembership>().HasOne<CommunityProfile>().WithMany().HasForeignKey(member => member.ProfileId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<GroupMeetup>().HasOne<HobbyGroup>().WithMany().HasForeignKey(meetup => meetup.GroupId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<GroupMeetup>().HasOne<CommunityProfile>().WithMany().HasForeignKey(meetup => meetup.ProposedById).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<GroupMeetup>().Property(meetup => meetup.Revision).IsConcurrencyToken();
        modelBuilder.Entity<GroupRsvp>().HasIndex(rsvp => new { rsvp.MeetupId, rsvp.ProfileId }).IsUnique();
        modelBuilder.Entity<GroupRsvp>().HasOne<GroupMeetup>().WithMany().HasForeignKey(rsvp => rsvp.MeetupId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<GroupRsvp>().HasOne<CommunityProfile>().WithMany().HasForeignKey(rsvp => rsvp.ProfileId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<GroupMessage>().HasIndex(message => new { message.GroupId, message.Id });
        modelBuilder.Entity<GroupMessage>().HasOne<HobbyGroup>().WithMany().HasForeignKey(message => message.GroupId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<GroupMessage>().HasOne<CommunityProfile>().WithMany().HasForeignKey(message => message.AuthorId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<ModerationReport>().HasOne<CommunityProfile>().WithMany().HasForeignKey(report => report.ReporterId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<ModerationReport>().HasOne<HobbyGroup>().WithMany().HasForeignKey(report => report.GroupId).OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<ModerationReport>().HasOne<CommunityProfile>().WithMany().HasForeignKey(report => report.SubjectProfileId).OnDelete(DeleteBehavior.SetNull);
    }
}