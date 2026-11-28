#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Math-safe GFM Markdown renderer + Emacs Monokai (c++-ts-mode / clangd ACM C++,
OCaml tuareg-mode, Python) syntax highlighter matching ~/.emacs.d theme.
"""

import html
import re
from typing import Dict, List, Tuple
from markdown_it import MarkdownIt
from mdit_py_plugins.tasklists import tasklists_plugin

# ============================================================================
# 1. Emacs Monokai Syntax Highlighter (ACM C++ / OCaml / Python)
#    Exact token palette extracted from user's ~/.emacs.d screenshot:
#    - .mk-kw   (#f92672) : keywords (using, namespace, if, else, for, rep, ...)
#    - .mk-ty   (#5fe1a8) : types & aliases (void, bool, int, ll, mm, V, ModInt...)
#    - .mk-fn   (#a6e22e) : function definitions & method/STL calls (INIT, solve, ...)
#    - .mk-pp   (#66d9ef) : preprocessor (#include, #define) & ACM IO/macro helpers
#    - .mk-str  (#e6db74) : strings, char literals & #include "..." / <...>
#    - .mk-num  (#ae81ff) : numeric literals & constants (0, 1, 0ll, INF, MOD)
#    - .mk-bool (#ae81ff italic) : boolean/null literals (true, false, nullptr)
#    - .mk-ns   (#ae81ff) : namespaces (xk, XK, std, atcoder)
#    - .mk-cmt  (#75715e italic) : comments (// ..., /* ... */)
# ============================================================================

CPP_KEYWORDS = {
    "alignas", "alignof", "and", "and_eq", "asm", "auto", "bitand", "bitor",
    "break", "case", "catch", "class", "co_await", "co_return", "co_yield",
    "compl", "concept", "const", "const_cast", "consteval", "constexpr",
    "constinit", "continue", "decltype", "default", "delete", "do",
    "dynamic_cast", "else", "enum", "explicit", "export", "extern", "for",
    "friend", "goto", "if", "inline", "mutable", "namespace", "new",
    "noexcept", "not", "not_eq", "operator", "or", "or_eq", "private",
    "protected", "public", "register", "reinterpret_cast", "requires",
    "return", "sizeof", "static", "static_assert", "static_cast", "struct",
    "switch", "template", "this", "thread_local", "throw", "try", "typedef",
    "typeid", "typename", "union", "using", "virtual", "volatile", "while",
    "xor", "xor_eq",
    # ACM C++ loop control macros
    "rep", "rrep", "each", "elif",
}

CPP_BOOLEANS = {"true", "false", "nullptr"}

CPP_TYPES = {
    "char", "int", "long", "short", "void", "bool", "float", "double",
    "signed", "unsigned", "wchar_t", "char8_t", "char16_t", "char32_t",
    "int8_t", "uint8_t", "int16_t", "uint16_t", "int32_t", "uint32_t",
    "int64_t", "uint64_t", "__int128", "__int128_t", "__uint128_t",
    "uintptr_t", "intptr_t", "size_t", "ssize_t", "ptrdiff_t", "va_list",
    # Competitive Programming & STL types
    "I", "ll", "ull", "ld", "i32", "i64", "u32", "u64", "i128", "u128",
    "Int", "uint", "pii", "pll", "pdd", "tuplis", "vi", "vl", "vvi", "vvl",
    "V", "vv", "vvv", "vc", "vvc", "v", "mint", "mm", "modint",
    "modint998244353", "modint1000000007", "ModInt1000000007", "ModInt998244353",
    "string", "vector", "pair", "tuple", "array", "set", "multiset", "map",
    "multimap", "unordered_set", "unordered_map", "queue", "priority_queue",
    "pq", "deque", "stack", "bitset", "span", "function", "optional",
    "complex", "istream", "ostream", "stringstream",
}

CPP_CONSTANTS = {
    "INF", "LINF", "MINF", "DINF", "MOD", "MODD", "PI", "NULL", "EOF",
    "INT_MAX", "INT_MIN", "LLONG_MAX", "LLONG_MIN", "INFINITY",
}

CPP_MACROS = {
    "INT", "LL", "ULL", "STR", "CHR", "DBL", "LD", "VEC", "ARR", "VV",
    "vec", "arr", "all", "rall", "sum", "dsum", "Msum", "wt", "rd",
    "in", "out", "debug", "YES", "NO", "Yes", "No", "YON",
}

CPP_BUILTIN_FUNCS = {
    "max", "min", "swap", "sort", "reverse", "unique", "iota", "accumulate",
    "lower_bound", "upper_bound", "binary_search", "next_permutation",
    "prev_permutation", " count", "count", "count_if", "fill", "copy",
    "gcd", "lcm", "abs", "sqrt", "cbrt", "pow", "hypot", "sin", "cos",
    "tan", "asin", "acos", "atan2", "exp", "log", "log2", "log10",
    "floor", "ceil", "round", "memset", "memcpy", "memmove", "strlen",
    "printf", "scanf", "puts", "putchar", "getchar", "tie", "make_pair",
    "make_tuple", "move", "forward", "cref", "ref", "begin", "end",
    "rbegin", "rend", "size", "empty", "chmax", "chmin", "sor", "rev",
    "uniq", "filter", "popcnt", "intpow", "modpow", "div_floor", "div_ceil",
    "vec_max", "vec_min", "cumsum",
    "__builtin_popcount", "__builtin_popcountll", "__builtin_clz",
    "__builtin_clzll", "__builtin_ctz", "__builtin_ctzll", "__lg",
}

CPP_TOKEN_RE = re.compile(
    r"(?P<comment>//[^\n]*|/\*[\s\S]*?\*/)"
    r"|(?P<pp_warn>^[ \t]*#[ \t]*(?:warn|warning|error)\b[^\n]*)"
    r"|(?P<pp_inc>^[ \t]*#[ \t]*include(?:_next)?[ \t]*(?:<[^>\n]+>|\"[^\"\n]+\"))"
    r"|(?P<pp>^[ \t]*#[ \t]*[a-zA-Z_][a-zA-Z0-9_]*)"
    r"|(?P<rawstr>R\"(?P<rdelim>[^\(\)\\ \n]{0,16})\([\s\S]*?\)(?P=rdelim)\")"
    r"|(?P<str>\"(?:\\.|[^\"\\\n])*\")"
    r"|(?P<num>(?<![a-zA-Z0-9_])(?:0[xXbB][0-9a-fA-F']+|(?:\d[\d']*(?:\.[\d']+)?|\.\d[\d']*)(?:[eEpP][+-]?\d[\d']*)?)[uUlLfF]*\b)"
    r"|(?P<chr>'(?:\\.|[^'\\\n]){1,4}')"
    r"|(?P<ns>\b[a-zA-Z_][a-zA-Z0-9_]*(?=::))"
    r"|(?P<ident>\b[a-zA-Z_][a-zA-Z0-9_]*\b)",
    re.MULTILINE,
)

OCAML_KEYWORDS = {
    "and", "as", "assert", "asr", "begin", "class", "constraint", "do",
    "done", "downto", "else", "end", "exception", "external", "for", "fun",
    "function", "functor", "if", "in", "include", "inherit", "initializer",
    "land", "lazy", "let", "lor", "lsl", "lsr", "lxor", "match", "method",
    "mod", "module", "mutable", "new", "nonrec", "object", "of", "open",
    "or", "private", "rec", "sig", "struct", "then", "to", "try", "type",
    "val", "virtual", "when", "while", "with",
}

OCAML_BOOLEANS = {"true", "false"}

OCAML_TYPES = {
    "int", "float", "bool", "char", "string", "bytes", "unit", "list",
    "array", "option", "result", "ref", "exn", "int32", "int64", "nativeint",
}

OCAML_TOKEN_RE = re.compile(
    r"(?P<comment>\(\*[\s\S]*?\*\))"
    r"|(?P<str>\"(?:\\.|[^\"\\])*\")"
    r"|(?P<chr>'(?:\\.|[^'\\\n])')"
    r"|(?P<tyvar>'[a-z_][a-zA-Z0-9_']*)"
    r"|(?P<num>\b\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?\b)"
    r"|(?P<mod>\b[A-Z][a-zA-Z0-9_']*)"
    r"|(?P<ident>\b[a-z_][a-zA-Z0-9_']*\b)",
    re.MULTILINE,
)

PY_KEYWORDS = {
    "and", "as", "assert", "async", "await", "break", "class", "continue",
    "def", "del", "elif", "else", "except", "finally", "for", "from",
    "global", "if", "import", "in", "is", "lambda", "nonlocal", "not",
    "or", "pass", "raise", "return", "try", "while", "with", "yield",
}

PY_BOOLEANS = {"True", "False", "None"}

PY_TYPES = {
    "int", "float", "str", "bool", "list", "dict", "set", "tuple", "bytes",
    "object", "Optional", "List", "Dict", "Set", "Tuple", "Any",
}

PY_BUILTINS = {
    "print", "len", "range", "enumerate", "zip", "map", "filter", "min",
    "max", "sum", "sorted", "reversed", "abs", "all", "any", "open",
    "isinstance", "getattr", "setattr", "hasattr", "super", "input",
}

PY_TOKEN_RE = re.compile(
    r"(?P<comment>#[^\n]*)"
    r"|(?P<str>\"\"\"[\s\S]*?\"\"\"|'''[\s\S]*?'''|\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*')"
    r"|(?P<num>\b(?:0[xXoObB][0-9a-fA-F_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?)\b)"
    r"|(?P<ident>\b[a-zA-Z_][a-zA-Z0-9_]*\b)",
    re.MULTILINE,
)


def _wrap(cls: str, text: str) -> str:
    return f'<span class="{cls}">{html.escape(text)}</span>'


def _looks_like_func_decl(after: str) -> bool:
    """Check if `after` (starting with `(`) is a C/C++ function declaration/definition."""
    if not after.startswith("("):
        return False
    depth = 0
    i = 0
    n = len(after)
    while i < n:
        ch = after[i]
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                inner = after[1:i].strip()
                rest = after[i + 1:].lstrip()
                if rest.startswith(("{", "->", "const", "noexcept", "override", "final")):
                    return True
                if rest.startswith(";") and (inner == "" or inner == "void"):
                    return True
                return False
        i += 1
    return False


def highlight_cpp_acm(code: str) -> str:
    out: List[str] = []
    pos = 0
    prev_word = ""
    prev_sig_tail = ""

    for m in CPP_TOKEN_RE.finditer(code):
        start, end = m.span()
        if start > pos:
            gap = code[pos:start]
            out.append(html.escape(gap))
            stripped_gap = gap.strip()
            if stripped_gap:
                prev_sig_tail = stripped_gap[-2:] if len(stripped_gap) >= 2 else stripped_gap
                if stripped_gap not in ("*", "&", "&&", "const"):
                    prev_word = ""

        tok = m.group(0)
        kind = m.lastgroup

        if kind == "comment":
            out.append(_wrap("mk-cmt", tok))
        elif kind == "pp_warn":
            out.append(_wrap("mk-warn", tok))
        elif kind == "pp_inc":
            inc_m = re.match(r"^([ \t]*#[ \t]*include(?:_next)?[ \t]*)(.*)$", tok)
            if inc_m:
                out.append(_wrap("mk-pp", inc_m.group(1)) + _wrap("mk-str", inc_m.group(2)))
            else:
                out.append(_wrap("mk-pp", tok))
        elif kind == "pp":
            out.append(_wrap("mk-pp", tok))
            prev_word = tok.strip()
            prev_sig_tail = ""
            pos = end
            continue
        elif kind in ("rawstr", "str", "chr"):
            out.append(_wrap("mk-str", tok))
        elif kind == "num":
            out.append(_wrap("mk-num", tok))
        elif kind == "ns":
            out.append(_wrap("mk-ns", tok))
        elif kind == "ident":
            after = code[end:].lstrip(" \t")
            if prev_word == "namespace":
                out.append(_wrap("mk-ns", tok))
            elif prev_word in ("using", "struct", "class", "enum", "typename"):
                out.append(_wrap("mk-ty", tok))
            elif prev_word == "#define":
                out.append(_wrap("mk-fn", tok))
            elif tok in CPP_BOOLEANS:
                out.append(_wrap("mk-bool", tok))
            elif tok in CPP_KEYWORDS:
                out.append(_wrap("mk-kw", tok))
            elif tok in CPP_TYPES or tok.endswith("_t") or (
                len(tok) >= 3 and tok[0].isupper() and any(c.islower() for c in tok)
            ):
                out.append(_wrap("mk-ty", tok))
            elif tok in CPP_CONSTANTS:
                out.append(_wrap("mk-num", tok))
            elif tok in CPP_MACROS and after.startswith("("):
                out.append(_wrap("mk-pp", tok))
            elif tok in CPP_BUILTIN_FUNCS and (after.startswith("(") or after.startswith("<")):
                out.append(_wrap("mk-fn", tok))
            elif prev_sig_tail in (".", "->") and (after.startswith("(") or after.startswith("<")):
                out.append(_wrap("mk-fn", tok))
            elif prev_sig_tail == "::":
                if after.startswith("("):
                    out.append(_wrap("mk-fn", tok))
                else:
                    out.append(_wrap("mk-ty", tok))
            elif after.startswith("(") and _looks_like_func_decl(after):
                out.append(_wrap("mk-fn", tok))
            else:
                out.append(html.escape(tok))
            prev_word = tok
            prev_sig_tail = ""
            pos = end
            continue

        prev_word = ""
        prev_sig_tail = ""
        pos = end

    if pos < len(code):
        out.append(html.escape(code[pos:]))
    return "".join(out)


def highlight_ocaml(code: str) -> str:
    out: List[str] = []
    pos = 0
    prev_kw = ""
    prev_dot = False
    for m in OCAML_TOKEN_RE.finditer(code):
        start, end = m.span()
        if start > pos:
            gap = code[pos:start]
            out.append(html.escape(gap))
            s_gap = gap.strip()
            prev_dot = s_gap == "."
            if s_gap and s_gap not in (":", "="):
                prev_kw = ""
        tok = m.group(0)
        kind = m.lastgroup
        if kind == "comment":
            out.append(_wrap("mk-cmt", tok))
        elif kind in ("str", "chr"):
            out.append(_wrap("mk-str", tok))
        elif kind == "tyvar":
            out.append(_wrap("mk-ty", tok))
        elif kind == "num":
            out.append(_wrap("mk-num", tok))
        elif kind == "mod":
            out.append(_wrap("mk-ns", tok))
        elif kind == "ident":
            if tok in OCAML_BOOLEANS:
                out.append(_wrap("mk-bool", tok))
            elif tok in OCAML_KEYWORDS:
                out.append(_wrap("mk-kw", tok))
                prev_kw = tok
                prev_dot = False
                pos = end
                continue
            elif tok in OCAML_TYPES:
                out.append(_wrap("mk-ty", tok))
            elif prev_kw in ("let", "rec", "and", "val") or prev_dot:
                out.append(_wrap("mk-fn", tok))
            else:
                out.append(html.escape(tok))
        prev_kw = ""
        prev_dot = False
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
            out.append(_wrap("mk-cmt", tok))
        elif kind == "str":
            out.append(_wrap("mk-str", tok))
        elif kind == "num":
            out.append(_wrap("mk-num", tok))
        elif kind == "ident":
            if tok in PY_BOOLEANS:
                out.append(_wrap("mk-bool", tok))
            elif tok in PY_KEYWORDS:
                out.append(_wrap("mk-kw", tok))
                prev_kw = tok
                pos = end
                continue
            elif tok in PY_TYPES:
                out.append(_wrap("mk-ty", tok))
            elif prev_kw in ("def", "class") or tok in PY_BUILTINS:
                out.append(_wrap("mk-fn", tok))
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
    r"forall|exists|neg|land|lor|bmod|pmod|mod|gcd|lcm|operatorname|text|mathrm|mathbf|mathcal|mathbb|"
    r"boxed|underbrace|overbrace|hat|tilde|bar|vec|set"
)

BARE_LATEX_CMD_SPAN_RE = re.compile(
    r"(?<![A-Za-z0-9\\])"
    r"(?:[A-Za-z0-9_^{}\(\)\[\]\+\-\*/=<>.,:|\\ ]*?"
    r"(?:\\(?:" + LATEX_CMD_NAMES + r")\b|\\\{|\\\}))"
    r"[A-Za-z0-9_^{}\(\)\[\]\+\-\*/=<>.,:|\\ ]*"
)

BARE_SUBSCRIPT_PATTERNS = [
    re.compile(r"(?<![A-Za-z0-9_`])\[[0-9a-zA-Z_+\-]+\s*,\s*[0-9a-zA-Z_+\-]+\](?!\()"),
    re.compile(
        r"(?<![A-Za-z0-9_`])(?:dp|DP|f|g|S|T|A|B)\[[0-9a-zA-Z_+\-,\s\(\)]+\](?:\[[0-9a-zA-Z_+\-,\s\(\)]+\])*(?:\s*=\s*[0-9a-zA-Z_+\-*/\(\)\[\]\s]+)?(?![A-Za-z0-9_`])"
    ),
    re.compile(r"(?<![A-Za-z0-9_`])\bO\([0-9a-zA-Z_^{}\+\-\*/\s\\]+\)"),
    re.compile(r"(?<![A-Za-z0-9_`])\b\d+\^[0-9a-zA-Z_{}]+(?:\s*[+\-]\s*\d+)?"),
    re.compile(
        r"(?<![A-Za-z0-9_`/])\b[a-zA-Z]_[0-9a-zA-Z{}]+(?:\([A-Za-z0-9_+\-,\s]+\))?(?:\s*(?:,\s*[a-zA-Z]_[0-9a-zA-Z{}]+(?:\([A-Za-z0-9_+\-,\s]+\))?|[<>]=?\s*[A-Za-z0-9_+\-]+))*"
    ),
]


def render_post_markdown(md_text: str, post_title: str = "") -> Tuple[str, bool]:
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

    def repl_inline_code(m: re.Match) -> str:
        inner = m.group(2)
        if inner.startswith("Gmeek-html"):
            return put("RAWHTML", inner[len("Gmeek-html"):])
        return put("CODE", f'<code class="notranslate">{html.escape(inner)}</code>')

    text = re.sub(r"(`+)(.+?)\1", repl_inline_code, text)

    def repl_md_link_url(m: re.Match) -> str:
        url_tok = put("URL", m.group(2))
        return f"{m.group(1)}({url_tok})"

    text = re.sub(r"(\]\s*)\((https?://[^\s\)]+)\)", repl_md_link_url, text)

    def repl_bare_url(m: re.Match) -> str:
        url = m.group(0)
        safe = html.escape(url)
        return put("AUTOLINK", f'<a href="{safe}" rel="nofollow">{safe}</a>')

    text = re.sub(r"(?<!\()https?://[^\s<>)\]]+", repl_bare_url, text)

    def repl_disp_math(m: re.Match) -> str:
        nonlocal has_math
        has_math = True
        body = m.group(1).strip()
        tok = put("MDISP", f'<div class="math-display-block">\\[\n{html.escape(body)}\n\\]</div>')
        return f"\n\n{tok}\n\n"

    text = re.sub(r"\$\$([\s\S]+?)\$\$", repl_disp_math, text)
    text = re.sub(r"\\\[([\s\S]+?)\\\]", repl_disp_math, text)

    def repl_inl_math(m: re.Match) -> str:
        nonlocal has_math
        has_math = True
        body = m.group(1).strip()
        return put("MINL", f"\\({html.escape(body)}\\)")

    text = re.sub(r"\\\(([\s\S]+?)\\\)", repl_inl_math, text)
    text = re.sub(r"(?<!\\)\$(?!\$)([^\n$]+?)(?<!\\)\$(?!\$)", repl_inl_math, text)

    doc_has_bare_latex = bool(BARE_LATEX_CMD_SPAN_RE.search(text))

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

    md = MarkdownIt("commonmark", {"html": True, "breaks": False, "typographer": False})
    md.enable(["table", "strikethrough"])
    md.use(tasklists_plugin)
    rendered = md.render(text)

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

    for _ in range(3):
        changed = False
        for k, v in store.items():
            if k in rendered:
                rendered = rendered.replace(k, v)
                changed = True
        if not changed:
            break

    rendered = re.sub(
        r"<p>\s*(<div class=\"(?:highlight|math-display-block)[\s\S]*?</div>)\s*</p>",
        r"\1",
        rendered,
    )

    if post_title:
        clean_target = re.sub(r"[\s\*_`]+", "", post_title).lower()
        lead_m = re.match(r"^\s*<(h[1-3])[^>]*>(.*?)</\1>\s*(?:<hr\s*/?>\s*)?", rendered, flags=re.S)
        if lead_m:
            heading_plain = re.sub(r"<[^>]+>", "", lead_m.group(2))
            heading_plain = html.unescape(re.sub(r"[\s\*_`]+", "", heading_plain)).lower()
            if heading_plain == clean_target:
                rendered = rendered[lead_m.end():]

    return rendered, has_math
