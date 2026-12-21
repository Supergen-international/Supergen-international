using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Supergen.API.Middleware
{
    internal sealed class ApiExceptionHandler(
        ILogger<ApiExceptionHandler> logger,
        IWebHostEnvironment environment) : IExceptionHandler
    {
        public async ValueTask<bool> TryHandleAsync(
            HttpContext httpContext,
            Exception exception,
            CancellationToken cancellationToken)
        {
            if (exception is not ValidationException validationException)
            {
                logger.LogError(exception, "Unhandled API exception for {Path}.",
                    httpContext.Request.Path);
                httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
                await httpContext.Response.WriteAsJsonAsync(new ProblemDetails
                {
                    Status = 500,
                    Title = "An error occurred while processing your request.",
                    Detail = environment.IsDevelopment() ? exception.Message : null,
                    Instance = httpContext.Request.Path
                }, cancellationToken);
                return true;
            }

            const int statusCode = StatusCodes.Status400BadRequest;
            logger.LogWarning(
                exception,
                "Rejected invalid application submission.");

            httpContext.Response.StatusCode = statusCode;
            await httpContext.Response.WriteAsJsonAsync(
                new ProblemDetails
                {
                    Status = statusCode,
                    Title = "Invalid application",
                    Detail = validationException.Message,
                    Instance = httpContext.Request.Path
                },
                cancellationToken);

            return true;
        }
    }
}
