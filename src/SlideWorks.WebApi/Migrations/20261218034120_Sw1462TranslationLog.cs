using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SlideWorks.WebApi.Migrations
{
    /// <inheritdoc />
    public partial class Sw1462TranslationLog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "TranslationLog",
                table: "TranslationDebugSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "CleanedText",
                table: "CaptionLines",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "LogClearedAt",
                table: "CaptionLines",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "Logged",
                table: "CaptionLines",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "RevisedText",
                table: "CaptionLines",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Text",
                table: "CaptionDeliveries",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaptionLines_Logged_RunId",
                table: "CaptionLines",
                columns: new[] { "Logged", "RunId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CaptionLines_Logged_RunId",
                table: "CaptionLines");

            migrationBuilder.DropColumn(
                name: "TranslationLog",
                table: "TranslationDebugSettings");

            migrationBuilder.DropColumn(
                name: "CleanedText",
                table: "CaptionLines");

            migrationBuilder.DropColumn(
                name: "LogClearedAt",
                table: "CaptionLines");

            migrationBuilder.DropColumn(
                name: "Logged",
                table: "CaptionLines");

            migrationBuilder.DropColumn(
                name: "RevisedText",
                table: "CaptionLines");

            migrationBuilder.DropColumn(
                name: "Text",
                table: "CaptionDeliveries");
        }
    }
}
