using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Laudaki.Api.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class AdicionarExportadoEm : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "exportado_em",
                table: "laudos",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "exportado_em",
                table: "laudos");
        }
    }
}
