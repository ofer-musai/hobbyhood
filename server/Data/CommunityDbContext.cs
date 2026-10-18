using BaseWebApp.Server.Models;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Data;

public class CommunityDbContext(DbContextOptions<CommunityDbContext> options) : DbContext(options)
{
    public DbSet<CommunityProfile> Profiles => Set<CommunityProfile>();
    public DbSet<CommunityConnection> Connections => Set<CommunityConnection>();
    public DbSet<CommunityMeetup> Meetups => Set<CommunityMeetup>();

    public async Task InitializeMeetups()
    {
        await Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "Meetups" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_Meetups" PRIMARY KEY AUTOINCREMENT,
                "OrganizerId" INTEGER NOT NULL REFERENCES "Profiles" ("Id") ON DELETE RESTRICT,
                "PartnerId" INTEGER NOT NULL REFERENCES "Profiles" ("Id") ON DELETE RESTRICT,
                "ProposedById" INTEGER NOT NULL,
                "Hobby" TEXT NOT NULL,
                "Place" TEXT NOT NULL,
                "Notes" TEXT NOT NULL,
                "StartsAtUtc" TEXT NOT NULL,
                "DurationMinutes" INTEGER NOT NULL,
                "Status" TEXT NOT NULL,
                "Revision" INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS "IX_Meetups_OrganizerId" ON "Meetups" ("OrganizerId");
            CREATE INDEX IF NOT EXISTS "IX_Meetups_PartnerId" ON "Meetups" ("PartnerId");
            """);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<CommunityProfile>().HasIndex(profile => profile.Email).IsUnique();
        modelBuilder.Entity<CommunityConnection>().HasIndex(connection => new { connection.SenderId, connection.RecipientId }).IsUnique();
        modelBuilder.Entity<CommunityConnection>().HasOne<CommunityProfile>().WithMany().HasForeignKey(connection => connection.SenderId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<CommunityConnection>().HasOne<CommunityProfile>().WithMany().HasForeignKey(connection => connection.RecipientId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<CommunityMeetup>().HasOne<CommunityProfile>().WithMany().HasForeignKey(meetup => meetup.OrganizerId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<CommunityMeetup>().HasOne<CommunityProfile>().WithMany().HasForeignKey(meetup => meetup.PartnerId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<CommunityMeetup>().Property(meetup => meetup.Revision).IsConcurrencyToken();
        modelBuilder.Entity<CommunityMeetup>().Property(meetup => meetup.StartsAtUtc)
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
    }
}