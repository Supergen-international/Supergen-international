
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
        public DbSet<Sponsorship> Sponsorships => Set<Sponsorship>();

        public DbSet<Competition> Competitions { get; set; }
        public DbSet<Team> Teams { get; set; }
        public DbSet<CompetitionTeam> CompetitionTeams { get; set; }
        public DbSet<Match> Matches { get; set; }
        public DbSet<Order> Orders { get; set; }
        public DbSet<OrderItem> OrderItems { get; set; }

        public DbSet<Kit> Kits => Set<Kit>();
        public DbSet<KitCategory> KitCategories => Set<KitCategory>();

        public DbSet<SportswearPurchaseRequest> SportswearPurchaseRequests
            => Set<SportswearPurchaseRequest>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Admin configuration
            modelBuilder.Entity<Admin>()
                .HasIndex(a => a.Email)
                .IsUnique();

            modelBuilder.Entity<Admin>()
                .Property(a => a.Role)
                .HasMaxLength(50)
                .HasDefaultValue("Administrator");

            // Candidate configuration
           modelBuilder.Entity<Candidate>()
    .Property(c => c.Status)
    .HasMaxLength(20)
    .HasDefaultValue("Active");

            // Application configuration
            modelBuilder.Entity<Application>()
                .HasOne(a => a.Candidate)
                .WithMany(c => c.Applications)
                .HasForeignKey(a => a.CandidateId);

            // Application document configuration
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

            // Application physical measurements
            modelBuilder.Entity<Application>()
                .Property(a => a.Height)
                .HasPrecision(5, 2);

            modelBuilder.Entity<Application>()
                .Property(a => a.Weight)
                .HasPrecision(5, 2);

            // Video configuration
            modelBuilder.Entity<Video>()
                .HasOne(v => v.Application)
                .WithOne(a => a.Video)
                .HasForeignKey<Video>(v => v.ApplicationId)
                .OnDelete(DeleteBehavior.Cascade);

            // Activity log configuration
            modelBuilder.Entity<ActivityLog>()
                .HasOne(a => a.Admin)
                .WithMany()
                .HasForeignKey(a => a.AdminId)
                .OnDelete(DeleteBehavior.SetNull);

            // Kit and KitCategory relationship
            modelBuilder.Entity<Kit>()
                .HasOne(k => k.Category)
                .WithMany(c => c.Kits)
                .HasForeignKey(k => k.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            modelBuilder.Entity<Kit>()
                .Property(k => k.Price)
                .HasPrecision(18, 2);

            // KitCategory configuration
            modelBuilder.Entity<KitCategory>()
                .HasIndex(c => c.Name)
                .IsUnique();

            modelBuilder.Entity<KitCategory>()
                .Property(c => c.IsActive)
                .HasDefaultValue(true);

            modelBuilder.Entity<KitCategory>()
                .HasIndex(c => c.LegacySportswearId)
                .IsUnique();

            // Kit legacy ID configuration
            modelBuilder.Entity<Kit>()
                .HasIndex(k => k.LegacySportswearId)
                .IsUnique();

            // Sportswear purchase request configuration
            modelBuilder.Entity<SportswearPurchaseRequest>()
                .HasIndex(r => r.LegacySportswearId)
                .IsUnique();

            modelBuilder.Entity<SportswearPurchaseRequest>()
                .HasOne(r => r.Kit)
                .WithMany()
                .HasForeignKey(r => r.KitId)
                .OnDelete(DeleteBehavior.Restrict);

            // Sportswear purchase request column lengths
            modelBuilder.Entity<SportswearPurchaseRequest>()
                .Property(r => r.CustomerName)
                .HasMaxLength(100);

            modelBuilder.Entity<SportswearPurchaseRequest>()
                .Property(r => r.Email)
                .HasMaxLength(320);

            modelBuilder.Entity<SportswearPurchaseRequest>()
                .Property(r => r.Phone)
                .HasMaxLength(30);

            modelBuilder.Entity<SportswearPurchaseRequest>()
                .Property(r => r.Organization)
                .HasMaxLength(150);

            modelBuilder.Entity<SportswearPurchaseRequest>()
                .Property(r => r.PreferredSize)
                .HasMaxLength(50);

            modelBuilder.Entity<SportswearPurchaseRequest>()
                .Property(r => r.AdditionalRequirements)
                .HasMaxLength(1000);

            modelBuilder.Entity<SportswearPurchaseRequest>()
                .Property(r => r.Status)
                .HasMaxLength(30);

            // International Relations configuration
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
