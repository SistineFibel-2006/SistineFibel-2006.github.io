#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Sync static assets and generate docs/blogMeta.json from blogBase.json."""

import json
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC_DIR = os.path.join(ROOT, "static")
DOCS_DIR = os.path.join(ROOT, "docs")
BLOG_BASE_PATH = os.path.join(ROOT, "blogBase.json")
META_OUT_PATH = os.path.join(DOCS_DIR, "blogMeta.json")


def sync_static() -> None:
    os.makedirs(DOCS_DIR, exist_ok=True)
    if not os.path.isdir(STATIC_DIR):
        return
    for item in os.listdir(STATIC_DIR):
        src = os.path.join(STATIC_DIR, item)
        dst = os.path.join(DOCS_DIR, item)
        if os.path.isfile(src):
            shutil.copy2(src, dst)
        elif os.path.isdir(src):
            if os.path.exists(dst):
                shutil.rmtree(dst)
            shutil.copytree(src, dst)


def build_blog_meta() -> None:
    if not os.path.isfile(BLOG_BASE_PATH):
        return
    with open(BLOG_BASE_PATH, "r", encoding="utf-8") as f:
        blog_base = json.load(f)

    post_dict = blog_base.get("postListJson", {})
    posts = []
    for pid, info in post_dict.items():
        if not isinstance(info, dict) or "postTitle" not in info:
            continue
        posts.append(
            {
                "id": pid,
                "postTitle": info.get("postTitle", ""),
                "postUrl": info.get("postUrl", ""),
                "postSourceUrl": info.get("postSourceUrl", ""),
                "createdDate": info.get("createdDate", ""),
                "createdAt": info.get("createdAt", 0),
                "wordCount": info.get("wordCount", 0),
                "commentNum": info.get("commentNum", 0),
                "labels": info.get("labels", []),
                "top": info.get("top", 0),
            }
        )

    posts.sort(key=lambda p: (p.get("top", 0), p.get("createdAt", 0)), reverse=True)

    payload = {
        "title": blog_base.get("title", "SISTINE=Blog"),
        "subTitle": blog_base.get("subTitle", ""),
        "homeUrl": blog_base.get("homeUrl", ""),
        "totalPosts": len(posts),
        "totalWords": sum(int(p.get("wordCount") or 0) for p in posts),
        "labelColorDict": blog_base.get("labelColorDict", {}),
        "posts": posts,
    }

    with open(META_OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    sync_static()
    build_blog_meta()
    print("Synced static/* and generated docs/blogMeta.json successfully.")
