using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AllowAnonymous]
    [Route("api")]
    public sealed class SportswearCatalogController : ControllerBase
    {
        private readonly ISportswearCatalogService _catalogService;

        public SportswearCatalogController(ISportswearCatalogService catalogService)
        {
            _catalogService = catalogService;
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
