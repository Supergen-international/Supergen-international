using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Supergen.API.Data;

#nullable disable

namespace Supergen.API.Migrations
{
    [DbContext(typeof(ApplicationDbContext))]
    [Migration("20261218100000_AddPublicActivityLogEntries")]
    public partial class AddPublicActivityLogEntries : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ActivityLogs_Admins_AdminId",
                table: "ActivityLogs");

            migrationBuilder.AlterColumn<int>(
                name: "AdminId",
                table: "ActivityLogs",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddForeignKey(
                name: "FK_ActivityLogs_Admins_AdminId",
                table: "ActivityLogs",
                column: "AdminId",
                principalTable: "Admins",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ActivityLogs_Admins_AdminId",
                table: "ActivityLogs");

            migrationBuilder.Sql(
                "UPDATE ActivityLogs SET AdminId = (SELECT TOP 1 Id FROM Admins ORDER BY Id) WHERE AdminId IS NULL");

            migrationBuilder.AlterColumn<int>(
                name: "AdminId",
                table: "ActivityLogs",
                type: "int",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);

            migrationBuilder.AddForeignKey(
                name: "FK_ActivityLogs_Admins_AdminId",
                table: "ActivityLogs",
                column: "AdminId",
                principalTable: "Admins",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
