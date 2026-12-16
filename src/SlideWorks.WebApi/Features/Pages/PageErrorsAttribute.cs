using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using SlideWorks.WebApi.Features.Pages.Views;

namespace SlideWorks.WebApi.Features.Pages;

// On the page controller: a PageRefusedException becomes 400 with a PageErrorResponse, or 409 with the same body when its
// code is revision_stale. Every other exception is left to ApiExceptionFilterAttribute.
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class PageErrorsAttribute : ExceptionFilterAttribute
{
    public override void OnException(ExceptionContext context)
    {
        if (context.Exception is not PageRefusedException refused)
        {
            return;
        }
        context.Result = new ObjectResult(new PageErrorResponse(refused.Code, refused.Field, refused.Message))
        {
            StatusCode = refused.Code == PageErrorCodes.REVISION_STALE ? StatusCodes.Status409Conflict : StatusCodes.Status400BadRequest,
        };
        context.ExceptionHandled = true;
    }
}
