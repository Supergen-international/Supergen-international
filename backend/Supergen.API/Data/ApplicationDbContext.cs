using Microsoft.EntityFrameworkCore;
using Supergen.API.Models;


namespace Supergen.API.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(
            DbContextOptions<ApplicationDbContext> options
        ) : base(options)
        {
        }

        public DbSet<Admin> Admins => Set<Admin>();

        public DbSet<Candidate> Candidates => Set<Candidate>();

        public DbSet<Application> Applications => Set<Application>();

        public DbSet<ApplicationDocument> ApplicationDocuments => Set<ApplicationDocument>();

        public DbSet<Video> Videos => Set<Video>();

        public DbSet<ActivityLog> ActivityLogs => Set<ActivityLog>();

        public DbSet<Scholarship> Scholarships => Set<Scholarship>();

        public DbSet<InternationalPartner> InternationalPartners => Set<InternationalPartner>();

        public DbSet<Competition> Competitions { get; set; }
public DbSet<Team> Teams { get; set; }
public DbSet<CompetitionTeam> CompetitionTeams { get; set; }
public DbSet<Match> Matches { get; set; }
public DbSet<Order> Orders { get; set; }
public DbSet<OrderItem> OrderItems { get; set; }

        public DbSet<Kit> Kits => Set<Kit>();
public DbSet<KitCategory> KitCategories => Set<KitCategory>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<Admin>()
                .HasIndex(a => a.Email)
                .IsUnique();

            modelBuilder.Entity<Candidate>()
                .HasIndex(c => c.Email)
                .IsUnique();

            modelBuilder.Entity<Application>()
                .HasOne(a => a.Candidate)
                .WithMany(c => c.Applications)
                .HasForeignKey(a => a.CandidateId);

            modelBuilder.Entity<ApplicationDocument>()
                .HasOne(d => d.Application)
                .WithMany(a => a.Documents)
                .HasForeignKey(d => d.ApplicationId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<ApplicationDocument>()
                .HasIndex(d => new { d.ApplicationId, d.DocumentType })
                .IsUnique();

            modelBuilder.Entity<ApplicationDocument>()
                .Property(d => d.DocumentType)
                .HasMaxLength(50);

            modelBuilder.Entity<ApplicationDocument>()
                .Property(d => d.OriginalFileName)
                .HasMaxLength(255);

            modelBuilder.Entity<ApplicationDocument>()
                .Property(d => d.FilePath)
                .HasMaxLength(80);

            modelBuilder.Entity<ApplicationDocument>()
                .Property(d => d.ContentType)
                .HasMaxLength(150);

            modelBuilder.Entity<Application>()
                .Property(a => a.Height)
                .HasPrecision(5, 2);

            modelBuilder.Entity<Application>()
                .Property(a => a.Weight)
                .HasPrecision(5, 2);

            modelBuilder.Entity<Video>()
                .HasOne(v => v.Application)
                .WithOne(a => a.Video)
                .HasForeignKey<Video>(v => v.ApplicationId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<ActivityLog>()
                .HasOne(a => a.Admin)
                .WithMany()
                .HasForeignKey(a => a.AdminId);

            modelBuilder.Entity<Kit>()
    .HasOne(k => k.Category)
    .WithMany(c => c.Kits)
    .HasForeignKey(k => k.CategoryId)
    .OnDelete(DeleteBehavior.Restrict);

modelBuilder.Entity<Kit>()
    .Property(k => k.Price)
    .HasPrecision(18, 2);

modelBuilder.Entity<KitCategory>()
    .HasIndex(c => c.Name)
    .IsUnique();

modelBuilder.Entity<InternationalPartner>()
    .HasIndex(p => new { p.OrganizationName, p.Country })
    .IsUnique();


// Competition and Team relationship
modelBuilder.Entity<CompetitionTeam>()
    .HasKey(ct => new { ct.CompetitionId, ct.TeamId });

modelBuilder.Entity<CompetitionTeam>()
    .HasOne(ct => ct.Competition)
    .WithMany(c => c.CompetitionTeams)
    .HasForeignKey(ct => ct.CompetitionId)
    .OnDelete(DeleteBehavior.Cascade);

modelBuilder.Entity<CompetitionTeam>()
    .HasOne(ct => ct.Team)
    .WithMany(t => t.CompetitionTeams)
    .HasForeignKey(ct => ct.TeamId)
    .OnDelete(DeleteBehavior.Restrict);

// Match and Competition relationship
modelBuilder.Entity<Match>()
    .HasOne(m => m.Competition)
    .WithMany(c => c.Matches)
    .HasForeignKey(m => m.CompetitionId)
    .OnDelete(DeleteBehavior.Restrict);

// Match and Home Team relationship
modelBuilder.Entity<Match>()
    .HasOne(m => m.HomeTeam)
    .WithMany()
    .HasForeignKey(m => m.HomeTeamId)
    .OnDelete(DeleteBehavior.Restrict);

// Match and Away Team relationship
modelBuilder.Entity<Match>()
    .HasOne(m => m.AwayTeam)
    .WithMany()
    .HasForeignKey(m => m.AwayTeamId)
    .OnDelete(DeleteBehavior.Restrict);
    // Order configuration
modelBuilder.Entity<Order>()
    .Property(o => o.TotalAmount)
    .HasPrecision(18, 2);

modelBuilder.Entity<Order>()
    .HasMany(o => o.Items)
    .WithOne(i => i.Order)
    .HasForeignKey(i => i.OrderId)
    .OnDelete(DeleteBehavior.Cascade);

// Order item configuration
modelBuilder.Entity<OrderItem>()
    .Property(i => i.UnitPrice)
    .HasPrecision(18, 2);

modelBuilder.Entity<OrderItem>()
    .Property(i => i.Subtotal)
    .HasPrecision(18, 2);

modelBuilder.Entity<OrderItem>()
    .HasOne(i => i.Kit)
    .WithMany()
    .HasForeignKey(i => i.KitId)
    .OnDelete(DeleteBehavior.Restrict);

        }
    }
}