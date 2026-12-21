using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Supergen.API.Migrations
{
    /// <inheritdoc />
    public partial class PreserveHistoryWhenDeletingKits : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_OrderItems_Kits_KitId",
                table: "OrderItems");

            migrationBuilder.DropForeignKey(
                name: "FK_SportswearPurchaseRequests_Kits_KitId",
                table: "SportswearPurchaseRequests");

            migrationBuilder.AlterColumn<int>(
                name: "KitId",
                table: "SportswearPurchaseRequests",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddColumn<string>(
                name: "KitName",
                table: "SportswearPurchaseRequests",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AlterColumn<int>(
                name: "KitId",
                table: "OrderItems",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddForeignKey(
                name: "FK_OrderItems_Kits_KitId",
                table: "OrderItems",
                column: "KitId",
                principalTable: "Kits",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_SportswearPurchaseRequests_Kits_KitId",
                table: "SportswearPurchaseRequests",
                column: "KitId",
                principalTable: "Kits",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_OrderItems_Kits_KitId",
                table: "OrderItems");

            migrationBuilder.DropForeignKey(
                name: "FK_SportswearPurchaseRequests_Kits_KitId",
                table: "SportswearPurchaseRequests");

            migrationBuilder.DropColumn(
                name: "KitName",
                table: "SportswearPurchaseRequests");

            migrationBuilder.AlterColumn<int>(
                name: "KitId",
                table: "SportswearPurchaseRequests",
                type: "int",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);

            migrationBuilder.AlterColumn<int>(
                name: "KitId",
                table: "OrderItems",
                type: "int",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);

            migrationBuilder.AddForeignKey(
                name: "FK_OrderItems_Kits_KitId",
                table: "OrderItems",
                column: "KitId",
                principalTable: "Kits",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_SportswearPurchaseRequests_Kits_KitId",
                table: "SportswearPurchaseRequests",
                column: "KitId",
                principalTable: "Kits",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
