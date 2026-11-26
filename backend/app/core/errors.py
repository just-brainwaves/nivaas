from fastapi import HTTPException, status


def not_found(entity: str) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, f"{entity} not found")


def forbidden(message: str = "You do not have access to this record") -> HTTPException:
    return HTTPException(status.HTTP_403_FORBIDDEN, message)


def conflict(message: str, **extra) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, {"message": message, **extra})


def bad_request(message: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, message)
