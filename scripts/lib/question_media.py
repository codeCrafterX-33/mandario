"""Original-PDF geometry and loss-preserving question-image cropping."""
import re
from PIL import Image, ImageChops

def anchors(page):
    words = page.get_text('words')
    result = []
    for i, w in enumerate(words):
        text = w[4]
        if text.isdigit() and i + 1 < len(words) and re.match(r'^[．.、]', words[i + 1][4]):
            text += words[i + 1][4]
        match = re.match(r'^(\d{1,3})(?:[．、]|\.(?!\d))', text)
        if match and w[0] < page.rect.width * .32 and 1 <= int(match[1]) <= 100:
            result.append((int(match[1]), list(w[:4])))
    return sorted(result, key=lambda a: (a[1][1], a[1][0]))


def content_bottom(page):
    # Footer is printed below the question content in these official A4 papers.
    return page.rect.height * .91


def bank_rect(page, items):
    words = page.get_text('words')
    first_y = min((box[1] for _, box in items), default=content_bottom(page))
    ranges = [w for w in words if re.search(r'第\s*\d+[-－–]\d+', w[4]) and w[1] < first_y]
    top = max((w[3] for w in ranges), default=page.rect.height * .08) + 5
    examples = [w[1] for w in words if '例如' in w[4] and top < w[1] < first_y]
    bottom = min(examples, default=first_y - 20) - 14
    letters = [w for w in words if re.match(r'^[A-F](?:[．.、]|$|[\u4e00-\u9fff])', w[4]) and top < w[1] < bottom]
    if not letters:
        return None
    return [page.rect.width * .14, top, page.rect.width * .88, bottom]


def crop(source, rect, page, target):
    image = Image.open(source).convert('RGB')
    sx, sy = image.width / page.rect.width, image.height / page.rect.height
    box = (max(0, int(rect[0] * sx)), max(0, int(rect[1] * sy)),
           min(image.width, int(rect[2] * sx + 1)), min(image.height, int(rect[3] * sy + 1)))
    if box[2] <= box[0] or box[3] <= box[1]:
        raise ValueError(f'Empty crop: {source} {rect}')
    image = image.crop(box)
    # Trim surrounding white space without rescaling the original source.
    ink = ImageChops.difference(image, Image.new('RGB', image.size, 'white')).convert('L').point(lambda p: 255 if p > 35 else 0)
    bounds = ink.getbbox()
    if not bounds:
        raise ValueError(f'Blank crop: {source} {rect}')
    x0, y0, x1, y1 = bounds
    image = image.crop((max(0, x0 - 10), max(0, y0 - 10), min(image.width, x1 + 10), min(image.height, y1 + 10)))
    image.save(target, 'WEBP', quality=90)
    return [round(v / (page.rect.width if i % 2 == 0 else page.rect.height), 6) for i, v in enumerate(rect)]
