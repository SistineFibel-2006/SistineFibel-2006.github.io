#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Math-safe GFM Markdown renderer + Emacs Gruber-Darker ACM C++ (simpc-mode)
and OCaml (tuareg-mode) syntax highlighter.
"""

import html
import re
from typing import Dict, List, Tuple
from markdown_it import MarkdownIt
from mdit_py_plugins.tasklists import tasklists_plugin

# ============================================================================
# 1. Emacs Gruber-Darker Syntax Highlighter (ACM C++ / simpc-mode, OCaml, Py)
# ============================================================================

# Exact simpc-mode.el keywords (NO C++26 'pre'/'post' false-positive keywords!)
# plus Sistine's ACM C++ loop control macros (rep, rrep, each, elif)
CPP_KEYWORDS = {
    "auto", "break", "case", "const", "continue", "default", "do",
    "else", "enum", "extern", "for", "goto", "if", "register",
    "return", "sizeof", "static", "struct", "switch", "typedef",
    "union", "volatile", "while", "alignas", "alignof", "and",
    "and_eq", "asm", "bitand", "bitor", "catch", "class", "co_await",
    "co_return", "co_yield", "compl", "concept", "const_cast", "consteval",
    "constexpr", "constinit", "decltype", "delete", "dynamic_cast", "explicit",
    "export", "false", "friend", "inline", "mutable", "namespace", "new",
    "noexcept", "not", "not_eq", "nullptr", "operator", "or", "or_eq",
    "private", "protected", "public", "reinterpret_cast", "requires",
    "static_assert", "static_cast", "template", "this", "thread_local",
    "throw", "true", "try", "typeid", "typename", "using", "virtual",
    "wchar_t", "xor", "xor_eq",
    # ACM C++ control-flow macros from Sistine's template
    "rep", "rrep", "each", "elif",
}

# Exact simpc-mode.el types + STL & Sistine's ACM C++ template type aliases
CPP_TYPES = {
    "char", "int", "long", "short", "void", "bool", "float", "double",
    "signed", "unsigned", "char8_t", "char16_t", "char32_t",
    "int8_t", "uint8_t", "int16_t", "uint16_t", "int32_t", "uint32_t",
    "int64_t", "uint64_t", " __int128", "__int128", "__int128_t", "__uint128_t",
    "uintptr_t", "intptr_t", "size_t", "ptrdiff_t", "va_list",
    # STL & Competitive Programming types
    "ll", "ull", "ld", "i32", "i64", "u32", "u64", "i128", "u128",
    "Int", "uint", "pii", "pll", "pdd", "tuplis", "vi", "vl", "vvi", "vvl",
    "V", "vv", "vvv", "vc", "vvc", "mint", "mm", "modint", "modint998244353",
    "modint1000000007", "string", "vector", "pair", "tuple", "array",
    "set", "multiset", "map", "multimap", "unordered_set", "unordered_map",
    "queue", "priority_queue", "pq", "deque", "stack", "bitset", "span",
    "function", "optional", "complex", "istream", "ostream",
}

CPP_CONSTANTS = {
    "INF", "LINF", "MINF", "DINF", "MOD", "MODD", "PI", "NULL", "EOF",
    "INT_MAX", "INT_MIN", "LLONG_MAX", "LLONG_MIN",
}

CPP_TOKEN_RE = re.compile(
    r"(?P<comment>//[^\n]*|/\*[\s\S]*?\*/)"
    r"|(?P<pp_warn>^[ \t]*#[ \t]*(?:warn|warning|error)\b[^\n]*)"
    r"|(?P<pp_inc>^[ \t]*#[ \t]*include(?:_next)?[ \t]*(?:<[^>\n]+>|\"[^\"\n]+\"))"
    r"|(?P<pp>^[ \t]*#[ \t]*[a-zA-Z_][a-zA-Z0-9_]*)"
    r"|(?P<rawstr>R\"(?P<rdelim>[^\(\)\\ \n]{0,16})\([\s\S]*?\)(?P=rdelim)\")"
    r"|(?P<str>\"(?:\\.|[^\"\\\n])*\")"
    r"|(?P<num>\b(?:0[xXbB][0-9a-fA-F']+|(?:\d[\d']*(?:\.[\d']+)?|\.\d[\d']*)(?:[eEpP][+-]?\d[\d']*)?)[uUlLfF]*\b)"
    r"|(?P<chr>'(?:\\.|[^'\\\n]){1,4}')"
    r"|(?P<ns>\b[a-zA-Z_][a-zA-Z0-9_]*(?=::))"
    r"|(?P<ident>\b[a-zA-Z_][a-zA-Z0-9_]*\b)",
    re.MULTILINE,
)

OCAML_KEYWORDS = {
    "and", "as", "assert", "asr", "begin", "class", "constraint", "do",
    "done", "downto", "else", "end", "exception", "external", "false",
    "for", "fun", "function", "functor", "if", "in", "include", "inherit",
    "initializer", "land", "lazy", "let", "lor", "lsl", "lsr", "lxor",
    "match", "method", "mod", "module", "mutable", "new", "nonrec",
    "object", "of", "open", "or", "private", "rec", "sig", "struct",
    "then", "to", "true", "try", "type", "val", "virtual", "when",
    "while", "with",
}

OCAML_TYPES = {
    "int", "float", "bool", "char", "string", "bytes", "unit", "list",
    "array", "option", "result", "ref", "exn", "int32", "int64", "nativeint",
}

OCAML_TOKEN_RE = re.compile(
    r"(?P<comment>\(\*[\s\S]*?\*\))"
    r"|(?P<str>\"(?:\\.|[^\"\\])*\")"
    r"|(?P<chr>'(?:\\.|[^'\\\n])')"
    r"|(?P<tyvar>'[a-z_][a-zA-Z0-9_']*)"
    r"|(?P<mod>\b[A-Z][a-zA-Z0-9_']*)"
    r"|(?P<ident>\b[a-z_][a-zA-Z0-9_']*\b)",
    re.MULTILINE,
)

PY_KEYWORDS = {
    "and", "as", "assert", "async", "await", "break", "class", "continue",
    "def", "del", "elif", "else", "except", "False", "finally", "for",
    "from", "global", "if", "import", "in", "is", "lambda", "None",
    "nonlocal", "not", "or", "pass", "raise", "return", "True", "try",
    "while", "with", "yield",
}

PY_TYPES = {
    "int", "float", "str", "bool", "list", "dict", "set", "tuple", "bytes",
    "object", " Optional", "List", "Dict", "Set", "Tuple", "Any",
}

PY_TOKEN_RE = re.compile(
    r"(?P<comment>#[^\n]*)"
    r"|(?P<str>\"\"\"[\s\S]*?\"\"\"|'''[\s\S]*?'''|\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*')"
    r"|(?P<ident>\b[a-zA-Z_][a-zA-Z0-9_]*\b)",
    re.MULTILINE,
)


def _wrap(cls: str, text: str) -> str:
    return f'<span class="{cls}">{html.escape(text)}</span>'


def highlight_cpp_acm(code: str) -> str:
    out: List[str] = []
    pos = 0
    prev_word = ""

    for m in CPP_TOKEN_RE.finditer(code):
        start, end = m.span()
        if start > pos:
            gap = code[pos:start]
            out.append(html.escape(gap))
            if gap.strip():
                prev_word = ""
        tok = m.group(0)
        kind = m.lastgroup

        if kind == "comment":
            out.append(_wrap("gd-cmt", tok))
        elif kind == "pp_warn":
            out.append(_wrap("gd-warn", tok))
        elif kind == "pp_inc":
            inc_m = re.match(r"^([ \t]*#[ \t]*include(?:_next)?[ \t]*)(.*)$", tok)
            if inc_m:
                out.append(_wrap("gd-pp", inc_m.group(1)) + _wrap("gd-str", inc_m.group(2)))
            else:
                out.append(_wrap("gd-pp", tok))
        elif kind == "pp":
            out.append(_wrap("gd-pp", tok))
            prev_word = tok.strip()
            pos = end
            continue
        elif kind in ("rawstr", "str", "chr"):
            out.append(_wrap("gd-str", tok))
        elif kind == "num":
            out.append(html.escape(tok))
        elif kind == "ns":
            out.append(_wrap("gd-ty", tok))
        elif kind == "ident":
            # Look ahead to check if this is a function definition or struct/class/namespace name
            after = code[end:]
            if prev_word in ("struct", "class", "enum", "namespace", "typename"):
                out.append(_wrap("gd-ty", tok))
            elif prev_word == "#define":
                out.append(_wrap("gd-fn", tok))
            elif tok in CPP_KEYWORDS:
                out.append(_wrap("gd-kw", tok))
            elif tok in CPP_TYPES:
                out.append(_wrap("gd-ty", tok))
            elif tok in CPP_CONSTANTS:
                out.append(_wrap("gd-cst", tok))
            elif prev_word in CPP_TYPES or prev_word in ("auto", "inline", "constexpr", "static"):
                if re.match(r"^[ \t]*\(", after):
                    out.append(_wrap("gd-fn", tok))
                else:
                    out.append(html.escape(tok))
            else:
                out.append(html.escape(tok))
            prev_word = tok
            pos = end
            continue

        prev_word = ""
        pos = end

    if pos < len(code):
        out.append(html.escape(code[pos:]))
    return "".join(out)


def highlight_ocaml(code: str) -> str:
    out: List[str] = []
    pos = 0
    prev_kw = ""
    for m in OCAML_TOKEN_RE.finditer(code):
        start, end = m.span()
        if start > pos:
            gap = code[pos:start]
            out.append(html.escape(gap))
            if gap.strip() and gap.strip() not in (":", "="):
                prev_kw = ""
        tok = m.group(0)
        kind = m.lastgroup
        if kind == "comment":
            out.append(_wrap("gd-cmt", tok))
        elif kind in ("str", "chr"):
            out.append(_wrap("gd-str", tok))
        elif kind in ("tyvar", "mod"):
            out.append(_wrap("gd-ty", tok))
        elif kind == "ident":
            if tok in OCAML_KEYWORDS:
                out.append(_wrap("gd-kw", tok))
                prev_kw = tok
                pos = end
                continue
            elif tok in OCAML_TYPES:
                out.append(_wrap("gd-ty", tok))
            elif prev_kw in ("let", "rec", "and", "val"):
                out.append(_wrap("gd-fn", tok))
            else:
                out.append(html.escape(tok))
        prev_kw = ""
        pos = end
    if pos < len(code):
        out.append(html.escape(code[pos:]))
    return "".join(out)


def highlight_python(code: str) -> str:
    out: List[str] = []
    pos = 0
    prev_kw = ""
    for m in PY_TOKEN_RE.finditer(code):
        start, end = m.span()
        if start > pos:
            gap = code[pos:start]
            out.append(html.escape(gap))
            if gap.strip():
                prev_kw = ""
        tok = m.group(0)
        kind = m.lastgroup
        if kind == "comment":
            out.append(_wrap("gd-cmt", tok))
        elif kind == "str":
            out.append(_wrap("gd-str", tok))
        elif kind == "ident":
            if tok in PY_KEYWORDS:
                out.append(_wrap("gd-kw", tok))
                prev_kw = tok
                pos = end
                continue
            elif tok in PY_TYPES:
                out.append(_wrap("gd-ty", tok))
            elif prev_kw in ("def", "class"):
                out.append(_wrap("gd-fn", tok))
            else:
                out.append(html.escape(tok))
        prev_kw = ""
        pos = end
    if pos < len(code):
        out.append(html.escape(code[pos:]))
    return "".join(out)


def highlight_code_gruber(code: str, lang: str) -> Tuple[str, str]:
    norm = (lang or "").strip().lower()
    if norm in ("c", "cc", "cpp", "c++", "cxx", "h", "hpp"):
        return highlight_cpp_acm(code), "acm-c++-mode • C++"
    if norm in ("ocaml", "ml", "mli"):
        return highlight_ocaml(code), "tuareg-mode • OCaml"
    if norm in ("py", "python", "python3"):
        return highlight_python(code), "python-mode • Python"
    if norm in ("sh", "bash", "zsh", "shell"):
        return highlight_python(code), "sh-mode • Shell"
    # Auto-detect C++ if unlabeled code block clearly contains ACM C++ idioms
    if not norm and re.search(r"\b(?:void\s+solve|int\s+main|#include|vector<|rep\(|LL\(|INT\()", code):
        return highlight_cpp_acm(code), "acm-c++-mode • C++"
    return html.escape(code), (f"{norm}-mode" if norm else "fundamental-mode • Text")


# ============================================================================
# 2. Math-Safe + Bare-LaTeX-Recovering GFM Markdown Renderer
# ============================================================================

LATEX_CMD_NAMES = (
    r"le|leq|ge|geq|neq|ne|lt|gt|dots|ldots|cdots|vdots|in|notin|subset|subseteq|"
    r"cup|cap|setminus|emptyset|max|min|sup|inf|sum|prod|int|frac|dfrac|tfrac|"
    r"binom|sqrt|left|right|big|Big|bigg|Bigg|lfloor|rfloor|lceil|rceil|"
    r"pm|mp|times|div|cdot|oplus|otimes|wedge|vee|mid|parallel|perp|"
    r"to|rightarrow|leftarrow|leftrightarrow|Rightarrow|Leftarrow|iff|"
    r"forall|exists|neg|land|lor|bmod|pmod|mod|gcd|lcm|operatorname|text| mathrm|mathbf|mathcal|mathbb|"
    r"boxed|underbrace|overbrace|hat|tilde|bar|vec|set"
)

BARE_LATEX_CMD_SPAN_RE = re.compile(
    r"(?<![A-Za-z0-9\\])"
    r"(?:[A-Za-z0-9_^{}\(\)\[\]\+\-\*/=<>.,:|\\ ]*?"
    r"(?:\\(?:" + LATEX_CMD_NAMES + r")\b|\\\{|\\\}))"
    r"[A-Za-z0-9_^{}\(\)\[\]\+\-\*/=<>.,:|\\ ]*"
)

# Secondary patterns for bare math tokens in prose when an issue lost $...$ (e.g. ARC065 F)
BARE_SUBSCRIPT_PATTERNS = [
    # [l_k, r_k] or [1, i] or [1, N]
    re.compile(r"(?<![A-Za-z0-9_`])\[[0-9a-zA-Z_+\-]+\s*,\s*[0-9a-zA-Z_+\-]+\](?!\()"),
    # dp[i][j] = ..., T[i], S[i], dp[N][c_1(N)]
    re.compile(
        r"(?<![A-Za-z0-9_`])(?:dp|DP|f|g|S|T|A|B)\[[0-9a-zA-Z_+\-,\s\(\)]+\](?:\[[0-9a-zA-Z_+\-,\s\(\)]+\])*(?:\s*=\s*[0-9a-zA-Z_+\-*/\(\)\[\]\s]+)?(?![A-Za-z0-9_`])"
    ),
    # Complexity O(N^2 + M), O(N + M), O(N)
    re.compile(r"(?<![A-Za-z0-9_`])\bO\([0-9a-zA-Z_^{}\+\-\*/\s\\]+\)"),
    # 10^9+7 or 10^9 + 7 or 2^N
    re.compile(r"(?<![A-Za-z0-9_`])\b\d+\^[0-9a-zA-Z_{}]+(?:\s*[+\-]\s*\d+)?"),
    # c_1(R_i), c_0(R_i), R_i, x_i, l_k > i
    re.compile(
        r"(?<![A-Za-z0-9_`/])\b[a-zA-Z]_[0-9a-zA-Z{}]+(?:\([A-Za-z0-9_+\-,\s]+\))?(?:\s*(?:,\s*[a-zA-Z]_[0-9a-zA-Z{}]+(?:\([A-Za-z0-9_+\-,\s]+\))?|[<>]=?\s*[a-zA-Z0-9_+\-]+))*"
    ),
]


def render_post_markdown(md_text: str, post_title: str = "") -> Tuple[str, bool]:
    """
    Render GFM Markdown safely with protected math & Gruber-Darker syntax highlighting.
    Returns (html_body, has_math).
    """
    store: Dict[str, str] = {}
    counter = 0
    has_math = False

    def put(prefix: str, html_fragment: str) -> str:
        nonlocal counter
        counter += 1
        key = f"ZXQ{prefix}{counter:05d}QXZ"
        store[key] = html_fragment
        return key

    text = md_text.replace("\r\n", "\n")

    # 1. Extract fenced code blocks (``` or ~~~)
    def repl_fence(m: re.Match) -> str:
        indent = m.group(1)
        lang = (m.group(3) or "").strip().split()[0] if (m.group(3) or "").strip() else ""
        code = m.group(4)
        if code.endswith("\n"):
            code = code[:-1]
        highlighted, mode_label = highlight_code_gruber(code, lang)
        cls_lang = re.sub(r"[^a-zA-Z0-9_+-]", "", lang) or "text"
        frag = (
            f'<div class="highlight highlight-source-{cls_lang}" data-emacs-mode="{html.escape(mode_label)}">'
            f'<pre class="notranslate" data-pre-highlighted="1">{highlighted}</pre></div>'
        )
        tok = put("FENCE", frag)
        return f"\n\n{indent}{tok}\n\n"

    text = re.sub(
        r"^([ \t]*)(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)^[ \t]*\2[ \t]*$",
        repl_fence,
        text,
        flags=re.MULTILINE,
    )

    # 2. Extract inline code spans (`...` or ``...``)
    def repl_inline_code(m: re.Match) -> str:
        inner = m.group(2)
        if inner.startswith("Gmeek-html"):
            return put("RAWHTML", inner[len("Gmeek-html"):])
        return put("CODE", f'<code class="notranslate">{html.escape(inner)}</code>')

    text = re.sub(r"(`+)(.+?)\1", repl_inline_code, text)

    # 3. Protect URLs in markdown links & bare URLs so underscores in URLs are never touched
    def repl_md_link_url(m: re.Match) -> str:
        url_tok = put("URL", m.group(2))
        return f"{m.group(1)}({url_tok})"

    text = re.sub(r"(\]\s*)\((https?://[^\s\)]+)\)", repl_md_link_url, text)

    def repl_bare_url(m: re.Match) -> str:
        url = m.group(0)
        safe = html.escape(url)
        return put("AUTOLINK", f'<a href="{safe}" rel="nofollow">{safe}</a>')

    text = re.sub(r"(?<!\()https?://[^\s<>)\]]+", repl_bare_url, text)

    # 4. Extract explicit Display Math: $$...$$ and \[...\]
    def repl_disp_math(m: re.Match) -> str:
        nonlocal has_math
        has_math = True
        body = m.group(1).strip()
        tok = put("MDISP", f'<div class="math-display-block">\\[\n{html.escape(body)}\n\\]</div>')
        return f"\n\n{tok}\n\n"

    text = re.sub(r"\$\$([\s\S]+?)\$\$", repl_disp_math, text)
    text = re.sub(r"\\\[([\s\S]+?)\\\]", repl_disp_math, text)

    # 5. Extract explicit Inline Math: \(...\) and $...$
    def repl_inl_math(m: re.Match) -> str:
        nonlocal has_math
        has_math = True
        body = m.group(1).strip()
        return put("MINL", f"\\({html.escape(body)}\\)")

    text = re.sub(r"\\\(([\s\S]+?)\\\)", repl_inl_math, text)
    text = re.sub(r"(?<!\\)\$(?!\$)([^\n$]+?)(?<!\\)\$(?!\$)", repl_inl_math, text)

    # Check whether this post had bare un-delimited LaTeX commands outside $...$
    doc_has_bare_latex = bool(BARE_LATEX_CMD_SPAN_RE.search(text))

    # 6. Recover bare LaTeX expressions on prose lines (e.g. when pasted without $ delimiters)
    recovered_lines: List[str] = []
    for line in text.split("\n"):
        if re.match(r"^\s*\|[\s:\-\|]+\|\s*$", line):
            recovered_lines.append(line)
            continue

        def wrap_cmd_span(m: re.Match) -> str:
            nonlocal has_math
            raw = m.group(0)
            if "ZXQ" in raw:
                return raw
            lead = len(raw) - len(raw.lstrip(" ,;:"))
            trail = len(raw) - len(raw.rstrip(" ,.;:"))
            core_end = len(raw) - trail if trail else len(raw)
            core = raw[lead:core_end]
            if not core.strip():
                return raw
            has_math = True
            return raw[:lead] + put("MINL", f"\\({html.escape(core)}\\)") + raw[core_end:]

        line = BARE_LATEX_CMD_SPAN_RE.sub(wrap_cmd_span, line)

        if doc_has_bare_latex and not line.lstrip().startswith("#"):
            for pat in BARE_SUBSCRIPT_PATTERNS:
                def wrap_sub(m: re.Match) -> str:
                    nonlocal has_math
                    raw = m.group(0)
                    if "ZXQ" in raw:
                        return raw
                    has_math = True
                    return put("MINL", f"\\({html.escape(raw.strip())}\\)")

                line = pat.sub(wrap_sub, line)

            # Single-letter math variables (N, M, S, T, i, j, i - 1) flanked by CJK / punctuation
            def wrap_single_var(m: re.Match) -> str:
                nonlocal has_math
                expr = m.group(1).strip()
                has_math = True
                return m.group(0).replace(m.group(1), put("MINL", f"\\({html.escape(expr)}\\)"), 1)

            line = re.sub(
                r"(?<=[\u4e00-\u9fff（，、：；])\s*([A-Za-z](?:\s*[\+\-]\s*\d+)?)\s*(?=[\u4e00-\u9fff），。、：；])",
                wrap_single_var,
                line,
            )

        recovered_lines.append(line)

    text = "\n".join(recovered_lines)

    # 7. Parse Markdown with markdown-it-py (GFM tables + strikethrough + tasklists)
    md = MarkdownIt("commonmark", {"html": True, "breaks": False, "typographer": False})
    md.enable(["table", "strikethrough"])
    md.use(tasklists_plugin)
    rendered = md.render(text)

    # 8. Convert GitHub Alerts (> [!note], > [!tip], > [!important], > [!warning], > [!caution])
    def repl_alert(m: re.Match) -> str:
        kind = m.group(1).lower()
        rest_first_p = m.group(2).strip()
        remaining = m.group(3)
        title = kind.capitalize()
        first_p_html = f"<p>{rest_first_p}</p>" if rest_first_p else ""
        return (
            f'<div class="markdown-alert markdown-alert-{kind}">'
            f'<p class="markdown-alert-title">{title}</p>'
            f"{first_p_html}{remaining}</div>"
        )

    rendered = re.sub(
        r"<blockquote>\s*<p>\[!(note|tip|important|warning|caution)\][ \t]*\n?([\s\S]*?)</p>([\s\S]*?)</blockquote>",
        repl_alert,
        rendered,
        flags=re.IGNORECASE,
    )

    # 9. Restore placeholders
    for _ in range(3):
        changed = False
        for k, v in store.items():
            if k in rendered:
                rendered = rendered.replace(k, v)
                changed = True
        if not changed:
            break

    # Unwrap accidental <p> around block-level divs (highlight / math-display-block)
    rendered = re.sub(
        r"<p>\s*(<div class=\"(?:highlight|math-display-block)[\s\S]*?</div>)\s*</p>",
        r"\1",
        rendered,
    )

    # 10. Strip duplicate leading H1/H2/H3 if identical to post_title
    if post_title:
        clean_target = re.sub(r"[\s\*_`]+", "", post_title).lower()
        lead_m = re.match(r"^\s*<(h[1-3])[^>]*>(.*?)</\1>\s*(?:<hr\s*/?>\s*)?", rendered, flags=re.S)
        if lead_m:
            heading_plain = re.sub(r"<[^>]+>", "", lead_m.group(2))
            heading_plain = html.unescape(re.sub(r"[\s\*_`]+", "", heading_plain)).lower()
            if heading_plain == clean_target:
                rendered = rendered[lead_m.end():]

    return rendered, has_math
