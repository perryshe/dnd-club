using Microsoft.EntityFrameworkCore;
using tic_tac.datasource;
using tic_tac.di;

/// <summary>
/// Точка входа в приложение.
/// Запускает ASP.NET Core web-сервер.
/// </summary>

// Создаём WebApplicationBuilder с аргументами командной строки
var builder = WebApplication.CreateBuilder(args);

// === НАСТРОЙКА СЕРВИСОВ ===

// Добавляем сервисы MVC (Controllers + Razor Pages)
builder.Services.AddControllers();

// Добавляем поддержку API Explorer (нужно для Swagger)
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddDbContextPool<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// Swagger — только для разработки. В production документация API недоступна.
if (!builder.Environment.IsProduction())
{
    builder.Services.AddSwaggerGen();
}

// Добавляем наши сервисы (DI) — регистрация dependency injection
builder.Services.AddTicTacToeServices();

// CORS: разрешаем только доверенные источники, а не любой сайт.
var allowedOrigins = (builder.Configuration["CORS_ALLOWED_ORIGINS"]
        ?? "https://d21-club.ru,https://www.d21-club.ru")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy
        .WithOrigins(allowedOrigins)
        .AllowAnyMethod()
        .AllowAnyHeader());
});

// === СБОРКА ПРИЛОЖЕНИЯ ===

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    // Таблицы создаём сами, без EnsureCreated: приложению не нужны права CREATEDB.
    db.Database.ExecuteSqlRaw("""
        CREATE TABLE IF NOT EXISTS games (
            "Id" uuid PRIMARY KEY,
            "BoardJson" text NOT NULL
        )
    """);
    db.Database.ExecuteSqlRaw("""
        CREATE TABLE IF NOT EXISTS users (
            "Id" uuid PRIMARY KEY,
            "Login" text NOT NULL,
            "PasswordHash" text NOT NULL,
            "CreatedAt" timestamptz NOT NULL
        )
    """);
    db.Database.ExecuteSqlRaw("""
        CREATE TABLE IF NOT EXISTS game_results (
            "Id" uuid PRIMARY KEY,
            "UserId" uuid NOT NULL,
            "Result" integer NOT NULL,
            "Timestamp" timestamptz NOT NULL
        )
    """);
    try { db.Database.ExecuteSqlRaw("""CREATE UNIQUE INDEX IF NOT EXISTS "IX_users_Login" ON users ("Login")"""); } catch { }
    try { db.Database.ExecuteSqlRaw("""CREATE INDEX IF NOT EXISTS "IX_game_results_UserId" ON game_results ("UserId")"""); } catch { }
}

// === MIDDLEWARE (порядок важен!) ===

if (!app.Environment.IsProduction())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors();

// Статические файлы — отдаём index.html из wwwroot/
app.UseDefaultFiles();
app.UseStaticFiles();

// Маппинг контроллеров — регистрируем наши endpoints
app.MapControllers();

// === ЗАПУСК ===

// Выводим информацию в консоль
Console.WriteLine("Tic-Tac-Toe Server running on http://localhost:5000");
Console.WriteLine("API endpoints:");
Console.WriteLine("  POST /api/auth/register   - Register new user");
Console.WriteLine("  POST /api/auth/login      - Login (Basic Auth)");
Console.WriteLine("  POST /api/auth/sso        - Login with signed d21 token");
Console.WriteLine("  GET  /api/game            - Create new game [Auth]");
Console.WriteLine("  GET  /api/game/{id}       - Get game by ID [Auth]");
Console.WriteLine("  POST /api/game/{id}       - Make move [Auth]");
Console.WriteLine("  POST /api/stats/record    - Record game result [Auth]");
Console.WriteLine("  GET  /api/stats/leaderboard - Leaderboard");

// Запускаем сервер (блокирующий вызов)
app.Run();
