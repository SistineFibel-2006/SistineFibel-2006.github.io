#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Fetch AtCoder, Codeforces, Yukicoder, and GitHub stats into docs/ojStats.json.
Fault-tolerant: preserves existing cached platform data if any upstream API fails.
"""

import datetime
import gzip
import json
import os
import subprocess
import urllib.request
from typing import Any, Dict, List

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "docs", "ojStats.json")

ATCODER_USER = "SistineFibel"
CF_USER = "Sistine_Fibel"
YUKI_ID = 23690
GH_USER = "SistineFibel-2006"


def http_get_json(url: str, headers: Dict[str, str] | None = None, timeout: int = 12) -> Any:
    hdrs = {"User-Agent": "Mozilla/5.0 (compatible; SistineBlogBot/1.0)", "Accept-Encoding": "gzip"}
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read()
        if raw[:2] == b"\x1f\x8b":
            raw = gzip.decompress(raw)
        return json.loads(raw.decode("utf-8"))


def gh_get_json(endpoint: str) -> Any:
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if token:
        return http_get_json(
            f"https://api.github.com/{endpoint.lstrip('/')}",
            headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"},
        )
    # Fallback to authenticated `gh api` CLI if available locally
    try:
        res = subprocess.run(
            ["gh", "api", endpoint.lstrip("/")],
            capture_output=True,
            text=True,
            timeout=12,
            check=True,
        )
        return json.loads(res.stdout)
    except Exception:
        return http_get_json(f"https://api.github.com/{endpoint.lstrip('/')}")


def atcoder_tier_info(rating: int) -> Dict[str, Any]:
    tiers = [
        (0, 400, "Gray", "#808080", "Brown"),
        (400, 800, "Brown", "#a0522d", "Green"),
        (800, 1200, "Green", "#2ecc71", "Cyan"),
        (1200, 1600, "Cyan", "#00c4c4", "Blue"),
        (1600, 2000, "Blue", "#4299ff", "Yellow"),
        (2000, 2400, "Yellow", "#e6db74", "Orange"),
        (2400, 2800, "Orange", "#ff9900", "Red"),
        (2800, 4000, "Red", "#ff4b5c", "Legend"),
    ]
    for lo, hi, name, color, nxt in tiers:
        if rating < hi:
            pct = round(max(0.0, min(100.0, (rating - lo) / (hi - lo) * 100.0)), 1)
            return {
                "rank": name,
                "color": color,
                "floor": lo,
                "nextRating": hi,
                "nextRank": nxt,
                "progressPct": pct,
                "toNext": hi - rating,
            }
    return {"rank": "Red", "color": "#ff4b5c", "floor": 2800, "nextRating": 3200, "nextRank": "Crown", "progressPct": 100.0, "toNext": 0}


def cf_tier_info(rating: int) -> Dict[str, Any]:
    tiers = [
        (0, 1200, "Newbie", "#9c9884", "Pupil"),
        (1200, 1400, "Pupil", "#a6e22e", "Specialist"),
        (1400, 1600, "Specialist", "#66d9ef", "Expert"),
        (1600, 1900, "Expert", "#4299ff", "Candidate Master"),
        (1900, 2100, "Candidate Master", "#ae81ff", "Master"),
        (2100, 2400, "Master", "#e6db74", "Grandmaster"),
        (2400, 4000, "Grandmaster", "#f92672", "LGM"),
    ]
    for lo, hi, name, color, nxt in tiers:
        if rating < hi:
            pct = round(max(0.0, min(100.0, (rating - lo) / (hi - lo) * 100.0)), 1)
            return {
                "rank": name,
                "color": color,
                "floor": lo,
                "nextRating": hi,
                "nextRank": nxt,
                "progressPct": pct,
                "toNext": hi - rating,
            }
    return {"rank": "Grandmaster", "color": "#f92672", "floor": 2400, "nextRating": 3000, "nextRank": "LGM", "progressPct": 100.0, "toNext": 0}


def fetch_atcoder() -> Dict[str, Any]:
    hist = http_get_json(f"https://atcoder.jp/users/{ATCODER_USER}/history/json")
    rated = [c for c in hist if c.get("IsRated")]
    cur_rating = rated[-1]["NewRating"] if rated else 0
    max_rating = max((c["NewRating"] for c in rated), default=0)
    last_delta = (rated[-1]["NewRating"] - rated[-1]["OldRating"]) if rated else 0
    last_perf = rated[-1].get("Performance", 0) if rated else 0
    last_contest = (rated[-1].get("ContestScreenName") or "").split(".")[0].upper() if rated else ""

    history_pts = [
        {
            "rating": c["NewRating"],
            "old": c["OldRating"],
            "perf": c.get("Performance", 0),
            "place": c.get("Place", 0),
            "contest": (c.get("ContestScreenName") or "").split(".")[0].upper(),
            "name": c.get("ContestName", ""),
            "date": (c.get("EndTime") or "")[:10],
        }
        for c in rated
    ]

    ac_count = 0
    ac_rank = 0
    recent_acs: List[Dict[str, Any]] = []
    buckets = {"100-300pt": 0, "400pt": 0, "500pt": 0, "600pt+": 0}

    try:
        ac_info = http_get_json(f"https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank?user={ATCODER_USER}")
        ac_count = int(ac_info.get("count", 0))
        ac_rank = int(ac_info.get("rank", 0))
    except Exception:
        pass

    try:
        # Fetch recent ~180 days of submissions for recent ACs & point distribution
        cutoff = int(datetime.datetime.now(datetime.timezone.utc).timestamp()) - 180 * 86400
        subs = http_get_json(
            f"https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user={ATCODER_USER}&from_second={cutoff}"
        )
        subs.sort(key=lambda s: s.get("epoch_second", 0), reverse=True)
        seen_probs = set()
        for s in subs:
            if s.get("result") != "AC":
                continue
            pid = s.get("problem_id", "")
            if pid in seen_probs:
                continue
            seen_probs.add(pid)
            pt = s.get("point")
            if isinstance(pt, (int, float)) and pt > 0:
                if pt <= 300:
                    buckets["100-300pt"] += 1
                elif pt <= 450:
                    buckets["400pt"] += 1
                elif pt <= 550:
                    buckets["500pt"] += 1
                else:
                    buckets["600pt+"] += 1
            if len(recent_acs) < 8:
                cid = s.get("contest_id", "")
                dt = datetime.datetime.fromtimestamp(s.get("epoch_second", 0), datetime.timezone.utc).strftime("%m-%d")
                recent_acs.append(
                    {
                        "id": pid,
                        "title": pid.upper().replace("_", " "),
                        "badge": f"{int(pt)}pt" if pt else "AC",
                        "date": dt,
                        "url": f"https://atcoder.jp/contests/{cid}/tasks/{pid}",
                    }
                )
    except Exception:
        pass

    tier = atcoder_tier_info(cur_rating)
    return {
        "handle": ATCODER_USER,
        "url": f"https://atcoder.jp/users/{ATCODER_USER}",
        "rating": cur_rating,
        "maxRating": max_rating,
        "delta": last_delta,
        "lastPerf": last_perf,
        "lastContest": last_contest,
        "ratedCount": len(rated),
        "solved": ac_count,
        "acRank": ac_rank,
        "tier": tier,
        "buckets": buckets,
        "history": history_pts,
        "recentACs": recent_acs,
    }


def fetch_codeforces() -> Dict[str, Any]:
    info = http_get_json(f"https://codeforces.com/api/user.info?handles={CF_USER}")["result"][0]
    rating_hist = http_get_json(f"https://codeforces.com/api/user.rating?handle={CF_USER}")["result"]
    subs = http_get_json(f"https://codeforces.com/api/user.status?handle={CF_USER}")["result"]

    cur_rating = int(info.get("rating", 0))
    max_rating = int(info.get("maxRating", 0))
    last_delta = (rating_hist[-1]["newRating"] - rating_hist[-1]["oldRating"]) if rating_hist else 0
    last_contest = f"#{rating_hist[-1]['contestId']}" if rating_hist else ""

    history_pts = [
        {
            "rating": c["newRating"],
            "old": c["oldRating"],
            "place": c.get("rank", 0),
            "contest": f"CF #{c['contestId']}",
            "name": c.get("contestName", ""),
            "date": datetime.datetime.fromtimestamp(
                c.get("ratingUpdateTimeSeconds", 0), datetime.timezone.utc
            ).strftime("%Y-%m-%d"),
        }
        for c in rating_hist
    ]

    seen = set()
    buckets = {"800-1199": 0, "1200-1599": 0, "1600-1899": 0, "1900+": 0}
    recent_acs: List[Dict[str, Any]] = []

    for s in subs:
        if s.get("verdict") != "OK":
            continue
        p = s.get("problem", {})
        cid = p.get("contestId", "")
        idx = p.get("index", "")
        name = p.get("name", "")
        key = f"{cid}-{idx}-{name}"
        if key in seen:
            continue
        seen.add(key)
        pr = p.get("rating")
        if isinstance(pr, int):
            if pr < 1200:
                buckets["800-1199"] += 1
            elif pr < 1600:
                buckets["1200-1599"] += 1
            elif pr < 1900:
                buckets["1600-1899"] += 1
            else:
                buckets["1900+"] += 1

        if len(recent_acs) < 8:
            dt = datetime.datetime.fromtimestamp(
                s.get("creationTimeSeconds", 0), datetime.timezone.utc
            ).strftime("%m-%d")
            recent_acs.append(
                {
                    "id": f"{cid}{idx}",
                    "title": f"{cid}{idx} {name}",
                    "badge": f"*{pr}" if pr else "AC",
                    "date": dt,
                    "url": f"https://codeforces.com/contest/{cid}/problem/{idx}" if cid else f"https://codeforces.com/profile/{CF_USER}",
                }
            )

    tier = cf_tier_info(cur_rating)
    return {
        "handle": CF_USER,
        "url": f"https://codeforces.com/profile/{CF_USER}",
        "organization": info.get("organization", ""),
        "rating": cur_rating,
        "maxRating": max_rating,
        "delta": last_delta,
        "lastContest": last_contest,
        "ratedCount": len(rating_hist),
        "solved": len(seen),
        "tier": tier,
        "buckets": buckets,
        "history": history_pts,
        "recentACs": recent_acs,
    }


def fetch_yukicoder() -> Dict[str, Any]:
    u = http_get_json(f"https://yukicoder.me/api/v1/user/id/{YUKI_ID}")
    solved_list = http_get_json(f"https://yukicoder.me/api/v1/solved/id/{YUKI_ID}")

    buckets = {"★1~1.5": 0, "★2~2.5": 0, "★3~3.5": 0, "★4+": 0}
    for item in solved_list:
        lv = float(item.get("Level") or 1.0)
        if lv <= 1.5:
            buckets["★1~1.5"] += 1
        elif lv <= 2.5:
            buckets["★2~2.5"] += 1
        elif lv <= 3.5:
            buckets["★3~3.5"] += 1
        else:
            buckets["★4+"] += 1

    # Cumulative solved timeline for sparkline
    dated = sorted([x for x in solved_list if x.get("Date")], key=lambda x: x["Date"])
    step = max(1, len(dated) // 24)
    timeline = []
    for idx in range(0, len(dated), step):
        timeline.append({"rating": idx + 1, "date": dated[idx]["Date"][:10], "name": dated[idx].get("Title", "")})
    if dated:
        timeline.append({"rating": len(dated), "date": dated[-1]["Date"][:10], "name": dated[-1].get("Title", "")})

    newest = sorted(solved_list, key=lambda x: x.get("Date", ""), reverse=True)[:8]
    recent_acs = [
        {
            "id": f"No.{x.get('No')}",
            "title": f"No.{x.get('No')} {x.get('Title', '')}",
            "badge": f"★{x.get('Level', 1)}",
            "date": (x.get("Date") or "")[5:10],
            "url": f"https://yukicoder.me/problems/no/{x.get('No')}",
        }
        for x in newest
    ]

    lv_float = float(u.get("LevelFloat") or u.get("Level") or 1.0)
    lv_floor = int(lv_float)
    lv_pct = round((lv_float - lv_floor) * 100.0, 1)

    return {
        "id": YUKI_ID,
        "handle": u.get("Name", str(YUKI_ID)),
        "url": f"https://yukicoder.me/users/{YUKI_ID}",
        "solved": int(u.get("Solved", len(solved_list))),
        "totalSolvedAll": len(solved_list),
        "level": lv_float,
        "rank": int(u.get("Rank", 0)),
        "score": int(u.get("Score", 0)),
        "levelProgressPct": lv_pct,
        "nextLevel": lv_floor + 1,
        "buckets": buckets,
        "history": timeline,
        "recentACs": recent_acs,
    }


def fetch_github() -> Dict[str, Any]:
    user = gh_get_json(f"users/{GH_USER}")
    repos = gh_get_json(f"users/{GH_USER}/repos?per_page=100&sort=pushed")

    total_stars = sum(int(r.get("stargazers_count", 0)) for r in repos)
    active_repos = []
    lang_bytes: Dict[str, int] = {}

    for r in repos:
        if r.get("fork"):
            continue
        rname = r["name"]
        if len(active_repos) < 4 and rname != GH_USER:
            active_repos.append(
                {
                    "name": rname,
                    "url": r["html_url"],
                    "lang": r.get("language") or "Markdown",
                    "stars": int(r.get("stargazers_count", 0)),
                    "updated": (r.get("pushed_at") or "")[:10],
                    "desc": r.get("description") or "",
                }
            )
        try:
            if rname == f"{GH_USER}.github.io":
                continue
            rlangs = gh_get_json(f"repos/{GH_USER}/{rname}/languages")
            for k, v in rlangs.items():
                if k in ("HTML", "CSS", "JavaScript") and rname == "CODE":
                    continue
                lang_bytes[k] = lang_bytes.get(k, 0) + int(v)
        except Exception:
            pass

    # Compute top 5 languages percentage
    top_langs_sorted = sorted(lang_bytes.items(), key=lambda x: x[1], reverse=True)[:5]
    lang_sum = max(1, sum(v for _, v in top_langs_sorted))
    lang_colors = {
        "C++": "#f92672",
        "C": "#5fe1a8",
        "Python": "#66d9ef",
        "OCaml": "#ae81ff",
        "Typst": "#5fe1a8",
        "Java": "#e6db74",
        "Emacs Lisp": "#a6e22e",
        "Lua": "#66d9ef",
    }
    languages = [
        {
            "name": k,
            "pct": round(v / lang_sum * 100.0, 2),
            "color": lang_colors.get(k, "#a6e22e"),
        }
        for k, v in top_langs_sorted
    ]

    # Collect recent commits across top 4 active repositories (max 2 per repo for diversity)
    recent_commits = []
    for r in repos[:5]:
        rname = r["name"]
        try:
            commits = gh_get_json(f"repos/{GH_USER}/{rname}/commits?per_page=5")
            added_for_repo = 0
            for c in commits:
                msg = (c.get("commit", {}).get("message") or "").splitlines()[0]
                if msg.startswith(("🎉auto update", "Merge pull request", "Merge branch")):
                    continue
                dt_iso = c.get("commit", {}).get("author", {}).get("date") or ""
                recent_commits.append(
                    {
                        "repo": rname,
                        "sha": (c.get("sha") or "")[:7],
                        "msg": msg[:56],
                        "date": dt_iso[5:10],
                        "ts": dt_iso,
                        "url": c.get("html_url", r["html_url"]),
                    }
                )
                added_for_repo += 1
                if added_for_repo >= 2:
                    break
        except Exception:
            pass

    recent_commits.sort(key=lambda x: x["ts"], reverse=True)
    for c in recent_commits:
        c.pop("ts", None)

    return {
        "handle": GH_USER,
        "name": user.get("name") or GH_USER,
        "url": user.get("html_url") or f"https://github.com/{GH_USER}",
        "publicRepos": int(user.get("public_repos", len(repos))),
        "followers": int(user.get("followers", 0)),
        "totalStars": total_stars,
        "languages": languages,
        "activeRepos": active_repos[:3],
        "recentCommits": recent_commits[:6],
    }


def main() -> None:
    existing: Dict[str, Any] = {}
    if os.path.isfile(OUT_PATH):
        try:
            with open(OUT_PATH, "r", encoding="utf-8") as f:
                existing = json.load(f)
        except Exception:
            existing = {}

    result: Dict[str, Any] = {
        "updatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
    }

    for key, fn in [
        ("atcoder", fetch_atcoder),
        ("codeforces", fetch_codeforces),
        ("yukicoder", fetch_yukicoder),
        ("github", fetch_github),
    ]:
        try:
            result[key] = fn()
            print(f"[oj-trace] Fetched {key} successfully.")
        except Exception as exc:
            print(f"[oj-trace] Warning: {key} fetch failed ({exc}); keeping cached data.")
            if key in existing:
                result[key] = existing[key]

    at_ac = int(result.get("atcoder", {}).get("solved", 0))
    cf_ac = int(result.get("codeforces", {}).get("solved", 0))
    yk_ac = int(result.get("yukicoder", {}).get("totalSolvedAll", 0))
    result["totalAC"] = at_ac + cf_ac + yk_ac

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, separators=(",", ":"))
    print(f"[oj-trace] Saved {OUT_PATH} (totalAC={result['totalAC']}).")


if __name__ == "__main__":
    main()
