using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SlideWorks.WebApi.Migrations.Postgres
{
    /// <inheritdoc />
    public partial class Sw944QuestionLanguages : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Language",
                table: "Questions",
                type: "text",
                nullable: false,
                defaultValue: "en");

            migrationBuilder.Sql(SlideWorks.WebApi.Migrations.Sw944QuestionLanguages.BackfillLanguageSql);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "WithdrawnAt",
                table: "Questions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "QuestionTranslations",
                columns: table => new
                {
                    RoundId = table.Column<Guid>(type: "uuid", nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    Language = table.Column<string>(type: "text", nullable: false),
                    Text = table.Column<string>(type: "text", nullable: true),
                    ModelId = table.Column<string>(type: "text", nullable: true),
                    Ms = table.Column<int>(type: "integer", nullable: true),
                    Outcome = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_QuestionTranslations", x => new { x.RoundId, x.Position, x.Language });
                    table.CheckConstraint("CK_QuestionTranslations_Outcome", "\"Outcome\" IN ('Translated', 'Failed')");
                    table.CheckConstraint("CK_QuestionTranslations_Text", "(\"Outcome\" = 'Translated' AND \"Text\" IS NOT NULL) OR (\"Outcome\" <> 'Translated' AND \"Text\" IS NULL)");
                    table.ForeignKey(
                        name: "FK_QuestionTranslations_Questions_RoundId_Position",
                        columns: x => new { x.RoundId, x.Position },
                        principalTable: "Questions",
                        principalColumns: new[] { "RoundId", "Position" },
                        onDelete: ReferentialAction.Restrict);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "QuestionTranslations");

            migrationBuilder.DropColumn(
                name: "Language",
                table: "Questions");

            migrationBuilder.DropColumn(
                name: "WithdrawnAt",
                table: "Questions");
        }
    }
}
