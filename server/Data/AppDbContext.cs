using BaseWebApp.Server.Models;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Item> Items => Set<Item>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // SQLite drops DateTimeKind; restore it as UTC on read.
        modelBuilder.Entity<Item>()
            .Property(i => i.CreatedAt)
            .HasConversion(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
    }
}
