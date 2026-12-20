
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using Supergen.API.Models;

namespace Supergen.API.Services
{
    public class AdminAuthService
    {
        private readonly IConfiguration _configuration;
        private readonly PasswordHasher<Admin> _passwordHasher = new();

        public AdminAuthService(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        // Verify admin password
        public bool VerifyPassword(Admin admin, string password)
        {
            var result = _passwordHasher.VerifyHashedPassword(
                admin,
                admin.PasswordHash,
                password
            );

            return result != PasswordVerificationResult.Failed;
        }

        // Generate JWT token
        public string GenerateToken(Admin admin)
        {
            var key = Convert.FromBase64String(
                _configuration["Jwt:Key"]!
            );

            var issuer = _configuration["Jwt:Issuer"]!;
            var audience = _configuration["Jwt:Audience"]!;

            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, admin.Id.ToString()),
                new Claim(ClaimTypes.Name, admin.FullName),
                new Claim(ClaimTypes.Email, admin.Email),
                new Claim(ClaimTypes.Role, string.IsNullOrWhiteSpace(admin.Role) ? "Administrator" : admin.Role)
            };

            var credentials = new SigningCredentials(
                new SymmetricSecurityKey(key),
                SecurityAlgorithms.HmacSha256
            );

            var token = new JwtSecurityToken(
                issuer: issuer,
                audience: audience,
                claims: claims,
                expires: DateTime.UtcNow.AddHours(8),
                signingCredentials: credentials
            );

            return new JwtSecurityTokenHandler().WriteToken(token);
        }
    }
}
