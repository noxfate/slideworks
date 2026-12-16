using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SlideWorks.WebApi.Migrations.Postgres
{
    /// <inheritdoc />
    public partial class AddPages : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Playbooks_Prompt_Length",
                table: "Playbooks");

            migrationBuilder.AddColumn<string>(
                name: "Visibility",
                table: "Playbooks",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "Private");

            migrationBuilder.CreateTable(
                name: "Pages",
                columns: table => new
                {
                    Id = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    OwnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    ShortName = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Purpose = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    Text = table.Column<string>(type: "text", nullable: false),
                    Visibility = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    VisibilityChangedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    Revision = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedByName = table.Column<string>(type: "text", nullable: false),
                    UpdatedVia = table.Column<string>(type: "text", nullable: false),
                    DeletedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Pages", x => x.Id);
                    table.CheckConstraint("CK_Pages_Name_Length", "length(\"Name\") BETWEEN 1 AND 80");
                    table.CheckConstraint("CK_Pages_Purpose_Length", "length(\"Purpose\") BETWEEN 1 AND 160");
                    table.CheckConstraint("CK_Pages_ShortName_Length", "length(\"ShortName\") BETWEEN 2 AND 40");
                    table.CheckConstraint("CK_Pages_Text_Length", "length(\"Text\") BETWEEN 1 AND 50000");
                    table.CheckConstraint("CK_Pages_UpdatedVia", "\"UpdatedVia\" IN ('Web', 'Mcp')");
                    table.CheckConstraint("CK_Pages_Visibility", "\"Visibility\" IN ('Private', 'Public')");
                    table.ForeignKey(
                        name: "FK_Pages_Users_OwnerId",
                        column: x => x.OwnerId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PlaybookVisibilityChanges",
                columns: table => new
                {
                    PlaybookId = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    OwnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    WasAccess = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    NamedCount = table.Column<int>(type: "integer", nullable: false),
                    DismissedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PlaybookVisibilityChanges", x => x.PlaybookId);
                    table.CheckConstraint("CK_PlaybookVisibilityChanges_WasAccess", "\"WasAccess\" IN ('Link', 'Named')");
                    table.ForeignKey(
                        name: "FK_PlaybookVisibilityChanges_Playbooks_PlaybookId",
                        column: x => x.PlaybookId,
                        principalTable: "Playbooks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PlaybookVisibilityChanges_Users_OwnerId",
                        column: x => x.OwnerId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            // SW-1430 D3: Link becomes Public, Named and Private become Private; each live playbook that was Link or Named gets one
            // notice row (D16). The Access column and the viewer rows stay, unread (D14).
            migrationBuilder.Sql("UPDATE \"Playbooks\" SET \"Visibility\" = CASE WHEN \"Access\" = 'Link' THEN 'Public' ELSE 'Private' END;");

            migrationBuilder.Sql(
                "INSERT INTO \"PlaybookVisibilityChanges\" (\"PlaybookId\", \"OwnerId\", \"WasAccess\", \"NamedCount\", \"DismissedAt\") "
                + "SELECT p.\"Id\", p.\"OwnerId\", p.\"Access\", (SELECT COUNT(*) FROM \"PlaybookViewers\" v WHERE v.\"PlaybookId\" = p.\"Id\"), NULL "
                + "FROM \"Playbooks\" p WHERE p.\"DeletedAt\" IS NULL AND p.\"Access\" IN ('Link', 'Named');");


            migrationBuilder.CreateTable(
                name: "PlaybookParts",
                columns: table => new
                {
                    PlaybookId = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    Kind = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    PageId = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: true),
                    PageName = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PlaybookParts", x => new { x.PlaybookId, x.Position });
                    table.CheckConstraint("CK_PlaybookParts_Kind", "\"Kind\" IN ('Page', 'Prompt')");
                    table.CheckConstraint("CK_PlaybookParts_KindPage", "(\"Kind\" = 'Prompt') = (\"PageId\" IS NULL)");
                    table.CheckConstraint("CK_PlaybookParts_Position", "\"Position\" BETWEEN 0 AND 19");
                    table.ForeignKey(
                        name: "FK_PlaybookParts_Pages_PageId",
                        column: x => x.PageId,
                        principalTable: "Pages",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_PlaybookParts_Playbooks_PlaybookId",
                        column: x => x.PlaybookId,
                        principalTable: "Playbooks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "CK_Playbooks_Prompt_Length",
                table: "Playbooks",
                sql: "length(\"Prompt\") BETWEEN 0 AND 50000");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Playbooks_Visibility",
                table: "Playbooks",
                sql: "\"Visibility\" IN ('Private', 'Public')");

            migrationBuilder.CreateIndex(
                name: "IX_Pages_OwnerId",
                table: "Pages",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_Pages_OwnerId_ShortName",
                table: "Pages",
                columns: new[] { "OwnerId", "ShortName" },
                unique: true,
                filter: "\"DeletedAt\" IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_PlaybookParts_PageId",
                table: "PlaybookParts",
                column: "PageId");

            migrationBuilder.CreateIndex(
                name: "IX_PlaybookParts_PlaybookId_Prompt",
                table: "PlaybookParts",
                column: "PlaybookId",
                unique: true,
                filter: "\"Kind\" = 'Prompt'");

            migrationBuilder.CreateIndex(
                name: "IX_PlaybookVisibilityChanges_OwnerId",
                table: "PlaybookVisibilityChanges",
                column: "OwnerId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PlaybookParts");

            migrationBuilder.DropTable(
                name: "PlaybookVisibilityChanges");

            migrationBuilder.DropTable(
                name: "Pages");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Playbooks_Prompt_Length",
                table: "Playbooks");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Playbooks_Visibility",
                table: "Playbooks");

            migrationBuilder.DropColumn(
                name: "Visibility",
                table: "Playbooks");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Playbooks_Prompt_Length",
                table: "Playbooks",
                sql: "length(\"Prompt\") BETWEEN 1 AND 50000");
        }
    }
}
