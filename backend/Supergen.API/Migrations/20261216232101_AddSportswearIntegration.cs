using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Supergen.API.Migrations
{
    /// <inheritdoc />
    public partial class AddSportswearIntegration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "LegacySportswearId",
                table: "Kits",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsActive",
                table: "KitCategories",
                type: "bit",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<int>(
                name: "LegacySportswearId",
                table: "KitCategories",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "SportswearPurchaseRequests",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    CustomerName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Email = table.Column<string>(type: "nvarchar(320)", maxLength: 320, nullable: false),
                    Phone = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Organization = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    KitId = table.Column<int>(type: "int", nullable: false),
                    Quantity = table.Column<int>(type: "int", nullable: false),
                    PreferredSize = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    AdditionalRequirements = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    Status = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    LegacySportswearId = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SportswearPurchaseRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SportswearPurchaseRequests_Kits_KitId",
                        column: x => x.KitId,
                        principalTable: "Kits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Kits_LegacySportswearId",
                table: "Kits",
                column: "LegacySportswearId",
                unique: true,
                filter: "[LegacySportswearId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_KitCategories_LegacySportswearId",
                table: "KitCategories",
                column: "LegacySportswearId",
                unique: true,
                filter: "[LegacySportswearId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_SportswearPurchaseRequests_KitId",
                table: "SportswearPurchaseRequests",
                column: "KitId");

            migrationBuilder.CreateIndex(
                name: "IX_SportswearPurchaseRequests_LegacySportswearId",
                table: "SportswearPurchaseRequests",
                column: "LegacySportswearId",
                unique: true,
                filter: "[LegacySportswearId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SportswearPurchaseRequests");

            migrationBuilder.DropIndex(
                name: "IX_Kits_LegacySportswearId",
                table: "Kits");

            migrationBuilder.DropIndex(
                name: "IX_KitCategories_LegacySportswearId",
                table: "KitCategories");

            migrationBuilder.DropColumn(
                name: "LegacySportswearId",
                table: "Kits");

            migrationBuilder.DropColumn(
                name: "IsActive",
                table: "KitCategories");

            migrationBuilder.DropColumn(
                name: "LegacySportswearId",
                table: "KitCategories");
        }
    }
}
