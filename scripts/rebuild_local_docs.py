#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Rebuild docs/*.html and docs/post/*.html locally from blogBase.json + templates/."""

import json
import os
import re
from collections import OrderedDict
from jinja2 import Environment, FileSystemLoader

from sync_tsoding_meta import sync_static, build_blog_meta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

I18N_CN = {
    "Search": "搜索",
    "switchTheme": "切换主题",
    "home": "首页",
    "comments": "评论",
    "run": "网站运行 ",
    "days": " 天",
    "Previous": "上一页",
    "Next": "下一页",
}

ICON_BASE = {
    "post": "M0 3.75C0 2.784.784 2 1.75 2h12.5c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 14H1.75A1.75 1.75 0 0 1 0 12.25Zm1.75-.25a.25.25 0 0 0-.25.25v8.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25v-8.5a.25.25 0 0 0-.25-.25ZM3.5 6.25a.75.75 0 0 1 .75-.75h7a.75.75 0 0 1 0 1.5h-7a.75.75 0 0 1-.75-.75Zm.75 2.25h4a.75.75 0 0 1 0 1.5h-4a.75.75 0 0 1 0-1.5Z",
    "link": "m7.775 3.275 1.25-1.25a3.5 3.5 0 1 1 4.95 4.95l-2.5 2.5a3.5 3.5 0 0 1-4.95 0 .751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018 1.998 1.998 0 0 0 2.83 0l2.5-2.5a2.002 2.002 0 0 0-2.83-2.83l-1.25 1.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042Zm-4.69 9.64a1.998 1.998 0 0 0 2.83 0l1.25-1.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042l-1.25 1.25a3.5 3.5 0 1 1-4.95-4.95l2.5-2.5a3.5 3.5 0 0 1 4.95 0 .751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018 1.998 1.998 0 0 0-2.83 0l-2.5 2.5a1.998 1.998 0 0 0 0 2.83Z",
    "about": "M10.561 8.073a6.005 6.005 0 0 1 3.432 5.142.75.75 0 1 1-1.498.07 4.5 4.5 0 0 0-8.99 0 .75.75 0 0 1-1.498-.07 6.004 6.004 0 0 1 3.431-5.142 3.999 3.999 0 1 1 5.123 0ZM10.5 5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z",
    "sun": "M8 10.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8 12a4 4 0 100-8 4 4 0 000 8z",
    "moon": "M9.598 1.591a.75.75 0 01.785-.175 7 7 0 11-8.967 8.967.75.75 0 01.961-.96 5.5 5.5 0 007.046-7.046.75.75 0 01.175-.786z",
    "search": "M15.7 13.3l-3.81-3.83A5.93 5.93 0 0 0 13 6c0-3.31-2.69-6-6-6S1 2.69 1 6s2.69 6 6 6c1.3 0 2.48-.41 3.47-1.11l3.83 3.81c.19.2.45.3.7.3.25 0 .52-.09.7-.3a.996.996 0 0 0 0-1.41v.01zM7 10.7c-2.59 0-4.7-2.11-4.7-4.7 0-2.59 2.11-4.7 4.7-4.7 2.59 0 4.7 2.11 4.7 4.7 0 2.59-2.11 4.7-4.7 4.7z",
    "rss": "M2.002 2.725a.75.75 0 0 1 .797-.699C8.79 2.42 13.58 7.21 13.974 13.201a.75.75 0 0 1-1.497.098 10.502 10.502 0 0 0-9.776-9.776.747.747 0 0 1-.7-.798Z",
    "upload": "M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14Z",
    "github": "M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z",
    "home": "M6.906.664a1.749 1.749 0 0 1 2.187 0l5.25 4.2c.415.332.657.835.657 1.367v7.019A1.75 1.75 0 0 1 13.25 15h-3.5a.75.75 0 0 1-.75-.75V9H7v5.25a.75.75 0 0 1-.75.75h-3.5A1.75 1.75 0 0 1 1 13.25V6.23c0-.531.242-1.034.657-1.366l5.25-4.2Z",
    "sync": "M1.705 8.005a.75.75 0 0 1 .834.656 5.5 5.5 0 0 0 9.592 2.97l-1.204-1.204a.25.25 0 0 1 .177-.427h3.646a.25.25 0 0 1 .25.25v3.646a.25.25 0 0 1-.427.177l-1.38-1.38A7.002 7.002 0 0 1 1.05 8.84a.75.75 0 0 1 .656-.834Z",
    "copy": "M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z",
    "check": "M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z",
}

BODY_PATTERNS = [
    re.compile(
        r'<div class="markdown-body" id="postBody">(.*?)</div>\s*<div style="font-size:small;margin-top:8px;float:right;">',
        re.S,
    ),
    re.compile(
        r'<div class="markdown-body" id="postBody">(.*?)</div>\s*<div class="post-after-meta">',
        re.S,
    ),
]


def extract_post_body(html_path: str) -> str:
    with open(html_path, "r", encoding="utf-8") as f:
        raw = f.read()
    for pat in BODY_PATTERNS:
        m = pat.search(raw)
        if m:
            return m.group(1)
    raise RuntimeError(f"Could not extract #postBody from {html_path}")


def main() -> None:
    env = Environment(loader=FileSystemLoader(os.path.join(ROOT, "templates")))
    blog_base_path = os.path.join(ROOT, "blogBase.json")
    config_path = os.path.join(ROOT, "config.json")

    with open(blog_base_path, "r", encoding="utf-8") as f:
        blog_base = json.load(f)
    with open(config_path, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    # Sync top-level config overrides into blogBase
    for k, v in cfg.items():
        blog_base[k] = v

    # Strip old external purple articletoc.js from cached per-issue scripts while preserving MathJax
    for pid, issue in blog_base.get("postListJson", {}).items():
        if "script" in issue and issue["script"]:
            issue["script"] = issue["script"].replace(
                "<script src='https://blog.meekdai.com/Gmeek/plugins/articletoc.js'></script>",
                "",
            )

    with open(blog_base_path, "w", encoding="utf-8") as f:
        json.dump(blog_base, f, ensure_ascii=False)

    # 1. Render all post pages
    post_tpl = env.get_template("post.html")
    post_count = 0
    for pid, issue in blog_base.get("postListJson", {}).items():
        html_path = os.path.join(ROOT, issue["htmlDir"])
        post_body = extract_post_body(html_path)

        post_base = blog_base.copy()
        post_base["postTitle"] = issue["postTitle"]
        post_base["postUrl"] = blog_base["homeUrl"] + "/" + issue["postUrl"]
        post_base["description"] = issue.get("description", "")
        post_base["ogImage"] = issue.get("ogImage", blog_base.get("ogImage", ""))
        post_base["postBody"] = post_body
        post_base["commentNum"] = issue.get("commentNum", 0)
        post_base["style"] = issue.get("style", "")
        post_base["script"] = issue.get("script", "")
        post_base["head"] = issue.get("head", "")
        post_base["top"] = issue.get("top", 0)
        post_base["postSourceUrl"] = issue.get("postSourceUrl", "")
        post_base["repoName"] = "SistineFibel-2006/SistineFibel-2006.github.io"

        if '<pre class="notranslate">' in post_body:
            keys = ["sun", "moon", "sync", "home", "github", "copy", "check"]
            post_base["highlight"] = 1 if '<div class="highlight' in post_body else 2
        else:
            keys = ["sun", "moon", "sync", "home", "github"]
            post_base["highlight"] = 0

        post_icon = {k: ICON_BASE.get(k, "") for k in keys}
        rendered = post_tpl.render(
            blogBase=post_base, postListJson={}, i18n=I18N_CN, IconList=post_icon
        )
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(rendered)
        post_count += 1

    # 2. Render index.html, page2.html, page3.html..., and tag.html
    sorted_posts = dict(
        sorted(
            blog_base["postListJson"].items(),
            key=lambda x: (x[1].get("top", 0), x[1].get("createdAt", 0)),
            reverse=True,
        )
    )
    blog_base["postListJson"] = sorted_posts

    keys = list(
        OrderedDict.fromkeys(
            ["sun", "moon", "sync", "search", "rss", "upload", "post"]
            + blog_base.get("singlePage", [])
        )
    )
    plist_icon = {
        **{k: ICON_BASE.get(k, "") for k in keys},
        **blog_base.get("iconList", {}),
    }
    tag_icon = {
        k: ICON_BASE.get(k, "")
        for k in ["sun", "moon", "sync", "home", "search", "post"]
    }

    plist_tpl = env.get_template("plist.html")
    tag_tpl = env.get_template("tag.html")

    per_page = int(blog_base.get("onePageListNum", 15))
    remaining = len(sorted_posts)
    items_list = list(sorted_posts.items())
    page_flag = 0
    one_page_list = {}

    while True:
        top_num = page_flag * per_page
        if remaining <= per_page:
            one_page_list = dict(items_list[top_num : top_num + remaining])
            if page_flag == 0:
                out_file = os.path.join(ROOT, "docs", "index.html")
                blog_base["prevUrl"] = "disabled"
                blog_base["nextUrl"] = "disabled"
            else:
                out_file = os.path.join(ROOT, "docs", f"page{page_flag + 1}.html")
                blog_base["prevUrl"] = (
                    "/index.html" if page_flag == 1 else f"/page{page_flag}.html"
                )
                blog_base["nextUrl"] = "disabled"
            with open(out_file, "w", encoding="utf-8") as f:
                f.write(
                    plist_tpl.render(
                        blogBase=blog_base,
                        postListJson=one_page_list,
                        i18n=I18N_CN,
                        IconList=plist_icon,
                    )
                )
            break
        else:
            one_page_list = dict(items_list[top_num : top_num + per_page])
            remaining -= per_page
            if page_flag == 0:
                out_file = os.path.join(ROOT, "docs", "index.html")
                blog_base["prevUrl"] = "disabled"
                blog_base["nextUrl"] = "/page2.html"
            else:
                out_file = os.path.join(ROOT, "docs", f"page{page_flag + 1}.html")
                blog_base["prevUrl"] = (
                    "/index.html" if page_flag == 1 else f"/page{page_flag}.html"
                )
                blog_base["nextUrl"] = f"/page{page_flag + 2}.html"
            with open(out_file, "w", encoding="utf-8") as f:
                f.write(
                    plist_tpl.render(
                        blogBase=blog_base,
                        postListJson=one_page_list,
                        i18n=I18N_CN,
                        IconList=plist_icon,
                    )
                )
        page_flag += 1

    tag_out = os.path.join(ROOT, "docs", "tag.html")
    with open(tag_out, "w", encoding="utf-8") as f:
        f.write(
            tag_tpl.render(
                blogBase=blog_base,
                postListJson=one_page_list,
                i18n=I18N_CN,
                IconList=tag_icon,
            )
        )

    sync_static()
    build_blog_meta()
    print(f"Rebuilt {post_count} posts, paginated index pages, tag.html, static/*, and blogMeta.json.")


if __name__ == "__main__":
    main()
