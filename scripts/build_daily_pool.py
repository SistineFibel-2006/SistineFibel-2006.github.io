#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Build candidate problem pools (docs/dailyPool.json) for *daily-problems.el*.
Platforms: AtCoder, Codeforces, Yukicoder
Target clist difficulty tiers: 1500, 1900, 2400
Automatically filters out problems already solved by SistineFibel / Sistine_Fibel / #23690.
"""

import datetime
import json
import os
import re
import time
import urllib.request
from typing import Any, Dict, List, Set

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "docs", "dailyPool.json")

ATCODER_USER = "SistineFibel"
CF_USER = "Sistine_Fibel"
YUKI_ID = "23690"

POOL_SIZE_PER_TIER = 90
TIERS = (1500, 1900, 2400)


def http_get_json(url: str, timeout: int = 20) -> Any:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) SistineDailyPool/1.0",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_atcoder_solved() -> Set[str]:
    solved: Set[str] = set()
    from_sec = 0
    for _ in range(12):
        url = (
            f"https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions"
            f"?user={ATCODER_USER}&from_second={from_sec}"
        )
        try:
            subs = http_get_json(url)
        except Exception:
            break
        if not subs:
            break
        max_sec = from_sec
        for s in subs:
            ep = int(s.get("epoch_second", 0))
            if ep > max_sec:
                max_sec = ep
            if s.get("result") == "AC" and s.get("problem_id"):
                solved.add(s["problem_id"])
        if len(subs) < 500 or max_sec <= from_sec:
            break
        from_sec = max_sec + 1
        time.sleep(0.15)
    return solved


def contest_recency_key(cid: str) -> int:
    m = re.match(r"^(abc|arc|agc)(\d+)$", cid.lower())
    if not m:
        return 0
    kind, num_s = m.group(1), m.group(2)
    num = int(num_s)
    if kind == "abc" and num >= 126:
        return 3000 + num
    if kind == "arc" and num >= 104:
        return 2500 + num
    if kind == "agc" and num >= 30:
        return 2200 + num
    return num


def build_atcoder_pools() -> Dict[str, List[Dict[str, Any]]]:
    probs = http_get_json("https://kenkoooo.com/atcoder/resources/problems.json")
    models = http_get_json("https://kenkoooo.com/atcoder/resources/problem-models.json")
    solved = fetch_atcoder_solved()

    pools: Dict[str, List[Dict[str, Any]]] = {}
    for target in TIERS:
        cands = []
        for p in probs:
            pid = p.get("id", "")
            cid = p.get("contest_id", "")
            if not pid or not cid or pid in solved:
                continue
            if cid.lower().startswith("ahc"):
                continue
            m = models.get(pid)
            if not isinstance(m, dict):
                continue
            diff = m.get("difficulty")
            if not isinstance(diff, (int, float)):
                continue
            # Clipping adjustment is unneeded for >= 400; diff is exact IRT rating
            rounded = int(round(diff))
            delta = abs(rounded - target)
            if delta > 85:
                continue
            recency = contest_recency_key(cid)
            if recency < 100:
                continue
            exp_penalty = 1 if m.get("is_experimental") else 0
            idx_label = p.get("problem_index") or pid.split("_")[-1].upper()
            code = f"{cid.upper()} {idx_label}"
            title = p.get("name") or p.get("title") or pid
            cands.append(
                (
                    exp_penalty,
                    delta,
                    -recency,
                    pid,
                    {
                        "id": pid,
                        "code": code,
                        "title": title,
                        "rating": rounded,
                        "badge": str(rounded),
                        "url": f"https://atcoder.jp/contests/{cid}/tasks/{pid}",
                    },
                )
            )
        cands.sort(key=lambda x: (x[0], x[1], x[2], x[3]))
        selected = [item[4] for item in cands[:POOL_SIZE_PER_TIER]]
        selected.sort(key=lambda d: d["id"])
        pools[str(target)] = selected
    return pools


def build_codeforces_pools() -> Dict[str, List[Dict[str, Any]]]:
    data = http_get_json("https://codeforces.com/api/problemset.problems")["result"]
    probs = data.get("problems", [])
    solved: Set[str] = set()
    try:
        subs = http_get_json(f"https://codeforces.com/api/user.status?handle={CF_USER}")["result"]
        for s in subs:
            if s.get("verdict") == "OK":
                pr = s.get("problem", {})
                if pr.get("contestId") and pr.get("index"):
                    solved.add(f"{pr['contestId']}{pr['index']}")
    except Exception:
        pass

    pools: Dict[str, List[Dict[str, Any]]] = {}
    for target in TIERS:
        cands = []
        for p in probs:
            cid = p.get("contestId")
            idx = p.get("index", "")
            rating = p.get("rating")
            tags = p.get("tags", [])
            if not cid or not idx or rating != target:
                continue
            if cid < 1300 or "*special" in tags:
                continue
            key = f"{cid}{idx}"
            if key in solved:
                continue
            cands.append(
                (
                    -int(cid),
                    key,
                    {
                        "id": f"cf_{key}",
                        "code": f"CF {cid}{idx}",
                        "title": p.get("name", key),
                        "rating": target,
                        "badge": str(target),
                        "url": f"https://codeforces.com/contest/{cid}/problem/{idx}",
                    },
                )
            )
        cands.sort(key=lambda x: (x[0], x[1]))
        selected = [item[2] for item in cands[:POOL_SIZE_PER_TIER]]
        selected.sort(key=lambda d: d["id"])
        pools[str(target)] = selected
    return pools


def build_yukicoder_pools() -> Dict[str, List[Dict[str, Any]]]:
    probs = http_get_json("https://yukicoder.me/api/v1/problems")
    solved_nos: Set[int] = set()
    try:
        solved_list = http_get_json(f"https://yukicoder.me/api/v1/solved/id/{YUKI_ID}")
        for s in solved_list:
            if s.get("No") is not None:
                solved_nos.add(int(s["No"]))
    except Exception:
        pass

    # Yukicoder star-level to clist/400-band calibration (ref: iilj/yukicoder-problems):
    # ★2.5 (Cyan 水) ~ 1500 | ★3.0 (Blue 青) ~ 1900 | ★3.5-4.0 (Yellow/Orange border) ~ 2400
    level_map = {
        1500: (2.5,),
        1900: (3.0,),
        2400: (4.0, 3.5),
    }

    pools: Dict[str, List[Dict[str, Any]]] = {}
    for target in TIERS:
        allowed_levels = level_map[target]
        cands = []
        for p in probs:
            if p.get("ProblemType") != 0:
                continue
            no = p.get("No")
            lvl = p.get("Level")
            if not isinstance(no, int) or no < 1200 or no in solved_nos:
                continue
            if lvl not in allowed_levels:
                continue
            lvl_str = f"{int(lvl)}" if float(lvl).is_integer() else f"{lvl}"
            # Prefer ★4.0 slightly for 2400 while keeping top recent ★3.5/★4.0 mix
            lvl_pref = 0 if (target != 2400 or lvl == 4.0) else 1
            cands.append(
                (
                    lvl_pref,
                    -no,
                    {
                        "id": f"yuki_{no}",
                        "code": f"No.{no}",
                        "title": p.get("Title", f"No.{no}"),
                        "rating": target,
                        "badge": f"~{target} ★{lvl_str}",
                        "url": f"https://yukicoder.me/problems/no/{no}",
                    },
                )
            )
        cands.sort(key=lambda x: (x[0], x[1]))
        if target == 2400:
            # Take balanced recent 55 of ★4.0 + 35 of ★3.5 so ~2400 feels accurate
            fours = [c[2] for c in cands if c[0] == 0][:55]
            three_halves = [c[2] for c in cands if c[0] == 1][:35]
            selected = fours + three_halves
        else:
            selected = [c[2] for c in cands[:POOL_SIZE_PER_TIER]]
        selected.sort(key=lambda d: d["id"])
        pools[str(target)] = selected
    return pools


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
        "tiers": [1500, 1900, 2400],
        "pools": {},
    }

    for name, fn in [
        ("atcoder", build_atcoder_pools),
        ("codeforces", build_codeforces_pools),
        ("yukicoder", build_yukicoder_pools),
    ]:
        try:
            result["pools"][name] = fn()
            counts = {k: len(v) for k, v in result["pools"][name].items()}
            print(f"[daily-pool] Built {name}: {counts}")
        except Exception as exc:
            print(f"[daily-pool] WARN: {name} failed ({exc}), keeping cached pool.")
            if isinstance(existing.get("pools"), dict) and name in existing["pools"]:
                result["pools"][name] = existing["pools"][name]

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, separators=(",", ":"))
    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(f"[daily-pool] Saved {OUT_PATH} ({size_kb:.1f} KB).")


if __name__ == "__main__":
    main()
