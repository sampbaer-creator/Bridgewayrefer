FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
# Pick up Ubuntu security fixes released after the base image was published.
RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/BridgeWay.Api/BridgeWay.Api.csproj src/BridgeWay.Api/
RUN dotnet restore src/BridgeWay.Api/BridgeWay.Api.csproj
COPY src/BridgeWay.Api/ src/BridgeWay.Api/
RUN dotnet publish src/BridgeWay.Api/BridgeWay.Api.csproj -c Release -o /out /p:UseAppHost=false

FROM base
WORKDIR /app
COPY --from=build /out .
ENTRYPOINT ["dotnet", "BridgeWay.Api.dll"]
