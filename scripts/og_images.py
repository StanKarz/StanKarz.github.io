# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright"]
# ///
"""Photograph the share card of each blog post into src/assets/og/.

Start the dev server (`npm run dev`), then run `uv run scripts/og_images.py`, or add post ids to do only those.
Uses the installed Chrome. Run it again after changing a title or a card.
"""

import argparse
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "src/data/blog"
CARDS = ROOT / "src/assets/og"
SIZE = {"width": 1200, "height": 630}


def card_ids() -> list[str]:
    """Return every post id, plus the default card used by the other pages."""
    posts = [p.stem for p in POSTS.glob("*.md*") if not p.name.startswith("_")]
    return ["default", *sorted(posts)]


def photograph(page: Page, url: str, target: Path) -> None:
    """Save the card at `url` as a JPEG, once its fonts and pictures are in."""
    response = page.goto(url, wait_until="networkidle")
    if response is None or not response.ok:
        raise SystemExit(f"{url} didn't load. Is the dev server running?")
    page.evaluate("document.fonts.ready")
    page.locator("[data-card]").screenshot(path=target, type="jpeg", quality=90, animations="allow")
    print(f"{target.relative_to(ROOT)}  {target.stat().st_size // 1024} KB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*", help="post ids; all of them if left out")
    parser.add_argument("--site", default="http://localhost:4321", help="address of the dev server")
    args = parser.parse_args()

    CARDS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(viewport=SIZE, color_scheme="light", reduced_motion="reduce")
        page.add_init_script("customElements.define('astro-dev-toolbar', class extends HTMLElement {})")
        for card in args.ids or card_ids():
            photograph(page, f"{args.site}/og/{card}/", CARDS / f"{card}.jpg")
        browser.close()


if __name__ == "__main__":
    main()
