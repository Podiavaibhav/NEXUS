from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}


def validate_image_file(file):
    if file is None:
        return
    max_bytes = getattr(settings, "ALLOWED_IMAGE_MAX_BYTES", 2 * 1024 * 1024)
    if getattr(file, "size", 0) > max_bytes:
        raise ValidationError("Image files must be 2 MB or smaller.")
    try:
        image = Image.open(file)
        image.verify()
        if image.format not in ALLOWED_IMAGE_FORMATS:
            raise ValidationError("Only JPEG, PNG and WEBP images are allowed.")
    except (UnidentifiedImageError, OSError, SyntaxError):
        raise ValidationError("The uploaded file is not a valid image.") from None
    finally:
        try:
            file.seek(0)
        except Exception:
            pass
