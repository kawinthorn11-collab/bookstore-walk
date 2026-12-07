"""Verify gallery catalogue identities and bake real storefront cover images.

Run from the repository root with the Asia Books public catalogue NDJSON exports.
Install requests and Pillow to rebuild the same-origin WebP sheets.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
from threading import local
import unicodedata
from urllib.parse import unquote, urlsplit

from PIL import Image, ImageOps
import requests


LIMIT = 20_000
OUT = Path('store-covers')
PLAN = json.loads(Path('bookstore-extension.json').read_text(encoding='utf-8'))
COLS, CELL_W, CELL_H = 8, 128, 192
PAD = 3
HTTP = local()


def key(title):
    return ''.join(c for c in unicodedata.normalize('NFKC', title).casefold() if c.isalnum())


def handle(url):
    return unquote(urlsplit(url or '').path.rsplit('/', 1)[-1]).lower().removesuffix('.html')


def isbn(*values):
    for value in values:
        for code in re.findall(r'(?<!\d)97[89]\d{10}(?!\d)', str(value or '')):
            if sum(int(d) * (1 if i % 2 == 0 else 3) for i, d in enumerate(code)) % 10 == 0:
                return code
    return ''


def json_write(file, value):
    file.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def asia_catalogue(sources):
    incoming = [json.loads(line) for file in sources for line in file.read_text(encoding='utf-8-sig').splitlines() if line.strip()]
    by_url = {handle(r['url']): r for r in incoming}
    current = json.loads(Path('supplement-ab.json').read_text(encoding='utf-8'))
    names, codes, urls = set(), set(), set()
    for file in Path('info').glob('ab_*.json'):
        for title, _, _, code, images, slug, url in json.loads(file.read_text(encoding='utf-8')):
            names.add(key(title)); codes.add(isbn(code, url, *(images or []))); urls.add(handle(url or slug))

    rows = []

    def add(title, publisher, price, photo, url, item_key, stock, code):
        name, slug = key(title), handle(url)
        if (not (name and slug and code and price) or name in names or code in codes or slug in urls or
                not photo.startswith('https://media.asiabooks.com/') or 'placeholder' in photo.lower()):
            return
        names.add(name); codes.add(code); urls.add(slug)
        rows.append([title, publisher, round(price), photo, url, 'Asia Books', item_key, stock, code])

    for title, publisher, price, photo, url, _, item_key, *metadata in current:
        slug = handle(url)
        official = by_url.get(slug, {})
        sku = official.get('sku', '')
        if (sku and not sku.startswith('BOO')) or re.search(r'(?:^|-)(?:lif|mag)\d+$', slug):
            continue
        add(title, publisher, price, photo, url, item_key, metadata[0] if metadata else '', isbn(official.get('isbn'), photo))

    for r in incoming:
        if len(rows) >= LIMIT:
            break
        if not r['sku'].startswith('BOO'):
            continue
        slug = handle(r['url'])
        photo = (r.get('imgs') or [''])[0]
        item_key = 'a' + hashlib.sha256(('ab:'+slug).encode()).hexdigest()[:12]
        add(r['title'], '', r.get('price'), photo, r['url'], item_key, r.get('stock', ''), isbn(r.get('isbn'), photo))
    print('Asia Books verified ISBNs:', len(rows), flush=True)
    if len(rows) != LIMIT:
        raise ValueError(f'Expected {LIMIT} Asia Books titles, found {len(rows)} in the supplied exports')
    return sorted(rows, key=lambda r: (r[7] == 'OUT_OF_STOCK', key(r[0])))


def read_photo(entry, packaging=False):
    item_id, url = entry
    if 'cdn.shopify.com' in url:
        url += ('&' if '?' in url else '?') + 'width=256'
    try:
        if not hasattr(HTTP, 'session'):
            HTTP.session = requests.Session()
        response = HTTP.session.get(url, timeout=(6, 9))
        if response.status_code == 429:
            raise RuntimeError(f'Book retailer refused requests with HTTP {response.status_code}')
        response.raise_for_status()
        with Image.open(BytesIO(response.content)) as decoded:
            cover = ImageOps.exif_transpose(decoded).convert('RGB')
        low, high = (.035, 24) if packaging else (.30, 3)
        if min(cover.size) < (26 if packaging else 72) or not low < cover.width/cover.height < high or max(hi-lo for lo, hi in cover.getextrema()) < 30:
            return None
        return item_id, cover
    except (OSError, requests.RequestException):
        return None


def pack(file, images):
    rows = (len(images)+COLS-1)//COLS
    atlas = Image.new('RGB', (CELL_W*COLS, CELL_H*rows))
    indices = []
    for i, (item_id, cover) in enumerate(images):
        x, y = i%COLS*CELL_W, i//COLS*CELL_H
        color = cover.resize((1, 1), Image.Resampling.BOX).getpixel((0, 0))
        tile = cover.resize((CELL_W-2*PAD, CELL_H-2*PAD), Image.Resampling.LANCZOS)
        atlas.paste(ImageOps.expand(tile, border=PAD, fill=color), (x, y))
        indices.append([item_id, round(cover.width/cover.height, 4), '%02x%02x%02x' % color])
    atlas.save(OUT / file, quality=87, method=4)
    return indices


def gallery_sheets(shop, catalogue, pool):
    case_count = len(shop['rows'])*len(PLAN['cases'])
    per_case = (len(catalogue)+case_count-1)//case_count
    slots = PLAN['levels']*PLAN['bays']
    sheets = []
    for i in range(case_count):
        chunk = catalogue[i*per_case:(i+1)*per_case]
        step = len(chunk)//(slots+10)
        selected = chunk[step//2::step]
        covers = [data for data in pool.map(read_photo, ((r[6],r[3]) for r in selected)) if data is not None]
        if len(covers) < slots:
            reserve = [r for j,r in enumerate(chunk) if j % step != step//2][:2*slots]
            covers += [data for data in pool.map(read_photo, ((r[6],r[3]) for r in reserve)) if data is not None]
        if len(covers) < slots:
            raise RuntimeError(f'Only {len(covers)} usable images in {shop["id"]} bookcase {i+1}')
        file = f'{shop["id"]}-{i}.webp'
        sheets.append(pack(file, covers[:slots]))
        print(shop['id'], i+1, '/', case_count, flush=True)
    return sheets


def original_asia(pool, displays, append):
    data = json.loads(Path('shelves.json').read_text(encoding='utf-8'))
    index, source_by_id = 0, {}
    for zone,count in data['zones']:
        if zone.startswith('ab_'):
            source = json.loads(Path('info',zone+'.json').read_text(encoding='utf-8'))
            source_by_id.update((index+i,r[4]) for i,r in enumerate(source) if r[4])
        index += count
    manifest = OUT/'near.json'
    mapped = json.loads(manifest.read_text(encoding='utf-8')) if append else []
    done = {entry[0] for page in mapped for entry in page}
    ids = [entry[0] for entry in json.loads(displays.read_text(encoding='utf-8')) if entry[0] not in done]

    def photo(row):
        item_id, urls = row
        for url in urls:
            result = read_photo((item_id, url), packaging=True)
            if result:
                _, cover = result
                aspect = data['a'][item_id] / 1000
                if (aspect > 3 and cover.height > 3*cover.width) or (aspect < .30 and cover.width > 3*cover.height):
                    cover = cover.transpose(Image.Transpose.ROTATE_90)
                return item_id, cover
        return None
    # Keep each sheet local to an aisle so only nearby sheets occupy GPU memory.
    for i in range(0,len(ids),48):
        work = [(n,source_by_id[n]) for n in ids[i:i+48] if n in source_by_id]
        covers = [image for image in pool.map(photo, work) if image is not None]
        if covers:
            mapped.append(pack(f'near-{len(mapped)}.webp', covers))
        if i%480==0:
            print('Original Asia Books checked:', min(i+48,len(ids)), '/', len(ids), flush=True)
    print('Original Asia Books sharper photographs:', sum(map(len,mapped)), '/', len(ids)+len(done), flush=True)
    json_write(manifest, mapped)


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('asia_export', nargs='*', type=Path)
    args.add_argument('--original-displays', type=Path, help='JSON rows [id,x,y] exported from the original face-out shelves')
    args.add_argument('--append-original', action='store_true', help='Retain existing sheets and retry the remaining images')
    options = args.parse_args()
    if not options.asia_export and not options.original_displays:
        args.error('Pass Asia Books catalogue exports or --original-displays')
    OUT.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=7) as pool:
        if options.original_displays:
            original_asia(pool, options.original_displays, options.append_original)
        if options.asia_export:
            asia = asia_catalogue(options.asia_export)
            kino = json.loads(Path('supplement-kino.json').read_text(encoding='utf-8'))
            for shop in sorted(PLAN['shops'],key=lambda s:s['id']):
                catalogue = asia if shop['id']=='ab' else kino
                json_write(OUT/(shop['id']+'.json'), gallery_sheets(shop,catalogue,pool))
            json_write(Path('supplement-ab.json'), asia)
