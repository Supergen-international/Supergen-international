
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Supergen.API.Data;
using Supergen.API.Services;
using Microsoft.AspNetCore.Identity;
using Supergen.API.Models;
using Supergen.API.Middleware;
using Microsoft.OpenApi;


var builder = WebApplication.CreateBuilder(args);

// Database connection
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")
    ));

// JWT configuration
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("JWT Key is missing.");

var jwtIssuer = builder.Configuration["Jwt:Issuer"]
    ?? throw new InvalidOperationException("JWT Issuer is missing.");

var jwtAudience = builder.Configuration["Jwt:Audience"]
    ?? throw new InvalidOperationException("JWT Audience is missing.");

// Authentication
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                context.Token = context.Request.Cookies["admin_token"];
                return Task.CompletedTask;
            }
        };

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,

            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,

            IssuerSigningKey = new SymmetricSecurityKey(
                Convert.FromBase64String(jwtKey)
            ),

            ClockSkew = TimeSpan.Zero
        };
    });

// Authorization
builder.Services.AddAuthorization();
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-CSRF-TOKEN";

    options.Cookie.Name = "Supergen-CSRF";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
    options.Cookie.Path = "/";
});
builder.Services.AddScoped<AdminAuthService>();
builder.Services.AddScoped<ISportswearCatalogService, SportswearCatalogService>();
builder.Services.AddScoped<
    ISportswearPurchaseRequestService,
    SportswearPurchaseRequestService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AngularFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

builder.Services.AddControllersWithViews();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ActivityLogService>();
builder.Services.AddScoped<ClientEmailService>();
builder.Services.AddSingleton<CatalogChangeNotifier>();
builder.Services.AddScoped<IApplicationSubmissionService, ApplicationSubmissionService>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter your JWT token."
    });

    options.AddSecurityRequirement(document =>
        new OpenApiSecurityRequirement
        {
            [new OpenApiSecuritySchemeReference("Bearer", document)] = []
        });
});
builder.Logging.AddFilter(
    "Microsoft.AspNetCore.Antiforgery",
    LogLevel.Debug
);

builder.Logging.AddFilter(
    "Microsoft.AspNetCore.Mvc",
    LogLevel.Debug
);
var app = builder.Build();
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseExceptionHandler();
app.UseStatusCodePages();

using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider
        .GetRequiredService<ApplicationDbContext>();

    var configuration = scope.ServiceProvider
        .GetRequiredService<IConfiguration>();

    await context.Database.MigrateAsync();

    if (!await context.Admins.AnyAsync())
    {
        var email = configuration["AdminSetup:Email"];
        var password = configuration["AdminSetup:Password"];

        if (!string.IsNullOrWhiteSpace(email) &&
            !string.IsNullOrWhiteSpace(password))
        {
            var admin = new Admin
            {
                FullName = "Supergen Administrator",
                Email = email
            };

            var hasher = new PasswordHasher<Admin>();
            admin.PasswordHash = hasher.HashPassword(admin, password);

            context.Admins.Add(admin);
            await context.SaveChangesAsync();
        }
    }
}

if (app.Environment.IsDevelopment() &&
    !builder.Configuration.GetValue<bool>("Swagger:Disabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.UseRequestInterceptor("""
            function (request) {
                var method = (request.method || '').toUpperCase();
                if (['POST', 'PUT', 'PATCH', 'DELETE'].indexOf(method) === -1) {
                    return request;
                }

                return fetch('/api/admin/csrf', { credentials: 'same-origin' })
                    .then(function (response) {
                        if (!response.ok) {
                            throw new Error('Unable to obtain an antiforgery token.');
                        }
                        return response.json();
                    })
                    .then(function (csrf) {
                        request.headers = request.headers || {};
                        request.headers['X-CSRF-TOKEN'] = csrf.token;
                        return request;
                    });
            }
            """);
    });
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseCors("AngularFrontend");
app.UseAuthentication();
app.UseAuthorization();


app.MapControllers();

app.Run();
