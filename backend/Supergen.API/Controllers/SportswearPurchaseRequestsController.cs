using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Supergen.API.Models.DTOs;
using Supergen.API.Services;

namespace Supergen.API.Controllers
{
    [ApiController]
    [AutoValidateAntiforgeryToken]
    [Authorize]
    [Route("api/purchaserequests")]
    public sealed class SportswearPurchaseRequestsController : ControllerBase
    {
        private readonly ISportswearPurchaseRequestService _requestService;

        public SportswearPurchaseRequestsController(
            ISportswearPurchaseRequestService requestService)
        {
            _requestService = requestService;
        }

        /// <summary>Submits a product enquiry without initiating payment.</summary>
        [HttpPost]
        [AllowAnonymous]
        [ProducesResponseType(
            typeof(SportswearPurchaseRequestResponse),
            StatusCodes.Status201Created)]
        [ProducesResponseType(
            typeof(ValidationProblemDetails),
            StatusCodes.Status400BadRequest)]
        public async Task<ActionResult<SportswearPurchaseRequestResponse>> Create(
            [FromBody] CreateSportswearPurchaseRequest request,
            CancellationToken cancellationToken)
        {
            var response = await _requestService.CreateAsync(
                request,
                cancellationToken);

            return Created(
                $"/api/purchaserequests/{response.Id}",
                response);
        }

        /// <summary>Lists Sportswear purchase enquiries for authenticated admins.</summary>
        [HttpGet]
        [ProducesResponseType(
            typeof(IReadOnlyList<AdminSportswearPurchaseRequestResponse>),
            StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<AdminSportswearPurchaseRequestResponse>>>
            GetAll(CancellationToken cancellationToken)
        {
            var requests = await _requestService.GetAllAsync(cancellationToken);
            return Ok(requests);
        }

        /// <summary>Returns a Sportswear purchase enquiry for authenticated admins.</summary>
        [HttpGet("{id:int}")]
        [ProducesResponseType(
            typeof(AdminSportswearPurchaseRequestResponse),
            StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<AdminSportswearPurchaseRequestResponse>>
            GetById(int id, CancellationToken cancellationToken)
        {
            var request = await _requestService.GetByIdAsync(
                id,
                cancellationToken);

            if (request is null)
            {
                return NotFound();
            }

            return Ok(request);
        }

        [HttpPatch("{id:int}")]
        public async Task<ActionResult<AdminSportswearPurchaseRequestResponse>> Update(
            int id,
            [FromBody] UpdateSportswearPurchaseRequest request,
            CancellationToken cancellationToken)
        {
            var updated = await _requestService.UpdateAsync(id, request, cancellationToken);
            return updated is null ? NotFound() : Ok(updated);
        }
    }
}
