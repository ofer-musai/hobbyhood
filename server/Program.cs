using BaseWebApp.Server.Data;
using BaseWebApp.Server.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCommunityServices(builder.Configuration);
builder.Services.AddCommunityAuthentication();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<CommunityDbContext>();
    await GroupSchema.InitializeAsync(db);
    if (app.Environment.IsDevelopment()) await GroupSeed.SeedAsync(db);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseMiddleware<CommunityRequestHeaderMiddleware>();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapControllers();

app.Run();
