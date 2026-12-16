using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Supergen.API.Migrations
{
    /// <inheritdoc />
    public partial class AddAcademyApplicationFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "AcademyRulesAgreement",
                table: "Applications",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Achievements",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "City",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ContactPermission",
                table: "Applications",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "CountryOfResidence",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CurrentClub",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "DateOfBirth",
                table: "Applications",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EmergencyContactNumber",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ExistingInjuries",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FitnessLevel",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Gender",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "GuardianConsent",
                table: "Applications",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "GuardianEmailAddress",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GuardianFullName",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GuardianPhoneNumber",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GuardianRelationship",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Height",
                table: "Applications",
                type: "decimal(5,2)",
                precision: 5,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HighlightVideoUrl",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HomeAddress",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "InformationAccuracy",
                table: "Applications",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Nationality",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "PhotographyConsent",
                table: "Applications",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "PreferredFoot",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PreferredPosition",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PreviousClubs",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PreviousCompetitions",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "PrivacyPolicyAgreement",
                table: "Applications",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "SecondaryPosition",
                table: "Applications",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Weight",
                table: "Applications",
                type: "decimal(5,2)",
                precision: 5,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "YearsOfExperience",
                table: "Applications",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ApplicationDocuments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ApplicationId = table.Column<int>(type: "int", nullable: false),
                    DocumentType = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    OriginalFileName = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    FilePath = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    ContentType = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    FileSize = table.Column<long>(type: "bigint", nullable: false),
                    UploadedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ApplicationDocuments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ApplicationDocuments_Applications_ApplicationId",
                        column: x => x.ApplicationId,
                        principalTable: "Applications",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ApplicationDocuments_ApplicationId_DocumentType",
                table: "ApplicationDocuments",
                columns: new[] { "ApplicationId", "DocumentType" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ApplicationDocuments");

            migrationBuilder.DropColumn(
                name: "AcademyRulesAgreement",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "Achievements",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "City",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "ContactPermission",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "CountryOfResidence",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "CurrentClub",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "DateOfBirth",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "EmergencyContactNumber",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "ExistingInjuries",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "FitnessLevel",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "Gender",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "GuardianConsent",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "GuardianEmailAddress",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "GuardianFullName",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "GuardianPhoneNumber",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "GuardianRelationship",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "Height",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "HighlightVideoUrl",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "HomeAddress",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "InformationAccuracy",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "Nationality",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "PhotographyConsent",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "PreferredFoot",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "PreferredPosition",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "PreviousClubs",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "PreviousCompetitions",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "PrivacyPolicyAgreement",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "SecondaryPosition",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "Weight",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "YearsOfExperience",
                table: "Applications");
        }
    }
}
