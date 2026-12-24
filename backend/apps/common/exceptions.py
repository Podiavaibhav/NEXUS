from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.db.models import ProtectedError, RestrictedError
from rest_framework import status
from rest_framework.exceptions import APIException, AuthenticationFailed, NotAuthenticated
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


class DomainError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "This operation is not allowed."
    default_code = "domain_error"

    def __init__(self, detail=None, status_code=None, code=None):
        if status_code is not None:
            self.status_code = status_code
        super().__init__(detail=detail or self.default_detail, code=code or self.default_code)


class ConflictError(DomainError):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "The request conflicts with the current state of the resource."
    default_code = "conflict"


class InsufficientStockError(ConflictError):
    default_detail = "Not enough available stock."
    default_code = "insufficient_stock"


def exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        if hasattr(exc, "message_dict"):
            return Response(
                {"detail": "Validation failed.", "errors": exc.message_dict}, status=400
            )
        return Response({"detail": " ".join(exc.messages)}, status=400)
    if isinstance(exc, (ProtectedError, RestrictedError)):
        return Response(
            {"detail": "This record is referenced by other records and cannot be deleted."},
            status=409,
        )
    if isinstance(exc, IntegrityError):
        return Response({"detail": "The request conflicts with existing data."}, status=409)

    response = drf_exception_handler(exc, context)
    if response is None:
        return None
    # DRF turns authentication errors into 403 when no authenticator is configured.
    # Keep the response code consistent: authentication problems are always 401.
    if isinstance(exc, (AuthenticationFailed, NotAuthenticated)) and response.status_code == 403:
        response.status_code = 401
        response["WWW-Authenticate"] = 'Bearer realm="api"'
    data = response.data
    if isinstance(data, dict) and "detail" not in data and len(data) >= 1:
        response.data = {"detail": "Validation failed.", "errors": data}
    return response
