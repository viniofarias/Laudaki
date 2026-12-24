using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Laudaki.Api.Dados.Migracoes
{
    /// <inheritdoc />
    public partial class SubstituirAnaliseEOpiniaoPorConteudo : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "analise",
                table: "laudos");

            migrationBuilder.DropColumn(
                name: "opiniao",
                table: "laudos");

            // Sem o valor padrão "" que o EF gera: não é um jsonb válido. Com laudos já gravados, a migração
            // falha em vez de inventar um conteúdo.
            migrationBuilder.AddColumn<string>(
                name: "conteudo",
                table: "laudos",
                type: "jsonb",
                nullable: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "conteudo",
                table: "laudos");

            migrationBuilder.AddColumn<string>(
                name: "analise",
                table: "laudos",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "opiniao",
                table: "laudos",
                type: "text",
                nullable: false,
                defaultValue: "");
        }
    }
}
