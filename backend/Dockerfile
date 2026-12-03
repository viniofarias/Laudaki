FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/Laudaki.Api/Laudaki.Api.csproj src/Laudaki.Api/
RUN dotnet restore src/Laudaki.Api/Laudaki.Api.csproj
COPY src/ src/
RUN dotnet publish src/Laudaki.Api/Laudaki.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
EXPOSE 8080
ENTRYPOINT ["dotnet", "Laudaki.Api.dll"]
