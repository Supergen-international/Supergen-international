using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AllowAnonymous]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [Route("api")]
    public sealed class SportswearCatalogController : ControllerBase
    {
        private readonly ISportswearCatalogService _catalogService;
        private readonly CatalogChangeNotifier _catalogChangeNotifier;

        public SportswearCatalogController(
            ISportswearCatalogService catalogService,
            CatalogChangeNotifier catalogChangeNotifier)
        {
            _catalogService = catalogService;
            _catalogChangeNotifier = catalogChangeNotifier;
        }

        [HttpGet("catalog/updates")]
        public async Task StreamCatalogUpdates(CancellationToken cancellationToken)
        {
            Response.StatusCode = StatusCodes.Status200OK;
            Response.ContentType = "text/event-stream";
            Response.Headers.CacheControl = "no-cache, no-store";
            Response.Headers.Append("X-Accel-Buffering", "no");

            await Response.WriteAsync("retry: 3000\n\n", cancellationToken);
            await Response.Body.FlushAsync(cancellationToken);

            await foreach (var change in _catalogChangeNotifier.Subscribe(cancellationToken))
            {
                await Response.WriteAsync(
                    $"event: {change.Name}\ndata: {change.Id}\n\n",
                    cancellationToken);
                await Response.Body.FlushAsync(cancellationToken);
            }
        }

        /// <summary>Returns active product categories for the public Sportswear catalog.</summary>
        [HttpGet("categories")]
        [ProducesResponseType(
            typeof(IReadOnlyList<SportswearCategoryResponse>),
            StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<SportswearCategoryResponse>>>
            GetCategories(CancellationToken cancellationToken)
        {
            var categories = await _catalogService.GetCategoriesAsync(
                cancellationToken);
            return Ok(categories);
        }

        /// <summary>Returns active products, optionally filtered by category.</summary>
        [HttpGet("products")]
        [ProducesResponseType(
            typeof(IReadOnlyList<SportswearProductResponse>),
            StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<SportswearProductResponse>>>
            GetProducts(
                [FromQuery] int? categoryId,
                CancellationToken cancellationToken)
        {
            var products = await _catalogService.GetProductsAsync(
                categoryId,
                cancellationToken);
            return Ok(products);
        }

        /// <summary>Returns one active product for the public Sportswear catalog.</summary>
        [HttpGet("products/{id:int}")]
        [ProducesResponseType(typeof(SportswearProductResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<SportswearProductResponse>> GetProduct(
            int id,
            CancellationToken cancellationToken)
        {
            var product = await _catalogService.GetProductByIdAsync(
                id,
                cancellationToken);

            if (product is null)
            {
                return NotFound();
            }

            return Ok(product);
        }
    }
}
