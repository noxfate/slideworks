using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SlideWorks.WebApi.Migrations
{
    /// <inheritdoc />
    public partial class Sw944QuestionLanguages : Migration
    {
        // The backfill, on both providers (the Postgres migration runs it too), so a test can run it on a deck's rows. An
        // existing question is in its deck's primary language; a deck with no translation settings keeps en.
        public const string BackfillLanguageSql = """
            UPDATE "Questions" SET "Language" = (
                SELECT s."Primary" FROM "DeckTranslationSettings" s
                JOIN "Polls" p ON p."DeckId" = s."DeckId"
                JOIN "PollRounds" r ON r."PollId" = p."Id"
                WHERE r."Id" = "Questions"."RoundId")
            WHERE EXISTS (
                SELECT 1 FROM "DeckTranslationSettings" s
                JOIN "Polls" p ON p."DeckId" = s."DeckId"
                JOIN "PollRounds" r ON r."PollId" = p."Id"
                WHERE r."Id" = "Questions"."RoundId");
            """;

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Language",
                table: "Questions",
                type: "TEXT",
                nullable: false,
                defaultValue: "en");

            migrationBuilder.Sql(BackfillLanguageSql);

            migrationBuilder.AddColumn<long>(
                name: "WithdrawnAt",
                table: "Questions",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "QuestionTranslations",
                columns: table => new
                {
                    RoundId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Position = table.Column<int>(type: "INTEGER", nullable: false),
                    Language = table.Column<string>(type: "TEXT", nullable: false),
                    Text = table.Column<string>(type: "TEXT", nullable: true),
                    ModelId = table.Column<string>(type: "TEXT", nullable: true),
                    Ms = table.Column<int>(type: "INTEGER", nullable: true),
                    Outcome = table.Column<string>(type: "TEXT", nullable: false),
                    CreatedAt = table.Column<long>(type: "INTEGER", nullable: false)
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
