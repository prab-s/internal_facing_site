"""Preview with the exact public template and stylesheet, not an editor replica."""
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from customer_facing.app.cms_rendering import card_content_with_button, grouped_layout

PUBLIC_APP = Path(__file__).resolve().parents[1] / "customer_facing" / "app"


def render_preview(layout):
    env = Environment(loader=FileSystemLoader(PUBLIC_APP / "templates"), autoescape=select_autoescape())
    env.filters["card_content_with_button"] = card_content_with_button
    env.filters["grouped_layout"] = grouped_layout
    template = env.get_template("partials/cms_sections.html")
    markup = str(template.module.render_sections(layout)).replace('/static/media/', '/api/cms/preview-media/')
    css = (PUBLIC_APP / "static/css/cms-modules.css").read_text()
    css += (PUBLIC_APP / "static/css/rich-text.css").read_text()
    return ('<!doctype html><html lang="en-NZ"><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>Page preview</title><style>body{margin:0;background:#fff;padding:24px}'
            + css + '</style><body inert>' + markup + '</body></html>')

