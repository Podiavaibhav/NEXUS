from django.utils.text import slugify


def unique_category_slug(organization, name: str, exclude_id=None) -> str:
    base = slugify(name)[:60] or "category"
    qs = organization.categories.all()
    if exclude_id:
        qs = qs.exclude(id=exclude_id)
    slug = base
    suffix = 2
    while qs.filter(slug=slug).exists():
        slug = f"{base}-{suffix}"
        suffix += 1
    return slug
